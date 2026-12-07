"use server";

import { revalidatePath } from "next/cache";
import { canManageModule, requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { objectExists, schoolKeyPrefix } from "@/core/storage";
import { isIconName, type IconName } from "@/components/icons/registry";
import {
  ANIMATED_TEXT_EFFECTS,
  ANIMATED_TEXT_FONTS,
  ANIMATED_TEXT_SIZES,
  BLOCK_IMAGE_KEY,
  CENTRAL_BLOCK_IMAGE_KEY,
  extractYouTubeId,
  HEX_RE,
  IMAGE_LINK_STYLES,
  isBlockKind,
  normalizeBlockLink,
  PROMO_BUTTON_STYLES,
  SHARED_SCHOOL_BLOCK_IMAGE_KEY,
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

export type BlockActionState = { ok?: string; error?: string; savedId?: string };

async function requireManager(schoolCode: string) {
  const ctx = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  if (!canManageModule(ctx.membership, "blocks")) throw new Error("forbidden");
  return { ...ctx, db: tenantDb(ctx.school.id), prefix: schoolKeyPrefix(ctx.school.id) };
}

async function refreshBlocks(schoolCode: string) {
  await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage/blocks`);
  revalidatePath(`/${schoolCode}/manage/settings`);
}

function validStyle(kind: BlockKind, raw: string): string {
  if (kind === "IMAGE_LINKS") return raw in IMAGE_LINK_STYLES ? raw : "grid";
  if (kind === "PROMO_BUTTONS") return raw in PROMO_BUTTON_STYLES ? raw : "shimmer";
  if (kind === "ANIMATED_TEXT") return raw in ANIMATED_TEXT_EFFECTS ? raw : "shimmer";
  return raw in YOUTUBE_STYLES ? raw : "cinema";
}

export async function saveContentBlockAction(_prev: BlockActionState, form: FormData): Promise<BlockActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  let ctx: Awaited<ReturnType<typeof requireManager>>;
  try {
    ctx = await requireManager(schoolCode);
  } catch {
    return { error: "คุณไม่ได้รับสิทธิ์จัดการบล็อกตกแต่งหน้าเว็บ" };
  }
  const { school, db, prefix } = ctx;

  const id = String(form.get("id") ?? "").trim() || null;
  const kindRaw = String(form.get("kind") ?? "");
  if (!isBlockKind(kindRaw)) return { error: "ประเภทบล็อกไม่ถูกต้อง" };
  const kind: BlockKind = kindRaw;

  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  if (!name) return { error: "กรุณาตั้งชื่อบล็อก" };

  const style = validStyle(kind, String(form.get("style") ?? ""));
  const enabled = form.get("enabled") !== "off";
  const shareWithChildren = school.siteType === "EDUCATION_AREA" && form.get("shareWithChildren") === "on";

  let rawCfg: Record<string, unknown>;
  try {
    rawCfg = JSON.parse(String(form.get("config") ?? "{}"));
  } catch {
    return { error: "ข้อมูลการตั้งค่าบล็อกไม่ถูกต้อง" };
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
      if (
        imageKey &&
        !imageKey.startsWith("/landing/") &&
        !CENTRAL_BLOCK_IMAGE_KEY.test(imageKey) &&
        !SHARED_SCHOOL_BLOCK_IMAGE_KEY.test(imageKey)
      ) {
        if (!BLOCK_IMAGE_KEY.test(imageKey)) return { error: "ไฟล์ภาพไม่ถูกต้อง กรุณาอัปโหลดใหม่" };
        if (!(await objectExists(prefix + imageKey))) return { error: "ไม่พบไฟล์ภาพที่อัปโหลด กรุณาลองใหม่" };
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
    if (items.length === 0) return { error: "กรุณาเพิ่มภาพลิงก์อย่างน้อย 1 รายการ (ระบุชื่อและลิงก์)" };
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
    if (items.length === 0) return { error: "กรุณาเพิ่มปุ่มอย่างน้อย 1 รายการ (ระบุชื่อปุ่มและลิงก์)" };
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

  let savedId: string;
  if (id) {
    const existing = await db.contentBlock.findFirst({ where: { id } });
    if (!existing) return { error: "ไม่พบบล็อกที่ต้องการแก้ไข" };
    await db.contentBlock.update({
      where: { id },
      data: { kind, name, style, enabled, shareWithChildren, config: cleanConfig },
    });
    savedId = id;
  } else {
    const created = await db.contentBlock.create({
      data: { schoolId: school.id, kind, name, style, enabled, shareWithChildren, config: cleanConfig },
    });
    savedId = created.id;
  }

  await refreshBlocks(schoolCode);
  return { ok: id ? "บันทึกการแก้ไขบล็อกแล้ว" : "สร้างบล็อกตกแต่งใหม่แล้ว", savedId };
}

export async function toggleContentBlockAction(schoolCode: string, id: string, enabled: boolean) {
  const { db } = await requireManager(schoolCode);
  await db.contentBlock.updateMany({ where: { id }, data: { enabled } });
  await refreshBlocks(schoolCode);
}

export async function deleteContentBlockAction(schoolCode: string, id: string) {
  const { db } = await requireManager(schoolCode);
  await db.contentBlock.deleteMany({ where: { id } });
  await refreshBlocks(schoolCode);
}

/** Adopt (clone) a published central platform block into this school/district so it can be placed on any page & customized. */
export async function adoptCentralBlockAction(schoolCode: string, centralBlockId: string): Promise<{ ok?: string; error?: string }> {
  const { school, db } = await requireManager(schoolCode);
  const src = await platformDb().centralContentBlock.findFirst({
    where: { id: centralBlockId, published: true },
  });
  if (!src || !isBlockKind(src.kind)) return { error: "ไม่พบบล็อกกลางที่เลือก" };

  await db.contentBlock.create({
    data: {
      schoolId: school.id,
      kind: src.kind,
      name: src.name,
      style: src.style,
      config: src.config ?? {},
      enabled: true,
      sourceCentralId: src.id,
      sourceLabel: "คลังกลางแพลตฟอร์ม",
    },
  });
  await refreshBlocks(schoolCode);
  return { ok: `ดึงบล็อก “${src.name}” มาไว้ในเว็บไซต์เรียบร้อยแล้ว` };
}

/** Adopt (clone) a shared block from this school's parent Education Area (district) into this school. */
export async function adoptDistrictBlockAction(schoolCode: string, districtBlockId: string): Promise<{ ok?: string; error?: string }> {
  const { school, db } = await requireManager(schoolCode);
  if (!school.parentSiteId) return { error: "โรงเรียนนี้ไม่ได้ผูกสังกัดเขตพื้นที่การศึกษา" };

  const parent = await platformDb().school.findUnique({
    where: { id: school.parentSiteId },
    select: { id: true, code: true, name: true },
  });
  if (!parent) return { error: "ไม่พบข้อมูลเขตพื้นที่ต้นสังกัด" };

  const src = await tenantDb(parent.id).contentBlock.findFirst({
    where: { id: districtBlockId, shareWithChildren: true, enabled: true },
  });
  if (!src || !isBlockKind(src.kind)) return { error: "ไม่พบบล็อกที่แชร์จากเขตพื้นที่" };

  // Rewrite parent's own uploaded image keys (`blocks/images/...`) to `school:<parentCode>:<key>` so images render seamlessly
  let clonedConfig = (src.config && typeof src.config === "object" ? src.config : {}) as Record<string, unknown>;
  if (src.kind === "IMAGE_LINKS" && Array.isArray(clonedConfig.items)) {
    clonedConfig = {
      ...clonedConfig,
      items: (clonedConfig.items as ImageLinkEntry[]).map((it) => ({
        ...it,
        imageKey:
          it.imageKey && BLOCK_IMAGE_KEY.test(it.imageKey)
            ? `school:${parent.code}:${it.imageKey}`
            : it.imageKey,
      })),
    };
  }

  await db.contentBlock.create({
    data: {
      schoolId: school.id,
      kind: src.kind,
      name: src.name,
      style: src.style,
      config: clonedConfig as object,
      enabled: true,
      sourceBlockId: src.id,
      sourceLabel: parent.name,
    },
  });
  await refreshBlocks(schoolCode);
  return { ok: `ดึงบล็อก “${src.name}” จาก ${parent.name} เรียบร้อยแล้ว` };
}

export async function toggleBlockDelegationAction(schoolCode: string, membershipId: string, grant: boolean) {
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const pdb = platformDb();
  const target = await pdb.membership.findFirst({
    where: { id: membershipId, schoolId: school.id, role: "TEACHER" },
    select: { id: true, delegatedModules: true },
  });
  if (!target) return;
  const set = new Set(target.delegatedModules);
  if (grant) set.add("blocks");
  else set.delete("blocks");
  await pdb.membership.update({
    where: { id: target.id },
    data: { delegatedModules: Array.from(set) },
  });
  revalidatePath(`/${schoolCode}/manage/blocks`);
}
