"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { objectExists, PLATFORM_KEY_PREFIX } from "@/core/storage";
import { isIconName, type IconName } from "@/components/icons/registry";
import {
  ANIMATED_TEXT_EFFECTS,
  ANIMATED_TEXT_FONTS,
  ANIMATED_TEXT_SIZES,
  CENTRAL_BLOCK_IMAGE_KEY,
  extractYouTubeId,
  HEX_RE,
  IMAGE_LINK_STYLES,
  isBlockKind,
  normalizeBlockLink,
  PROMO_BUTTON_STYLES,
  YOUTUBE_STYLES,
  type AnimatedTextConfig,
  type AnimatedTextFont,
  type AnimatedTextSize,
  type BlockKind,
  type ImageLinkEntry,
  type ImageLinksConfig,
  type PromoButtonEntry,
  type PromoButtonsConfig,
  type YouTubeGridConfig,
  type YouTubeVideoEntry,
} from "@/core/blocks/meta";

export type CentralBlockState = { ok?: string; error?: string };

function validStyle(kind: BlockKind, raw: string): string {
  if (kind === "IMAGE_LINKS") return raw in IMAGE_LINK_STYLES ? raw : "bento";
  if (kind === "PROMO_BUTTONS") return raw in PROMO_BUTTON_STYLES ? raw : "shimmer";
  if (kind === "ANIMATED_TEXT") return raw in ANIMATED_TEXT_EFFECTS ? raw : "shimmer";
  return raw in YOUTUBE_STYLES ? raw : "cinema";
}

