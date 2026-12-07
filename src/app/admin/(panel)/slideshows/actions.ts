"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { objectExists, PLATFORM_KEY_PREFIX } from "@/core/storage";
import {
  CENTRAL_SLIDE_KEY,
  CENTRAL_SLIDE_MOBILE_KEY,
  isSlideAspect,
  isSlideEffect,
  isSlideFont,
  isSlideShade,
  isSlideTextPos,
  MAX_SLIDES,
  normalizeSlideLink,
  SLIDE_INTERVALS,
  SLIDE_TEXT_MAX,
} from "@/core/slideshow/meta";

export type CentralSlideshowState = { ok?: string; error?: string };

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max) || null;

export async function saveCentralSlideshowAction(_prev: CentralSlideshowState, form: FormData): Promise<CentralSlideshowState> {
  await requireSuperAdmin();
  const db = platformDb();

  const id = String(form.get("id") ?? "").trim() || null;
  const name = text(form, "name", 100);
  if (!name) return { error: "กรุณาตั้งชื่อชุดสไลด์กลาง" };

  const category = text(form, "category", 60) ?? "ทั่วไป";
  const description = text(form, "description", 240);
  const aspect = String(form.get("aspect") ?? "16/9");
  const effect = String(form.get("effect") ?? "kenburns");
  const textPos = String(form.get("textPos") ?? "bottom-left");
  const shade = String(form.get("shade") ?? "medium");
  const titleFont = String(form.get("titleFont") ?? "inherit");
  const interval = Number(form.get("intervalSec") ?? 6);
  const published = form.get("published") !== "off";

  const data = {
    name,
    category,
    description,
    aspect: isSlideAspect(aspect) ? aspect : "16/9",
    effect: isSlideEffect(effect) ? effect : "kenburns",
    textPos: isSlideTextPos(textPos) ? textPos : "bottom-left",
    shade: isSlideShade(shade) ? shade : "medium",
    titleFont: isSlideFont(titleFont) ? titleFont : "inherit",
    intervalSec: (SLIDE_INTERVALS as readonly number[]).includes(interval) ? interval : 6,
    showArrows: form.get("showArrows") !== "off",
    showDots: form.get("showDots") !== "off",
    published,
  };

  if (id) {
    await db.centralSlideshow.update({ where: { id }, data });
  } else {
    await db.centralSlideshow.create({ data });
  }
  revalidatePath("/admin/slideshows");
  return { ok: id ? "บันทึกชุดสไลด์กลางแล้ว" : "สร้างชุดสไลด์กลางแล้ว" };
}

export async function toggleCentralSlideshowAction(id: string, published: boolean) {
  await requireSuperAdmin();
  await platformDb().centralSlideshow.update({ where: { id }, data: { published } });
  revalidatePath("/admin/slideshows");
}

export async function deleteCentralSlideshowAction(id: string) {
  await requireSuperAdmin();
  await platformDb().centralSlideshow.delete({ where: { id } });
  revalidatePath("/admin/slideshows");
}

export async function saveCentralSlideAction(_prev: CentralSlideshowState, form: FormData): Promise<CentralSlideshowState> {
  await requireSuperAdmin();
  const db = platformDb();

  const slideshowId = String(form.get("slideshowId") ?? "").trim();
  const slideId = String(form.get("slideId") ?? "").trim() || null;
  const show = await db.centralSlideshow.findUnique({ where: { id: slideshowId }, include: { _count: { select: { slides: true } } } });
  if (!show) return { error: "ไม่พบชุดสไลด์กลาง" };
  if (!slideId && show._count.slides >= MAX_SLIDES) return { error: `ชุดหนึ่งมีได้ไม่เกิน ${MAX_SLIDES} สไลด์` };

  const imageKey = String(form.get("imageKey") ?? "").trim();
  const mobileImageKey = String(form.get("mobileImageKey") ?? "").trim() || null;
  if (!imageKey) return { error: "กรุณาอัปโหลดภาพสไลด์" };
  if (!imageKey.startsWith("/landing/")) {
    if (!CENTRAL_SLIDE_KEY.test(imageKey)) return { error: "ไฟล์ภาพสไลด์ไม่ถูกต้อง" };
    if (!(await objectExists(PLATFORM_KEY_PREFIX + imageKey))) return { error: "ไม่พบไฟล์ภาพสไลด์ กรุณาอัปโหลดใหม่" };
  }
  if (mobileImageKey && !mobileImageKey.startsWith("/landing/")) {
    if (!CENTRAL_SLIDE_MOBILE_KEY.test(mobileImageKey)) return { error: "ไฟล์ภาพมือถือไม่ถูกต้อง" };
    if (!(await objectExists(PLATFORM_KEY_PREFIX + mobileImageKey))) return { error: "ไม่พบไฟล์ภาพมือถือ กรุณาอัปโหลดใหม่" };
  }

  const linkRaw = String(form.get("linkUrl") ?? "").trim();
  const linkUrl = normalizeSlideLink(linkRaw);
  if (linkRaw && !linkUrl) return { error: "ลิงก์ต้องขึ้นต้นด้วย / หรือ https://" };

  const data = {
    imageKey,
    mobileImageKey,
    title: text(form, "title", SLIDE_TEXT_MAX.title),
    caption: text(form, "caption", SLIDE_TEXT_MAX.caption),
    linkUrl,
    linkNewTab: form.get("linkNewTab") !== "off",
    buttonText: text(form, "buttonText", SLIDE_TEXT_MAX.buttonText),
    enabled: form.get("enabled") !== "off",
  };

  if (slideId) {
    await db.centralSlide.update({ where: { id: slideId }, data });
  } else {
    await db.centralSlide.create({ data: { ...data, slideshowId, sortOrder: show._count.slides } });
  }
  revalidatePath("/admin/slideshows");
  return { ok: slideId ? "บันทึกสไลด์แล้ว" : "เพิ่มสไลด์ใหม่แล้ว" };
}

export async function deleteCentralSlideAction(slideId: string) {
  await requireSuperAdmin();
  await platformDb().centralSlide.delete({ where: { id: slideId } });
  revalidatePath("/admin/slideshows");
}
