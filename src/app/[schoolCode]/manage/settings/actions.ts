"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { HEX_COLOR, isTheme } from "@/core/site/themes";
import { isFont } from "@/core/site/fonts-meta";
import { normalizeSections } from "@/core/site/sections";
import { deleteObject, processImage, putObject, schoolKeyPrefix } from "@/core/storage";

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
  let logoKey = current?.logoKey ?? null;
  const logo = form.get("logo");
  try {
    if (logo instanceof File && logo.size > 0) {
      const img = await processImage(logo, { maxWidth: 512, square: true });
      if (img) {
        logoKey = `logo-${Date.now()}.png`; // new key per upload: media is cached as immutable
        await putObject(schoolKeyPrefix(school.id) + logoKey, img.body, img.contentType);
      }
    } else if (form.get("removeLogo") === "on") {
      logoKey = null;
    }
  } catch (e) {
    return { error: (e as Error).message };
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
    logoKey,
  };
  await tdb.schoolSettings.upsert({ where: { schoolId: school.id }, update: data, create: { ...data, schoolId: school.id } });
  if (current?.logoKey && current.logoKey !== logoKey) await deleteObject(schoolKeyPrefix(school.id) + current.logoKey).catch(() => {});

  revalidatePath(`/${schoolCode}`, "layout");
  return { ok: "บันทึกแล้ว" };
}