export async function saveCentralBlockAction(_prev: CentralBlockState, form: FormData): Promise<CentralBlockState> {
  await requireSuperAdmin();
  const db = platformDb();

  const id = String(form.get("id") ?? "").trim() || null;
  const kindRaw = String(form.get("kind") ?? "");
  if (!isBlockKind(kindRaw)) return { error: "ประเภทบล็อกไม่ถูกต้อง" };
  const kind: BlockKind = kindRaw;

  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  if (!name) return { error: "กรุณาตั้งชื่อบล็อก" };

  const category = String(form.get("category") ?? "").trim().slice(0, 60) || "ทั่วไป";
  const description = String(form.get("description") ?? "").trim().slice(0, 240) || null;
  const style = validStyle(kind, String(form.get("style") ?? ""));
  const published = form.get("published") !== "off";

  let rawCfg: Record<string, unknown>;
  try {
    rawCfg = JSON.parse(String(form.get("config") ?? "{}"));
  } catch {
    return { error: "ข้อมูลการตั้งค่าไม่ถูกต้อง" };
  }

  let cleanConfig: ImageLinksConfig | PromoButtonsConfig | AnimatedTextConfig | YouTubeGridConfig;

  if (kind === "IMAGE_LINKS") {
    const rawItems = Array.isArray(rawCfg.items) ? rawCfg.items : [];
    const items: ImageLinkEntry[] = [];
    for (const r of rawItems.slice(0, 12)) {
      const it = (r ?? {}) as Partial<ImageLinkEntry>;
      const title = String(it.title ?? "").trim().slice(0, 120);
      const url = normalizeBlockLink(it.url);
      if (!title || !url) continue;
      const imageKey = String(it.imageKey ?? "").trim();
      if (imageKey && !imageKey.startsWith("/landing/")) {
        if (!CENTRAL_BLOCK_IMAGE_KEY.test(imageKey)) return { error: "ไฟล์ภาพไม่ถูกต้อง กรุณาอัปโหลดใหม่" };
        if (!(await objectExists(PLATFORM_KEY_PREFIX + imageKey))) return { error: "ไม่พบไฟล์ภาพที่อัปโหลด กรุณาลองใหม่" };
      }
      items.push({
        id: String(it.id || crypto.randomUUID()),
        imageKey,
        title,
        subtitle: String(it.subtitle ?? "").trim().slice(0, 200) || undefined,
        badge: String(it.badge ?? "").trim().slice(0, 40) || undefined,
        url,
        openNewTab: Boolean(it.openNewTab),
      });
    }
    if (items.length === 0) return { error: "กรุณาเพิ่มภาพลิงก์อย่างน้อย 1 รายการ" };
    const colsNum = Number(rawCfg.cols);
    cleanConfig = {
      heading: String(rawCfg.heading ?? "").trim().slice(0, 120) || undefined,
      subheading: String(rawCfg.subheading ?? "").trim().slice(0, 240) || undefined,
      cols: (colsNum === 2 || colsNum === 3 || colsNum === 4 ? colsNum : 3) as 2 | 3 | 4,
      items,
    };
  } else if (kind === "PROMO_BUTTONS") {
    const rawItems = Array.isArray(rawCfg.items) ? rawCfg.items : [];
    const items: PromoButtonEntry[] = [];
    for (const r of rawItems.slice(0, 12)) {
      const it = (r ?? {}) as Partial<PromoButtonEntry>;
      const title = String(it.title ?? "").trim().slice(0, 100);
      const url = normalizeBlockLink(it.url);
      if (!title || !url) continue;
      const iconRaw = String(it.iconName ?? "sparkles");
      const colorRaw = String(it.color ?? "#2563eb");
      items.push({
        id: String(it.id || crypto.randomUUID()),
        title,
        subtitle: String(it.subtitle ?? "").trim().slice(0, 180) || undefined,
        badge: String(it.badge ?? "").trim().slice(0, 40) || undefined,
        url,
        iconName: (isIconName(iconRaw) ? iconRaw : "sparkles") as IconName,
        color: HEX_RE.test(colorRaw) ? colorRaw : "#2563eb",
        openNewTab: Boolean(it.openNewTab),
      });
    }
    if (items.length === 0) return { error: "กรุณาเพิ่มปุ่มอย่างน้อย 1 รายการ" };
    const colsNum = Number(rawCfg.cols);
    cleanConfig = {
      heading: String(rawCfg.heading ?? "").trim().slice(0, 120) || undefined,
      subheading: String(rawCfg.subheading ?? "").trim().slice(0, 240) || undefined,
      cols: (colsNum === 1 || colsNum === 2 || colsNum === 3 || colsNum === 4 ? colsNum : 3) as 1 | 2 | 3 | 4,
      items,
    };
  } else if (kind === "ANIMATED_TEXT") {
    const text = String(rawCfg.text ?? "").trim().slice(0, 220);
    if (!text) return { error: "กรุณากรอกข้อความแอนิเมต" };
    const fontRaw = String(rawCfg.font ?? "chonburi");
    const sizeRaw = String(rawCfg.size ?? "lg");
    const alignRaw = String(rawCfg.align ?? "center");
    const cFrom = String(rawCfg.colorFrom ?? "#1d4ed8");
    const cTo = String(rawCfg.colorTo ?? "#d97706");
    const urlRaw = String(rawCfg.url ?? "").trim();
    const url = urlRaw ? normalizeBlockLink(urlRaw) : null;
    if (urlRaw && !url) return { error: "ลิงก์ต้องขึ้นต้นด้วย / หรือ https://" };
    cleanConfig = {
      text,
      subtext: String(rawCfg.subtext ?? "").trim().slice(0, 260) || undefined,
      badge: String(rawCfg.badge ?? "").trim().slice(0, 60) || undefined,
      font: (fontRaw in ANIMATED_TEXT_FONTS ? fontRaw : "chonburi") as AnimatedTextFont,
      size: (sizeRaw in ANIMATED_TEXT_SIZES ? sizeRaw : "lg") as AnimatedTextSize,
      align: alignRaw === "left" || alignRaw === "right" ? alignRaw : "center",
      colorFrom: HEX_RE.test(cFrom) ? cFrom : "#1d4ed8",
      colorTo: HEX_RE.test(cTo) ? cTo : "#d97706",
      url: url ?? undefined,
      openNewTab: Boolean(rawCfg.openNewTab),
    };
  } else {
    const rawItems = Array.isArray(rawCfg.items) ? rawCfg.items : [];
    const items: YouTubeVideoEntry[] = [];
    for (const r of rawItems.slice(0, 12)) {
      const it = (r ?? {}) as Partial<YouTubeVideoEntry>;
      const urlStr = String(it.url ?? it.videoId ?? "").trim();
      const videoId = extractYouTubeId(urlStr);
      if (!videoId) continue;
      items.push({
        id: String(it.id || crypto.randomUUID()),
        videoId,
        url: urlStr,
        title: String(it.title ?? "").trim().slice(0, 140) || "วิดีโอแนะนำ",
        subtitle: String(it.subtitle ?? "").trim().slice(0, 200) || undefined,
      });
    }
    if (items.length === 0) return { error: "กรุณาเพิ่มลิงก์ YouTube ที่ถูกต้องอย่างน้อย 1 คลิป" };
    const colsNum = Number(rawCfg.cols);
    const rowsNum = Number(rawCfg.rows);
    cleanConfig = {
      heading: String(rawCfg.heading ?? "").trim().slice(0, 120) || undefined,
      subheading: String(rawCfg.subheading ?? "").trim().slice(0, 240) || undefined,
      cols: (colsNum === 1 || colsNum === 2 || colsNum === 3 || colsNum === 4 ? colsNum : 3) as 1 | 2 | 3 | 4,
      rows: (rowsNum === 1 || rowsNum === 2 || rowsNum === 3 ? rowsNum : 1) as 1 | 2 | 3,
      items,
    };
  }

  if (id) {
    await db.centralContentBlock.update({
      where: { id },
      data: { kind, name, category, description, style, published, config: cleanConfig },
    });
  } else {
    await db.centralContentBlock.create({
      data: { kind, name, category, description, style, published, config: cleanConfig },
    });
  }

  revalidatePath("/admin/blocks");
  return { ok: id ? "บันทึกการแก้ไขบล็อกกลางแล้ว" : "สร้างบล็อกตกแต่งกลางใหม่แล้ว" };
}

export async function toggleCentralBlockAction(id: string, published: boolean) {
  await requireSuperAdmin();
  await platformDb().centralContentBlock.update({ where: { id }, data: { published } });
  revalidatePath("/admin/blocks");
}

export async function deleteCentralBlockAction(id: string) {
  await requireSuperAdmin();
  await platformDb().centralContentBlock.delete({ where: { id } });
  revalidatePath("/admin/blocks");
}
