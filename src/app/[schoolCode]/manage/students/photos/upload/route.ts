import { QuotaError } from "@/core/files";
import { ImageError } from "@/core/media/images";
import { MAX_IMAGE_BYTES } from "@/core/media/presets";
import { studentPhotoUrl, studentRouteAccess } from "@/core/students/access";
import { findStudentByFileName, sameOrigin, saveStudentPhoto } from "@/core/students/photo";

// Bulk student photos (admin): one file per request, matched by file name
// (เลขประจำตัวนักเรียน or เลขบัตรประชาชน). The page sends files a few at a time.
// POST multipart { file, replace: "1" | "" } → { status, … }

export type BulkPhotoResult =
  | { status: "saved"; studentId: string; studentCode: string; studentName: string; url: string; replaced: boolean; matchedBy: "studentCode" | "nationalId" }
  | { status: "skipped"; studentId: string; studentCode: string; studentName: string; url: string | null }
  | { status: "notfound" }
  | { status: "error"; error: string };

export async function POST(req: Request, ctx: RouteContext<"/[schoolCode]/manage/students/photos/upload">) {
  if (!(await sameOrigin())) return Response.json({ status: "error", error: "forbidden" } satisfies BulkPhotoResult, { status: 403 });
  const { schoolCode } = await ctx.params;
  const a = await studentRouteAccess(schoolCode, ["SCHOOL_ADMIN"]);
  if ("error" in a) return a.error;

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ status: "error", error: "ไม่พบไฟล์" } satisfies BulkPhotoResult, { status: 400 });
  if (file.size > MAX_IMAGE_BYTES) return Response.json({ status: "error", error: "ไฟล์ใหญ่เกิน 20 MB" } satisfies BulkPhotoResult);

  const match = await findStudentByFileName(a.tdb, file.name);
  if (!match) return Response.json({ status: "notfound" } satisfies BulkPhotoResult);
  const { student } = match;
  const p = student.person;
  const studentName = `${p.prefix ?? ""}${p.firstName} ${p.lastName}`;

  if (p.photoKey && form?.get("replace") !== "1") {
    return Response.json({
      status: "skipped",
      studentId: student.id,
      studentCode: student.studentCode,
      studentName,
      url: studentPhotoUrl(schoolCode, student.id, p.photoKey),
    } satisfies BulkPhotoResult);
  }

  try {
    const { key } = await saveStudentPhoto({
      tdb: a.tdb,
      schoolId: a.school.id,
      userId: a.session.user.id,
      studentId: student.id,
      personId: p.id,
      oldKey: p.photoKey,
      input: Buffer.from(await file.arrayBuffer()),
      autoCover: true,
      source: "bulk",
    });
    return Response.json({
      status: "saved",
      studentId: student.id,
      studentCode: student.studentCode,
      studentName,
      url: studentPhotoUrl(schoolCode, student.id, key)!,
      replaced: Boolean(p.photoKey),
      matchedBy: match.matchedBy,
    } satisfies BulkPhotoResult);
  } catch (e) {
    const error = e instanceof ImageError || e instanceof QuotaError ? e.message : "ประมวลผลรูปไม่สำเร็จ";
    return Response.json({ status: "error", error } satisfies BulkPhotoResult);
  }
}
