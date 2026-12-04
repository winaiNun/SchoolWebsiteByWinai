"use server";

import { refreshSite } from "@/core/tenant/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { objectExists, schoolKeyPrefix } from "@/core/storage";
import { normalizeMenu, type NavMenu } from "@/core/site/menu";
import { Prisma } from "@/generated/prisma/client";

export type MenuState = { error?: string; ok?: string; at?: number };

const featureKeys = (m: NavMenu | null) => new Set((m?.items ?? []).flatMap((i) => (i.kind === "mega" && i.feature?.imageKey ? [i.feature.imageKey] : [])));

/** Save the site menu (intent=reset → back to the default menu). Stays on the page. */
export async function saveMenu(_prev: MenuState, form: FormData): Promise<MenuState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site) return { error: "ไม่พบโรงเรียน" };
  const tdb = tenantDb(school.id);

  if (form.get("intent") === "reset") {
    await tdb.schoolSettings.upsert({ where: { schoolId: school.id }, create: { schoolId: school.id, navMenu: Prisma.DbNull }, update: { navMenu: Prisma.DbNull } });
    await refreshSite(schoolCode);
    return { ok: "คืนค่าเมนูเริ่มต้นแล้ว", at: Date.now() };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("menu") ?? ""));
  } catch {
    return { error: "ข้อมูลเมนูไม่ถูกต้อง" };
  }
  const menu = normalizeMenu(raw, school.code);
  if (!menu) return { error: "ข้อมูลเมนูไม่ถูกต้อง" };
  if (menu.items.length === 0) return { error: "เมนูต้องมีอย่างน้อย 1 รายการ" };

  // a new feature picture must come from this school's upload pipeline
  const before = featureKeys(site.settings.navMenu);
  for (const k of featureKeys(menu)) if (!before.has(k) && !(await objectExists(schoolKeyPrefix(school.id) + k))) return { error: "ไม่พบไฟล์ภาพของการ์ดเด่น กรุณาอัปโหลดใหม่" };

  const value = menu as unknown as Prisma.InputJsonValue;
  await tdb.schoolSettings.upsert({ where: { schoolId: school.id }, create: { schoolId: school.id, navMenu: value }, update: { navMenu: value } });
  await refreshSite(schoolCode);
  return { ok: "บันทึกเมนูแล้ว — หน้าเว็บเปลี่ยนทันที", at: Date.now() };
}
