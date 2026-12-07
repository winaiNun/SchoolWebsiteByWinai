"use server";

import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";

export type FaqActionState = { ok?: string; error?: string };

export async function saveFaq(_prev: FaqActionState, form: FormData): Promise<FaqActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const tdb = tenantDb(school.id);

  const id = String(form.get("id") ?? "").trim() || null;
  const category = String(form.get("category") ?? "ทั่วไป").trim().slice(0, 60) || "ทั่วไป";
  const question = String(form.get("question") ?? "").trim().slice(0, 300);
  const answer = String(form.get("answer") ?? "").trim().slice(0, 4000) || null;
  const statusRaw = String(form.get("status") ?? "PUBLISHED");
  const status = statusRaw === "PENDING" || statusRaw === "HIDDEN" ? statusRaw : "PUBLISHED";

  if (!question) return { error: "กรุณาระบุคำถาม" };
  if (status === "PUBLISHED" && !answer) return { error: "กรุณาพิมพ์คำตอบก่อนเผยแพร่ขึ้นหน้าเว็บ" };

  const pinned = form.get("pinned") === "true" || form.get("pinned") === "on";
  const shareWithChildren =
    school.siteType === "EDUCATION_AREA" &&
    (form.get("shareWithChildren") === "true" || form.get("shareWithChildren") === "on");

  const data = { category, question, answer, status, pinned, shareWithChildren };

  if (id) {
    const existing = await tdb.schoolFaq.findUnique({ where: { id } });
    if (!existing) return { error: "ไม่พบรายการคำถาม" };
    await tdb.schoolFaq.update({ where: { id }, data });
  } else {
    const count = await tdb.schoolFaq.count();
    await tdb.schoolFaq.create({ data: { ...data, schoolId: school.id, sortOrder: count } });
  }

  await refreshSite(schoolCode);
  return { ok: id ? "บันทึกคำตอบและสถานะแล้ว" : "เพิ่มคำถาม-คำตอบเรียบร้อยแล้ว" };
}

export async function deleteFaq(schoolCode: string, id: string): Promise<FaqActionState> {
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const tdb = tenantDb(school.id);
  const existing = await tdb.schoolFaq.findUnique({ where: { id } });
  if (!existing) return { error: "ไม่พบรายการคำถาม" };
  await tdb.schoolFaq.delete({ where: { id } });
  await refreshSite(schoolCode);
  return { ok: "ลบรายการคำถามแล้ว" };
}
