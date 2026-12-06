"use server";

import { revalidatePath, updateTag } from "next/cache";
import { schoolCodeTag } from "@/core/tenant/cache";
import { platformDb, platformTx } from "@/core/tenant/db";
import { requireSuperAdmin } from "@/core/auth/session";
import { createCredentialUser, LOCAL_ID_PATTERN, schoolUsername } from "@/core/auth/users";
import { SCHOOL_CODE_PATTERN } from "@/core/tenant/school";
import { isSiteType, isValidTenantSlug, SITE_TYPES } from "@/core/tenant/site-types";
import { MODULE_KEYS } from "@/core/site/modules";

export type CreateSchoolState = { ok?: string; error?: string };

export async function createSchool(_prev: CreateSchoolState, form: FormData): Promise<CreateSchoolState> {
  await requireSuperAdmin(); // re-check on every action, never trust the UI

  const code = String(form.get("code") ?? "").trim();
  const slugRaw = String(form.get("slug") ?? "").trim().toLowerCase();
  const siteTypeRaw = String(form.get("siteType") ?? "SCHOOL");
  const name = String(form.get("name") ?? "").trim();
  const adminId = String(form.get("adminId") ?? "").trim();
  const adminName = String(form.get("adminName") ?? "").trim() || `แอดมิน ${name}`;
  const password = String(form.get("password") ?? "");

  if (!SCHOOL_CODE_PATTERN.test(code)) return { error: "รหัสโรงเรียน/รหัสอ้างอิงต้องเป็นตัวเลข 10 หลัก" };
  if (!isSiteType(siteTypeRaw)) return { error: "ประเภทเว็บไซต์ไม่ถูกต้อง" };
  if (slugRaw && !isValidTenantSlug(slugRaw)) {
    return { error: "URL สั้น (slug) ใช้ได้เฉพาะ a-z 0-9 และ - (3–60 ตัว) และห้ามซ้ำคำสงวนของระบบ" };
  }
  if (!name) return { error: "กรุณากรอกชื่อโรงเรียนหรือหน่วยงาน" };
  if (!LOCAL_ID_PATTERN.test(adminId)) return { error: "ชื่อผู้ใช้แอดมินใช้ได้เฉพาะ a-z 0-9 . _ - (ไม่เกิน 40 ตัว)" };
  if (password.length < 8) return { error: "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร" };

  const pdb = platformDb();
  if (await pdb.school.findUnique({ where: { code } })) return { error: `มีรหัส ${code} อยู่แล้ว` };
  if (slugRaw && (await pdb.school.findUnique({ where: { slug: slugRaw } }))) {
    return { error: `มี URL สั้น "/${slugRaw}" อยู่แล้ว` };
  }

  const presetModules = new Set(SITE_TYPES[siteTypeRaw].defaultModules);

  // One transaction: site + module preset + admin user + membership (membership needs RLS bypass)
  await platformTx(async (tx) => {
    const school = await tx.school.create({
      data: { code, slug: slugRaw || null, siteType: siteTypeRaw, name },
    });
    if (siteTypeRaw !== "SCHOOL") {
      await tx.schoolModule.createMany({
        data: MODULE_KEYS.map((m) => ({ schoolId: school.id, module: m, enabled: presetModules.has(m) })),
      });
    }
    const user = await createCredentialUser(tx, {
      name: adminName,
      username: schoolUsername(code, adminId),
      password,
    });
    await tx.membership.create({ data: { userId: user.id, schoolId: school.id, role: "SCHOOL_ADMIN" } });
  });

  updateTag(schoolCodeTag(code)); // a cached "no such school" for this code must go
  if (slugRaw) updateTag(schoolCodeTag(slugRaw));
  revalidatePath("/admin");
  revalidatePath("/admin/schools");
  const urlHint = slugRaw ? `/${slugRaw} หรือ /${code}` : `/${code}`;
  return { ok: `เพิ่ม ${name} แล้ว (${urlHint}) — แอดมินเข้าสู่ระบบที่ /${code}/login ด้วยชื่อผู้ใช้ "${adminId}"` };
}
