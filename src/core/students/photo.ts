import "server-only";
import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { getObject, schoolKeyPrefix } from "@/core/storage";
import { deleteSchoolFile, saveSchoolFile } from "@/core/files";
import { processImage } from "@/core/media/images";
import { IMAGE_PRESETS, type CropFractions } from "@/core/media/presets";
import { normalizeNationalId, validGCode, validThaiId } from "@/core/thai-id";
import type { tenantDb } from "@/core/tenant/db";
import { idHash } from "./pii";

/**
 * Student photos (PDPA §14/§19.7): stored under private/students/, never served by /media.
 * Staff read them via /manage/students/[id]/photo, the student reads only their own via /student/photo.
 */

type Tdb = ReturnType<typeof tenantDb>;

export async function sameOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  return Boolean(origin && new URL(origin).host === h.get("host"));
}

/** Process, store and link a student's photo; deletes the old one. */
export async function saveStudentPhoto(args: {
  tdb: Tdb;
  schoolId: string;
  userId: string;
  studentId: string;
  personId: string;
  oldKey: string | null;
  input: Buffer;
  crop?: CropFractions | null;
  /** bulk upload: auto-crop to 3:4 around the face */
  autoCover?: boolean;
  source?: "single" | "bulk";
}) {
  const img = await processImage(args.input, "studentPhoto", args.crop, { autoCover: args.autoCover });
  const key = `${IMAGE_PRESETS.studentPhoto.prefix}${randomUUID()}.${img.ext}`;
  await saveSchoolFile(args.schoolId, key, img.body, img.contentType, { uploadedById: args.userId, refId: args.studentId });
  await args.tdb.person.update({ where: { id: args.personId }, data: { photoKey: key } });
  await args.tdb.auditLog.create({
    data: {
      schoolId: args.schoolId,
      userId: args.userId,
      action: "student.photo",
      detail: { studentId: args.studentId, replaced: Boolean(args.oldKey), source: args.source ?? "single" },
    },
  });
  if (args.oldKey) await deleteSchoolFile(args.schoolId, args.oldKey);
  return { key, img };
}

/** Streams a private photo with private caching only. */
export async function photoResponse(schoolId: string, photoKey: string) {
  try {
    const obj = await getObject(schoolKeyPrefix(schoolId) + photoKey);
    return new Response(new Uint8Array(obj.body), {
      headers: {
        "Content-Type": obj.contentType,
        // the URL carries ?v=<upload id>, so the browser may keep it — but only privately
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

/**
 * Bulk upload file name → student. Accepted names (extension ignored):
 *  - เลขประจำตัวนักเรียน: "12345.jpg", "12345 สมชาย ใจดี.jpg", "12345_สมชาย.png"
 *  - เลขบัตรประชาชน 13 หลัก / G-code: "1103700012345.jpg", "1-1037-00012-34-5.jpg"
 */
export async function findStudentByFileName(tdb: Tdb, fileName: string) {
  const stem = fileName.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "").trim();
  const select = { id: true, studentCode: true, person: { select: { id: true, prefix: true, firstName: true, lastName: true, photoKey: true } } } as const;

  const idCandidate = normalizeNationalId(stem.split(/[\s_]+/)[0] ?? "");
  if (validThaiId(idCandidate) || validGCode(idCandidate)) {
    const s = await tdb.student.findFirst({ where: { person: { nationalIdHash: idHash(idCandidate) } }, select });
    if (s) return { student: s, matchedBy: "nationalId" as const };
  }

  const code = stem.split(/[\s_()]+/)[0]?.trim() ?? "";
  if (!code || code.length > 20) return null;
  const s = await tdb.student.findFirst({ where: { studentCode: code }, select });
  if (s) return { student: s, matchedBy: "studentCode" as const };
  // Excel/Explorer sometimes drop leading zeros ("0123" → "123")
  if (/^\d+$/.test(code)) {
    const alt = await tdb.student.findFirst({ where: { studentCode: { endsWith: code } }, select });
    if (alt && alt.studentCode.replace(/^0+/, "") === code.replace(/^0+/, "")) return { student: alt, matchedBy: "studentCode" as const };
  }
  return null;
}
