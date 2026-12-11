"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantTx } from "@/core/tenant/db";
import { validateNationalId } from "@/core/thai-id";
import { encryptId, idHash } from "@/core/students/pii";
import { Prisma } from "@/generated/prisma/client";

export type StudentPortalState = { ok?: string; error?: string };

/** Student submits a self-edit profile request (e.g. English name, phone, parent 13-digit IDs for GPAX) for teacher/registrar approval. */
export async function submitStudentProfileRequest(
  schoolCode: string,
  _prev: StudentPortalState,
  form: FormData,
): Promise<StudentPortalState> {
  const { school, session } = await requireSchoolMember(schoolCode);

  const trim = (k: string, max = 120) => {
    const v = String(form.get(k) ?? "").trim();
    return v ? v.slice(0, max) : undefined;
  };

  const fatherNidRaw = String(form.get("fatherNationalId") ?? "").trim();
  const motherNidRaw = String(form.get("motherNationalId") ?? "").trim();

  const fCheck = validateNationalId(fatherNidRaw, { allowGCode: false, required: false });
  if (!fCheck.ok) return { error: `เลขบัตรบิดา: ${fCheck.error}` };
  const mCheck = validateNationalId(motherNidRaw, { allowGCode: false, required: false });
  if (!mCheck.ok) return { error: `เลขบัตรมารดา: ${mCheck.error}` };
  if (fCheck.normalized && mCheck.normalized && fCheck.normalized === mCheck.normalized) {
    return { error: "เลขบัตรประชาชนบิดาและมารดาต้องไม่ซ้ำกัน" };
  }

  const payload: Record<string, unknown> = {
    firstNameEn: trim("firstNameEn", 100),
    lastNameEn: trim("lastNameEn", 100),
    phone: trim("phone", 40),
    email: trim("email", 120),
    ...(fCheck.normalized
      ? {
          fatherNationalIdEnc: encryptId(fCheck.normalized),
          fatherNationalIdHash: idHash(fCheck.normalized),
          fatherNationalIdLast4: fCheck.normalized.slice(-4),
        }
      : {}),
    ...(mCheck.normalized
      ? {
          motherNationalIdEnc: encryptId(mCheck.normalized),
          motherNationalIdHash: idHash(mCheck.normalized),
          motherNationalIdLast4: mCheck.normalized.slice(-4),
        }
      : {}),
  };

  const hasAny = Object.values(payload).some((v) => v !== undefined);
  if (!hasAny) return { error: "กรุณากรอกข้อมูลอย่างน้อย 1 ช่องที่ต้องการขอแก้ไข" };

  const note = trim("note", 300) ?? null;

  const res = await tenantTx(school.id, async (tx) => {
    const student = await tx.student.findUnique({ where: { userId: session.user.id }, select: { id: true } });
    if (!student) return { error: "ไม่พบทะเบียนนักเรียนที่เชื่อมกับบัญชีนี้" };

    await tx.studentProfileRequest.create({
      data: {
        schoolId: school.id,
        studentId: student.id,
        requestedByUserId: session.user.id,
        status: "PENDING",
        payload: payload as Prisma.InputJsonValue,
        note,
      },
    });
    return { ok: "ส่งคำขอแก้ไขประวัติส่วนตัวเรียบร้อยแล้ว — รอครูที่ปรึกษา/งานทะเบียนตรวจสอบอนุมัติ" };
  });

  if (res.error) return res;
  revalidatePath(`/${schoolCode}/student`);
  return res;
}
