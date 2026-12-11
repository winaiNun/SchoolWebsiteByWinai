"use server";

import { requireSchoolMember } from "@/core/auth/session";
import { refreshSite } from "@/core/tenant/cache";
import { tenantDb } from "@/core/tenant/db";
import { HEX_COLOR, isTheme } from "@/core/site/themes";
import { isFont } from "@/core/site/fonts-meta";
import { normalizeHero, normalizeLayout, normalizeLogin, normalizeMourning, normalizeScrollProgress, normalizeVisitorStats } from "@/core/site/layout";
import { VIDEO_KEY } from "@/core/media/video";
import { normalizePageSections, referencedBlockIds, referencedSlideshowIds, sectionBgKeys } from "@/core/site/sections";
import { normalizeFooterLinks } from "@/core/site/footer-links";
import { MEDIA_KEY, objectExists, schoolKeyPrefix } from "@/core/storage";
import { deleteSchoolFile } from "@/core/files";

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

  let pageSections;
  try {
    pageSections = normalizePageSections(JSON.parse(String(form.get("pageSections") ?? "{}")));
  } catch {
    return { error: "ลำดับส่วนของหน้าไม่ถูกต้อง" };
  }
  // slideshows & content blocks must belong to this school (RLS hides others, so a foreign id simply isn't found)
  const wanted = referencedSlideshowIds(pageSections);
  if (wanted.length) {
    const found = await tdb.slideshow.count({ where: { id: { in: wanted } } });
    if (found !== wanted.length) return { error: "ชุดสไลด์ที่เลือกไม่ถูกต้อง กรุณาเลือกใหม่" };
  }
  const wantedBlocks = referencedBlockIds(pageSections);
  if (wantedBlocks.length) {
    const foundBlocks = await tdb.contentBlock.count({ where: { id: { in: wantedBlocks } } });
    if (foundBlocks !== wantedBlocks.length) return { error: "บล็อกตกแต่งที่เลือกไม่ถูกต้อง กรุณาเลือกใหม่" };
  }

  const current = await tdb.schoolSettings.findUnique({ where: { schoolId: school.id } });
  // section background pictures: new ones must exist in this school's storage (uploaded with preset sectionBg)
  // menu bar / mega panel backgrounds (same picture rules as sections)
  const jsonOr = (name: string) => {
    try {
      return JSON.parse(String(form.get(name) || "null"));
    } catch {
      return null;
    }
  };
  const barBgs = normalizeLayout({ headerBg: jsonOr("headerBg"), megaBg: jsonOr("megaBg") });
  const layoutBgKeys = (l: { headerBg?: { imageKey?: string }; megaBg?: { imageKey?: string } }) =>
    [l.headerBg?.imageKey, l.megaBg?.imageKey].filter((k): k is string => Boolean(k));
  const oldBgKeys = current
    ? [...new Set([...sectionBgKeys(normalizePageSections(current.pageSections, current.homeSections)), ...layoutBgKeys(normalizeLayout(current.layout))])]
    : [];
  const bgKeys = [...new Set([...sectionBgKeys(pageSections), ...layoutBgKeys(barBgs)])];
  for (const k of bgKeys.filter((k) => !oldBgKeys.includes(k))) {
    if (!(await objectExists(schoolKeyPrefix(school.id) + k))) return { error: "ไม่พบไฟล์ภาพพื้นหลัง กรุณาอัปโหลดใหม่" };
  }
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
  const heroVideoKey = String(form.get("heroVideoKey") ?? "").trim() || null;
  if (heroVideoKey && heroVideoKey !== current?.heroVideoKey) {
    if (!VIDEO_KEY.test(heroVideoKey)) return { error: "วิดีโอแบนเนอร์ไม่ถูกต้อง" };
    if (!(await objectExists(schoolKeyPrefix(school.id) + heroVideoKey))) return { error: "ไม่พบไฟล์วิดีโอ กรุณาอัปโหลดใหม่" };
  }
  // Header picture(s): must come from this school's "headerBrand" uploads
  const headerKeys = { headerImageKey: "", headerImageDarkKey: "" } as Record<"headerImageKey" | "headerImageDarkKey", string | null>;
  for (const k of ["headerImageKey", "headerImageDarkKey"] as const) {
    const v = String(form.get(k) ?? "").trim() || null;
    if (v && v !== current?.[k]) {
      if (!MEDIA_KEY.test(v) || !v.startsWith("branding/header/")) return { error: "ภาพหัวเว็บไม่ถูกต้อง" };
      if (!(await objectExists(schoolKeyPrefix(school.id) + v))) return { error: "ไม่พบไฟล์ภาพหัวเว็บ กรุณาอัปโหลดใหม่" };
    }
    headerKeys[k] = v;
  }
  let heroOptions;
  try {
    heroOptions = normalizeHero(JSON.parse(String(form.get("heroOptions") ?? "{}")));
  } catch {
    heroOptions = normalizeHero({});
  }
  let visitorStatsOptions;
  try {
    visitorStatsOptions = normalizeVisitorStats(JSON.parse(String(form.get("visitorStatsOptions") ?? "{}")));
  } catch {
    visitorStatsOptions = normalizeVisitorStats({});
  }
  let scrollProgressOptions;
  try {
    scrollProgressOptions = normalizeScrollProgress(JSON.parse(String(form.get("scrollProgressOptions") ?? "{}")));
  } catch {
    scrollProgressOptions = normalizeScrollProgress({});
  }
  let mourningOptions;
  try {
    mourningOptions = normalizeMourning(JSON.parse(String(form.get("mourningOptions") ?? "{}")));
  } catch {
    mourningOptions = normalizeMourning({});
  }
  let loginOptions;
  try {
    loginOptions = normalizeLogin(JSON.parse(String(form.get("loginOptions") ?? "{}")));
  } catch {
    loginOptions = normalizeLogin({});
  }
  const oldLoginKey = current ? normalizeLayout(current.layout).login.imageKey : undefined;
  if (loginOptions.imageKey && loginOptions.imageKey !== oldLoginKey && loginOptions.imageKey !== current?.heroImageKey) {
    if (!MEDIA_KEY.test(loginOptions.imageKey) || !loginOptions.imageKey.startsWith("branding/hero/")) {
      return { error: "ภาพหน้าเข้าสู่ระบบไม่ถูกต้อง" };
    }
    if (!(await objectExists(schoolKeyPrefix(school.id) + loginOptions.imageKey))) {
      return { error: "ไม่พบไฟล์ภาพหน้าเข้าสู่ระบบ กรุณาอัปโหลดใหม่" };
    }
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
    pageSections,
    layout: normalizeLayout({
      width: String(form.get("siteWidth") ?? "standard"),
      homeNews: { cols: Number(form.get("homeNewsCols")), rows: Number(form.get("homeNewsRows")) },
      newsArchive: { cols: Number(form.get("newsArchiveCols")), rows: Number(form.get("newsArchiveRows")) },
      heroFocus: { x: Number(form.get("heroFocusX") ?? 50), y: Number(form.get("heroFocusY") ?? 50) },
      hero: heroOptions,
      visitorStats: visitorStatsOptions,
      scrollProgress: scrollProgressOptions,
      mourning: mourningOptions,
      login: loginOptions,
      secondaryColor: String(form.get("secondaryColor") ?? "").trim() || undefined,
      headerBrand: String(form.get("headerBrand") ?? "logoText"),
      headerBg: barBgs.headerBg,
      megaBg: barBgs.megaBg,
    }),
    logoKey,
    heroImageKey,
    heroVideoKey,
    headerImageKey: headerKeys.headerImageKey,
    headerImageDarkKey: headerKeys.headerImageDarkKey,
    footerLinks,
  };
  await tdb.schoolSettings.upsert({ where: { schoolId: school.id }, update: data, create: { ...data, schoolId: school.id } });
  if (current?.logoKey && current.logoKey !== logoKey) await deleteSchoolFile(school.id, current.logoKey);
  for (const k of ["headerImageKey", "headerImageDarkKey"] as const) {
    if (current?.[k] && current[k] !== headerKeys[k]) await deleteSchoolFile(school.id, current[k]);
  }
  if (current?.heroVideoKey && current.heroVideoKey !== heroVideoKey) await deleteSchoolFile(school.id, current.heroVideoKey);
  if (current?.heroImageKey && current.heroImageKey !== heroImageKey && current.heroImageKey !== loginOptions.imageKey) {
    await deleteSchoolFile(school.id, current.heroImageKey);
  }
  if (oldLoginKey && oldLoginKey !== loginOptions.imageKey && oldLoginKey !== heroImageKey) {
    await deleteSchoolFile(school.id, oldLoginKey);
  }
  for (const k of oldBgKeys.filter((k) => !bgKeys.includes(k))) await deleteSchoolFile(school.id, k);

  await refreshSite(schoolCode);
  return { ok: "บันทึกแล้ว" };
}
