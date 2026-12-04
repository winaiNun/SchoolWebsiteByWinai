"use server";

import { revalidatePath, updateTag } from "next/cache";
import { schoolCodeTag } from "@/core/tenant/cache";
import { platformDb, platformTx } from "@/core/tenant/db";
import { requireSuperAdmin } from "@/core/auth/session";
import { createCredentialUser, LOCAL_ID_PATTERN, schoolUsername } from "@/core/auth/users";
import { SCHOOL_CODE_PATTERN } from "@/core/tenant/school";

export type CreateSchoolState = { ok?: string; error?: string };

export async function createSchool(_prev: CreateSchoolState, form: FormData): Promise<CreateSchoolState> {
  await requireSuperAdmin(); // re-check on every action, never trust the UI

  const code = String(form.get("code") ?? "").trim();
  const name = String(form.get("name") ?? "").trim();
  const adminId = String(form.get("adminId") ?? "").trim();
  const adminName = String(form.get("adminName") ?? "").trim() || `แอดมิน ${name}`;
  const password = String(form.get("password") ?? "");

  if (!SCHOOL_CODE_PATTERN.test(code)) return { error: "รหัสโรงเรียนต้องเป็นตัวเลข 10 หลัก" };
  if (!name) return { error: "กรุณากรอกชื่อโรงเรียน" };
  if (!LOCAL_ID_PATTERN.test(adminId)) return { error: "ชื่อผู้ใช้แอดมินใช้ได้เฉพาะ a-z 0-9 . _ - (ไม่เกิน 40 ตัว)" };
  if (password.length < 8) return { error: "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร" };

  if (await platformDb().school.findUnique({ where: { code } })) return { error: `มีโรงเรียนรหัส ${code} อยู่แล้ว` };

  // One transaction: school + admin user + membership (membership needs RLS bypass)
  await platformTx(async (tx) => {
    const school = await tx.school.create({ data: { code, name } });
    const user = await createCredentialUser(tx, {
      name: adminName,
      username: schoolUsername(code, adminId),
      password,
    });
    await tx.membership.create({ data: { userId: user.id, schoolId: school.id, role: "SCHOOL_ADMIN" } });
  });

  updateTag(schoolCodeTag(code)); // a cached "no such school" for this code must go
  revalidatePath("/admin");
  revalidatePath("/admin/schools");
  return { ok: `เพิ่ม ${name} แล้ว — แอดมินเข้าสู่ระบบที่ /${code}/login ด้วยชื่อผู้ใช้ "${adminId}"` };
}
