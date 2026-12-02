"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { normalizeLabels } from "@/core/site/labels";
import { isIconName } from "@/components/icons/registry";

export type LabelsState = { ok?: string; error?: string };

/** Save renamed text/icons. Empty fields mean "use the default", so only overrides are stored. */
export async function saveLabels(_prev: LabelsState, form: FormData): Promise<LabelsState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const raw: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (k.startsWith("label:") && typeof v === "string") raw[k.slice(6)] = v;
  }
  const labels = normalizeLabels(raw, isIconName);
  await tenantDb(school.id).schoolSettings.upsert({
    where: { schoolId: school.id },
    update: { labels },
    create: { schoolId: school.id, labels },
  });
  revalidatePath(`/${schoolCode}`, "layout");
  const n = Object.keys(labels).length;
  return { ok: n ? `บันทึกแล้ว — ใช้ข้อความ/ไอคอน/สีที่กำหนดเอง ${n} รายการ` : "บันทึกแล้ว — ใช้ค่าเริ่มต้นทั้งหมด" };
}
