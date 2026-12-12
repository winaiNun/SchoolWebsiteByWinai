"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { requireSchoolMember } from "@/core/auth/session";
import { birthDatePassword } from "@/core/students/accounts";
import { tenantDb } from "@/core/tenant/db";

export type ChangePasswordState = { error?: string };

/** First sign-in with the birth-date default: the student must choose a new password (PLAN §19.4). */
export async function changeStudentPassword(schoolCode: string, _prev: ChangePasswordState, form: FormData): Promise<ChangePasswordState> {
  const { school, session } = await requireSchoolMember(schoolCode);
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const confirm = String(form.get("confirm") ?? "");

  if (next.length < 8) return { error: "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร" };
  if (next.length > 128) return { error: "รหัสผ่านใหม่ยาวเกินไป" };
  if (next !== confirm) return { error: "ยืนยันรหัสผ่านใหม่ไม่ตรงกัน" };
  if (next === current) return { error: "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม" };

  const tdb = tenantDb(school.id);
  const me = await tdb.student.findFirst({ where: { userId: session.user.id }, select: { studentCode: true, person: { select: { birthDate: true } } } });
  if (me?.person.birthDate && next === birthDatePassword(me.person.birthDate)) return { error: "ห้ามใช้วันเกิดเป็นรหัสผ่าน — คนอื่นเดาได้ง่าย" };
  if (me && next === me.studentCode) return { error: "ห้ามใช้เลขประจำตัวเป็นรหัสผ่าน" };

  try {
    await auth.api.changePassword({ body: { currentPassword: current, newPassword: next, revokeOtherSessions: true }, headers: await headers() });
  } catch {
    return { error: "รหัสผ่านปัจจุบันไม่ถูกต้อง" };
  }
  await tdb.user.update({ where: { id: session.user.id }, data: { mustChangePassword: false } });
  redirect(`/${schoolCode}/student`);
}
