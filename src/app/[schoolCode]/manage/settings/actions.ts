"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { HEX_COLOR, isTheme } from "@/core/site/themes";
import { isFont } from "@/core/site/fonts-meta";
import { normalizeLayout } from "@/core/site/layout";
import { normalizeSections } from "@/core/site/sections";
import { normalizeFooterLinks } from "@/core/site/footer-links";
import { deleteObject, MEDIA_KEY, objectExists, schoolKeyPrefix } from "@/core/storage";

export type SettingsState = { ok?: string; error?: string };

const text = (form: FormData, key: string, max = 500) => {
  const v = String(form.get(key) ?? "").trim();
  return v ? v.slice(0, max) : null;
};

const url = (v: string | null) => (v && /^https:\/\//i.test(v) ? v : null);

export async function saveSettings(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const tdb = tenantDb(school.id);

  const theme = String(form.get("theme") ?? "classic");
  const primaryColor = String(form.get("primaryColor") ?? "");
  const font = String(form.get("font") ?? "sarabun");
  if (!isTheme(theme)) return { error: "ธีมไม่ถูกต้อง" };
  if (!isFont(font)) return { error: "ฟอนต์ไม่ถูกต้อง" };
  if (!HEX_COLOR.test(primaryColor)) return { error: "สีไม่ถูกต้อง" };

  const facebookRaw = text(form, "facebookUrl");
  const mapRaw = text(form, "mapUrl");
  if (facebookRaw && !url(facebookRaw)) return { error: "ลิงก์ Facebook ต้องขึ้นต้นด้วย https://" };
  if (mapRaw && !url(mapRaw)) return { error: "ลิงก์แผนที่ต้องขึ้นต้นด้วย https://" };

  let sections;
  try {
    sections = normalizeSections(JSON.parse(String(form.get("homeSections") ?? "[]")));
  } catch {
    return { error: "ลำดับส่วนหน้าแรกไม่ถูกต้อง" };
  }

  const current = await tdb.schoolSettings.findUnique({ where: { schoolId: school.id } });
  const logoKey = String(form.get("logoKey") ?? "").trim() || null;
  if (logoKey && logoKey !== current?.logoKey) {
    // A new logo must come from this school's upload pipeline (preset "logo")
    if (!MEDIA_KEY.test(logoKey) || !logoKey.startsWith("branding/") || logoKey.startsWith("branding/hero/")) return { error: "โลโก้ไม่ถูกต้อง" };
    if (!(await objectExists(schoolKeyPrefix(school.id) + logoKey))) return { error: "ไม่พบไฟล์โลโก้ กรุณาอัปโหลดใหม่" };
  }

  const heroImageKey = String(form.get("heroImageKey") ?? "").trim() || null;
  if (heroImageKey && heroImageKey !== current?.heroImageKey) {
    if (!MEDIA_KEY.test(heroImageKey) || !heroImageKey.startsWith("branding/hero/")) return { error: "ภาพปกไม่ถูกต้อง" };
    if (!(await objectExists(schoolKeyPrefix(school.id) + heroImageKey))) return { error: "ไม่พบไฟล์ภาพปก กรุณาอัปโหลดใหม่" };
  }
  let footerLinks;
  try {
    footerLinks = normalizeFooterLinks(JSON.parse(String(form.get("footerLinks") ?? "[]")));
  } catch {
    return { error: "ลิงก์หน่วยงานไม่ถูกต้อง" };
  }

  const data = {
    theme,
    font,
    primaryColor,
    motto: text(form, "motto", 200),
    about: text(form, "about", 20000),
    address: text(form, "address"),
    phone: text(form, "phone", 50),
    email: text(form, "email", 200),
    facebookUrl: url(facebookRaw),
    mapUrl: url(mapRaw),
    appShortName: text(form, "appShortName", 30),
    homeSections: sections,
    layout: normalizeLayout({
      homeNews: { cols: Number(form.get("homeNewsCols")), rows: Number(form.get("homeNewsRows")) },
      newsArchive: { cols: Number(form.get("newsArchiveCols")), rows: Number(form.get("newsArchiveRows")) },
    }),
    logoKey,
    heroImageKey,
    footerLinks,
  };
  await tdb.schoolSettings.upsert({ where: { schoolId: school.id }, update: data, create: { ...data, schoolId: school.id } });
  if (current?.logoKey && current.logoKey !== logoKey) await deleteObject(schoolKeyPrefix(school.id) + current.logoKey).catch(() => {});
  if (current?.heroImageKey && current.heroImageKey !== heroImageKey) await deleteObject(schoolKeyPrefix(school.id) + current.heroImageKey).catch(() => {});

  revalidatePath(`/${schoolCode}`, "layout");
  return { ok: "บันทึกแล้ว" };
}
