"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { provisionClassroomAccounts, resetStudentPassword, type ProvisionResult } from "@/core/students/accounts";
import { tenantDb } from "@/core/tenant/db";

const UUID = /^[0-9a-f-]{36}$/i;

/** One classroom per call — the page calls it room by room to show progress and stay under time limits. */
export async function createClassroomAccounts(schoolCode: string, yearId: string, classroomId: string): Promise<ProvisionResult | { error: string }> {
  const { school, session } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!UUID.test(yearId) || !UUID.test(classroomId)) return { error: "ห้องเรียนไม่ถูกต้อง" };
  const room = await tenantDb(school.id).classroom.findFirst({ where: { id: classroomId, yearId }, select: { id: true } });
  if (!room) return { error: "ไม่พบห้องเรียน" };

  const result = await provisionClassroomAccounts(school, yearId, classroomId);
  if (result.created > 0) {
    await tenantDb(school.id).auditLog.create({
      data: { schoolId: school.id, userId: session.user.id, action: "student.accounts.create", detail: { classroomId, created: result.created } },
    });
  }
  revalidatePath(`/${schoolCode}/manage/students/accounts`);
  return result;
}

export async function resetStudentPasswordAction(schoolCode: string, studentId: string): Promise<{ ok?: true; error?: string }> {
  const { school, session } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!UUID.test(studentId)) return { error: "ไม่พบนักเรียน" };
  const r = await resetStudentPassword(school.id, studentId);
  if ("error" in r) return { error: r.error };
  await tenantDb(school.id).auditLog.create({
    data: { schoolId: school.id, userId: session.user.id, action: "student.accounts.reset", detail: { studentId } },
  });
  revalidatePath(`/${schoolCode}/manage/students/accounts`);
  return { ok: true };
}
