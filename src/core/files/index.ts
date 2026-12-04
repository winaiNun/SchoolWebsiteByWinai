import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { deleteObject, listObjects, PRIVATE_PREFIX, putObject, schoolKeyPrefix } from "@/core/storage";

/**
 * Files core (PLAN §18.5 / §8): every object a school stores goes through here, so the school has
 * one record per file (stored_files) for storage usage, quota and "which module owns it".
 * Keys are relative to the school's folder (schools/<id>/…).
 */

const MB = 1024 * 1024;
/** Per-school storage quota; STORAGE_QUOTA_MB in env (default 2 GB). */
export function quotaBytes() {
  const mb = Number(process.env.STORAGE_QUOTA_MB);
  return (Number.isFinite(mb) && mb > 0 ? mb : 2048) * MB;
}

/** Which part of the system a key belongs to, from its folder. */
export const FILE_AREAS = {
  news: { label: "ข่าว (ภาพและไฟล์แนบ)", match: ["posts/", "files/"] },
  gallery: { label: "แกลเลอรี", match: ["gallery/"] },
  website: { label: "หน้าเว็บ (โลโก้ ภาพปก สไลด์ วิดีโอ หัวข้อ)", match: ["branding/", "slides/", "labels/", "videos/"] },
  staff: { label: "รูปบุคลากร", match: ["people/"] },
  students: { label: "รูปนักเรียน (ส่วนตัว)", match: ["private/students/"] },
  other: { label: "อื่น ๆ", match: [] as string[] },
} as const;
export type FileArea = keyof typeof FILE_AREAS;

export function areaOfKey(key: string): FileArea {
  for (const [area, a] of Object.entries(FILE_AREAS)) if (a.match.some((m) => key.startsWith(m))) return area as FileArea;
  return "other";
}

export class QuotaError extends Error {}

export async function storageUsage(schoolId: string) {
  const rows = await tenantDb(schoolId).storedFile.groupBy({ by: ["module"], where: { schoolId }, _sum: { size: true }, _count: true });
  const byArea = rows.map((r) => ({ area: r.module as FileArea, bytes: r._sum.size ?? 0, count: r._count })).sort((a, b) => b.bytes - a.bytes);
  const used = byArea.reduce((n, r) => n + r.bytes, 0);
  return { used, quota: quotaBytes(), byArea };
}

/** Throws QuotaError (Thai message) when `incoming` more bytes would exceed the school's quota. */
export async function assertQuota(schoolId: string, incoming: number) {
  const { used, quota } = await storageUsage(schoolId);
  if (used + incoming > quota) {
    throw new QuotaError(`พื้นที่เก็บไฟล์ของโรงเรียนเต็ม (ใช้ไป ${Math.round(used / MB)} จาก ${Math.round(quota / MB)} MB) — ลบไฟล์ที่ไม่ใช้หรือติดต่อผู้ดูแลระบบ`);
  }
}

/** Store an object for a school and record it. Checks the quota first. */
export async function saveSchoolFile(
  schoolId: string,
  key: string,
  body: Buffer,
  mime: string,
  meta: { name?: string; uploadedById?: string | null; refId?: string | null } = {},
) {
  await assertQuota(schoolId, body.length);
  await putObject(schoolKeyPrefix(schoolId) + key, body, mime);
  const data = {
    name: (meta.name ?? key.split("/").pop() ?? key).slice(0, 200),
    mime: mime.slice(0, 120),
    size: body.length,
    visibility: key.startsWith(PRIVATE_PREFIX) ? ("PRIVATE" as const) : ("PUBLIC" as const),
    module: areaOfKey(key),
    refId: meta.refId ?? null,
    uploadedById: meta.uploadedById ?? null,
  };
  await tenantDb(schoolId).storedFile.upsert({ where: { schoolId_key: { schoolId, key } }, update: data, create: { schoolId, key, ...data } });
  return key;
}

/** Delete a school's object and its record (missing objects are fine). */
export async function deleteSchoolFile(schoolId: string, key: string) {
  await deleteObject(schoolKeyPrefix(schoolId) + key).catch(() => {});
  await tenantDb(schoolId).storedFile.deleteMany({ where: { schoolId, key } });
}

/**
 * Bring stored_files in line with what is really in storage: adds objects that were stored before
 * the files core existed (or by a sync), removes records whose object is gone.
 */
export async function rescanStorage(schoolId: string) {
  const prefix = schoolKeyPrefix(schoolId);
  const db = tenantDb(schoolId);
  const known = new Map((await db.storedFile.findMany({ where: { schoolId }, select: { key: true, size: true } })).map((f) => [f.key, f.size]));
  const seen = new Set<string>();
  let added = 0;
  for await (const o of listObjects(prefix)) {
    const key = o.key.slice(prefix.length);
    seen.add(key);
    if (known.get(key) === o.size) continue;
    const data = { name: key.split("/").pop()!.slice(0, 200), mime: "application/octet-stream", size: o.size, visibility: key.startsWith(PRIVATE_PREFIX) ? ("PRIVATE" as const) : ("PUBLIC" as const), module: areaOfKey(key) };
    await db.storedFile.upsert({ where: { schoolId_key: { schoolId, key } }, update: { size: o.size }, create: { schoolId, key, ...data } });
    if (!known.has(key)) added++;
  }
  const gone = [...known.keys()].filter((k) => !seen.has(k));
  if (gone.length) await db.storedFile.deleteMany({ where: { schoolId, key: { in: gone } } });
  return { added, removed: gone.length, total: seen.size };
}
