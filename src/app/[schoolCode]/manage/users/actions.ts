"use server";

import { revalidatePath } from "next/cache";
import { tenantTx } from "@/core/tenant/db";
import { requireSchoolMember } from "@/core/auth/session";
import { createCredentialUser, LOCAL_ID_PATTERN, schoolUsername } from "@/core/auth/users";

export type AddUserState = { ok?: string; error?: string };

const ROLES = ["TEACHER", "SCHOOL_ADMIN"] as const;

export async function addUser(_prev: AddUserState, form: FormData): Promise<AddUserState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);

  const localId = String(form.get("localId") ?? "").trim();
  const name = String(form.get("name") ?? "").trim();
  const role = String(form.get("role"));
  const password = String(form.get("password") ?? "");
  const staffIdRaw = String(form.get("staffId") ?? "").trim();
  const staffId = /^[0-9a-f-]{36}$/i.test(staffIdRaw) ? staffIdRaw : null;

  if (!LOCAL_ID_PATTERN.test(localId)) return { error: "ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 . _ - (ไม่เกิน 40 ตัว)" };
  if (!name) return { error: "กรุณากรอกชื่อ-สกุล" };
  if (!ROLES.includes(role as (typeof ROLES)[number])) return { error: "บทบาทไม่ถูกต้อง" };
  if (password.length < 8) return { error: "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร" };

  const username = schoolUsername(school.code, localId);
  // Membership and optional staff link are written under this school's RLS context only (no bypass)
  const result = await tenantTx(school.id, async (tx) => {
    if (await tx.user.findUnique({ where: { username } })) return { error: `มีชื่อผู้ใช้ "${localId}" ในโรงเรียนนี้แล้ว` };
    if (staffId) {
      const target = await tx.staff.findFirst({ where: { id: staffId, userId: null }, select: { id: true } });
      if (!target) return { error: "บุคลากรที่เลือกถูกผูกบัญชีแล้วหรือไม่พบในโรงเรียนนี้" };
    }
    const user = await createCredentialUser(tx, { name, username, password });
    await tx.membership.create({ data: { userId: user.id, schoolId: school.id, role: role as (typeof ROLES)[number] } });
    if (staffId) {
      await tx.staff.update({ where: { id: staffId }, data: { userId: user.id } });
    }
    return { ok: true as const };
  });
  if ("error" in result) return { error: result.error };

  revalidatePath(`/${schoolCode}/manage/users`);
  revalidatePath(`/${schoolCode}/manage/staff`);
  revalidatePath(`/${schoolCode}/manage/orders`);
  return { ok: `เพิ่ม ${name}${staffId ? " และผูกกับทำเนียบบุคลากร" : ""}แล้ว — เข้าสู่ระบบด้วยชื่อผู้ใช้ "${localId}"` };
}
