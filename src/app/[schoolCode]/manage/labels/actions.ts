"use server";

import { requireSchoolMember } from "@/core/auth/session";
import { refreshSite } from "@/core/tenant/cache";
import { tenantDb } from "@/core/tenant/db";
import { labelMediaKeys, normalizeLabels } from "@/core/site/labels";
import { isIconName } from "@/components/icons/registry";
import { objectExists, schoolKeyPrefix } from "@/core/storage";
import { deleteSchoolFile } from "@/core/files";

export type LabelsState = { ok?: string; error?: string };

/** Save renamed text/icons/colours/pictures. Empty fields mean "use the default", so only overrides are stored. */
export async function saveLabels(_prev: LabelsState, form: FormData): Promise<LabelsState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const raw: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (k.startsWith("label:") && typeof v === "string") raw[k.slice(6)] = v;
  }
  const labels = normalizeLabels(raw, isIconName);

  const db = tenantDb(school.id);
  const current = await db.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { labels: true } });
  const before = new Set(labelMediaKeys(normalizeLabels(current?.labels, isIconName)));
  const after = labelMediaKeys(labels);
  const prefix = schoolKeyPrefix(school.id);

  // Newly uploaded pictures must really be in this school's storage
  for (const key of after) {
    if (!before.has(key) && !(await objectExists(prefix + key))) return { error: "ไม่พบไฟล์ภาพที่อัปโหลด กรุณาอัปโหลดใหม่" };
  }

  await db.schoolSettings.upsert({
    where: { schoolId: school.id },
    update: { labels },
    create: { schoolId: school.id, labels },
  });

  // Pictures that were replaced or removed are no longer referenced anywhere
  const keep = new Set(after);
  for (const key of before) if (!keep.has(key)) await deleteSchoolFile(school.id, key);

  await refreshSite(schoolCode);
  const n = Object.keys(labels).length;
  return { ok: n ? `บันทึกแล้ว — กำหนดเอง ${n} รายการ` : "บันทึกแล้ว — ใช้ค่าเริ่มต้นทั้งหมด" };
}
