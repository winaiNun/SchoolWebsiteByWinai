"use server";

import { revalidatePath } from "next/cache";
import { refreshSite } from "@/core/tenant/cache";
import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { objectExists, schoolKeyPrefix } from "@/core/storage";
import { deleteSchoolFile } from "@/core/files";
import { parseBangkokLocal } from "@/core/thai-date";
import { normalizeFocus } from "@/core/site/layout";
import { VIDEO_KEY } from "@/core/media/video";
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
  SHARED_SLIDE_KEY,
  SHARED_SLIDE_MOBILE_KEY,
  SLIDE_INTERVALS,
  SLIDE_KEY,
  SLIDE_MOBILE_KEY,
  SLIDE_TEXT_MAX,
} from "@/core/slideshow/meta";

const isOwnSlideFile = (key: string | null | undefined) => Boolean(key && (SLIDE_KEY.test(key) || SLIDE_MOBILE_KEY.test(key) || VIDEO_KEY.test(key)));

export type SlideshowState = { ok?: string; error?: string };

/** Slideshows are managed by school admins only (they appear on the public site). */
async function admin(schoolCode: string) {
  const ctx = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  return { ...ctx, db: tenantDb(ctx.school.id), prefix: schoolKeyPrefix(ctx.school.id) };
}

async function refresh(schoolCode: string, slideshowId?: string) {
  await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage/slideshows`);
  if (slideshowId) revalidatePath(`/${schoolCode}/manage/slideshows/${slideshowId}`);
}

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max) || null;

export async function createSlideshow(_prev: SlideshowState, form: FormData): Promise<SlideshowState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school, db } = await admin(schoolCode);
  const name = text(form, "name", 80);
  if (!name) return { error: "กรุณาตั้งชื่อชุดสไลด์" };
  const show = await db.slideshow.create({ data: { schoolId: school.id, name } });
  await refresh(schoolCode);
  redirect(`/${schoolCode}/manage/slideshows/${show.id}`);
}

export async function saveSlideshow(_prev: SlideshowState, form: FormData): Promise<SlideshowState> {
  const schoolCode = String(form.get("schoolCode"));
  const id = String(form.get("slideshowId"));
  const { school, db } = await admin(schoolCode);
  const name = text(form, "name", 80);
  if (!name) return { error: "กรุณาตั้งชื่อชุดสไลด์" };
  const aspect = String(form.get("aspect"));
  const effect = String(form.get("effect"));
  const textPos = String(form.get("textPos"));
  const shade = String(form.get("shade"));
  const titleFont = String(form.get("titleFont") ?? "inherit");
  const interval = Number(form.get("intervalSec"));
  const shareWithChildren = school.siteType === "EDUCATION_AREA" && form.get("shareWithChildren") === "on";
  const updated = await db.slideshow.updateMany({
    where: { id },
    data: {
      name,
      aspect: isSlideAspect(aspect) ? aspect : "16/9",
      effect: isSlideEffect(effect) ? effect : "slide",
      textPos: isSlideTextPos(textPos) ? textPos : "bottom-left",
      shade: isSlideShade(shade) ? shade : "medium",
      titleFont: isSlideFont(titleFont) ? titleFont : "inherit",
      intervalSec: (SLIDE_INTERVALS as readonly number[]).includes(interval) ? interval : 6,
      showArrows: form.get("showArrows") === "on",
      showDots: form.get("showDots") === "on",
      shareWithChildren,
    },
  });
  if (updated.count === 0) return { error: "ไม่พบชุดสไลด์" };
  await refresh(schoolCode, id);
  return { ok: "บันทึกการตั้งค่าชุดสไลด์แล้ว" };
}

export async function deleteSlideshow(schoolCode: string, id: string) {
  const { school, db } = await admin(schoolCode);
  const slides = await db.slide.findMany({ where: { slideshowId: id }, select: { imageKey: true, mobileImageKey: true, videoKey: true } });
  await db.slideshow.deleteMany({ where: { id } });
  for (const s of slides) {
    if (isOwnSlideFile(s.imageKey)) await deleteSchoolFile(school.id, s.imageKey);
    if (isOwnSlideFile(s.mobileImageKey)) await deleteSchoolFile(school.id, s.mobileImageKey!);
    if (isOwnSlideFile(s.videoKey)) await deleteSchoolFile(school.id, s.videoKey!);
  }
  await refresh(schoolCode);
  redirect(`/${schoolCode}/manage/slideshows`);
}

/** Create (no slideId) or update one slide. Replaced pictures are deleted from storage. */
export async function saveSlide(_prev: SlideshowState, form: FormData): Promise<SlideshowState> {
  const schoolCode = String(form.get("schoolCode"));
  const slideshowId = String(form.get("slideshowId"));
  const slideId = String(form.get("slideId") ?? "") || null;
  const { school, db, prefix } = await admin(schoolCode);

  const show = await db.slideshow.findFirst({ where: { id: slideshowId }, select: { id: true, _count: { select: { slides: true } } } });
  if (!show) return { error: "ไม่พบชุดสไลด์" };
  const current = slideId ? await db.slide.findFirst({ where: { id: slideId, slideshowId } }) : null;
  if (slideId && !current) return { error: "ไม่พบสไลด์" };
  if (!current && show._count.slides >= MAX_SLIDES) return { error: `ชุดหนึ่งมีได้ไม่เกิน ${MAX_SLIDES} สไลด์` };

  const imageKey = String(form.get("imageKey") ?? "").trim();
  const mobileImageKey = String(form.get("mobileImageKey") ?? "").trim() || null;
  const isSharedMain = imageKey.startsWith("/landing/") || CENTRAL_SLIDE_KEY.test(imageKey) || SHARED_SLIDE_KEY.test(imageKey);
  const isSharedMobile = Boolean(mobileImageKey && (mobileImageKey.startsWith("/landing/") || CENTRAL_SLIDE_MOBILE_KEY.test(mobileImageKey) || SHARED_SLIDE_MOBILE_KEY.test(mobileImageKey)));
  if (!SLIDE_KEY.test(imageKey) && !isSharedMain) return { error: "กรุณาอัปโหลดภาพสไลด์" };
  if (mobileImageKey && !SLIDE_MOBILE_KEY.test(mobileImageKey) && !isSharedMobile) return { error: "ภาพสำหรับมือถือไม่ถูกต้อง" };
  const videoKey = String(form.get("videoKey") ?? "").trim() || null;
  if (videoKey && !VIDEO_KEY.test(videoKey)) return { error: "วิดีโอไม่ถูกต้อง" };
  const owned = [current?.imageKey, current?.mobileImageKey, current?.videoKey];
  for (const key of [isSharedMain ? null : imageKey, isSharedMobile ? null : mobileImageKey, videoKey]) {
    if (key && !owned.includes(key) && !(await objectExists(prefix + key))) {
      return { error: "ไม่พบไฟล์ภาพที่อัปโหลด กรุณาอัปโหลดใหม่" };
    }
  }

  const linkRaw = String(form.get("linkUrl") ?? "").trim();
  const linkUrl = normalizeSlideLink(linkRaw);
  if (linkRaw && !linkUrl) return { error: "ลิงก์ต้องขึ้นต้นด้วย https:// หรือ / (หน้าในเว็บนี้)" };
  const startsAt = parseBangkokLocal(String(form.get("startsAt") ?? ""));
  const endsAt = parseBangkokLocal(String(form.get("endsAt") ?? ""));
  if (startsAt && endsAt && endsAt <= startsAt) return { error: "วันสิ้นสุดต้องหลังวันเริ่ม" };
  const focus = normalizeFocus({ x: form.get("focusX"), y: form.get("focusY") });
  const textPosRaw = String(form.get("textPos") ?? "").trim();

  const data = {
    imageKey,
    mobileImageKey,
    focusX: focus.x,
    focusY: focus.y,
    title: text(form, "title", SLIDE_TEXT_MAX.title),
    caption: text(form, "caption", SLIDE_TEXT_MAX.caption),
    linkUrl,
    linkNewTab: form.get("linkNewTab") !== "off",
    buttonText: linkUrl ? text(form, "buttonText", SLIDE_TEXT_MAX.buttonText) : null,
    textPos: isSlideTextPos(textPosRaw) ? textPosRaw : null,
    videoKey,
    videoOnPhone: Boolean(videoKey) && form.get("videoOnPhone") === "on",
    startsAt,
    endsAt,
    enabled: form.get("enabled") === "on",
  };

  if (current) {
    await db.slide.update({ where: { id: current.id }, data });
    for (const old of [current.imageKey, current.mobileImageKey, current.videoKey]) {
      if (old && old !== imageKey && old !== mobileImageKey && old !== videoKey && isOwnSlideFile(old)) {
        await deleteSchoolFile(school.id, old);
      }
    }
  } else {
    const last = await db.slide.findFirst({ where: { slideshowId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
    await db.slide.create({ data: { ...data, schoolId: school.id, slideshowId, sortOrder: (last?.sortOrder ?? -1) + 1 } });
  }
  await refresh(schoolCode, slideshowId);
  return { ok: current ? "บันทึกสไลด์แล้ว" : "เพิ่มสไลด์แล้ว" };
}

export async function deleteSlide(schoolCode: string, slideId: string) {
  const { school, db } = await admin(schoolCode);
  const slide = await db.slide.findFirst({ where: { id: slideId } });
  if (!slide) return;
  await db.slide.delete({ where: { id: slide.id } });
  if (isOwnSlideFile(slide.imageKey)) await deleteSchoolFile(school.id, slide.imageKey);
  if (isOwnSlideFile(slide.mobileImageKey)) await deleteSchoolFile(school.id, slide.mobileImageKey!);
  if (isOwnSlideFile(slide.videoKey)) await deleteSchoolFile(school.id, slide.videoKey!);
  await refresh(schoolCode, slide.slideshowId);
}

export async function toggleSlide(schoolCode: string, slideId: string, enabled: boolean) {
  const { db } = await admin(schoolCode);
  const slide = await db.slide.findFirst({ where: { id: slideId }, select: { slideshowId: true } });
  if (!slide) return;
  await db.slide.update({ where: { id: slideId }, data: { enabled } });
  await refresh(schoolCode, slide.slideshowId);
}

/** Save a new order (all slide ids of one slideshow, first to last). */
export async function reorderSlides(schoolCode: string, slideshowId: string, ids: string[]) {
  const { db } = await admin(schoolCode);
  const own = await db.slide.findMany({ where: { slideshowId }, select: { id: true } });
  const known = new Set(own.map((s) => s.id));
  if (ids.length !== known.size || !ids.every((id) => known.has(id))) return;
  for (const [i, id] of ids.entries()) await db.slide.update({ where: { id }, data: { sortOrder: i } });
  await refresh(schoolCode, slideshowId);
}

/** Adopt (clone) a published central slideshow into this school/district. */
export async function adoptCentralSlideshowAction(schoolCode: string, centralSlideshowId: string): Promise<{ ok?: string; error?: string }> {
  const { school, db } = await admin(schoolCode);
  const src = await platformDb().centralSlideshow.findFirst({
    where: { id: centralSlideshowId, published: true },
    include: { slides: { where: { enabled: true }, orderBy: { sortOrder: "asc" } } },
  });
  if (!src) return { error: "ไม่พบชุดสไลด์กลางที่เลือก" };

  await db.slideshow.create({
    data: {
      schoolId: school.id,
      name: src.name,
      aspect: src.aspect,
      intervalSec: src.intervalSec,
      effect: src.effect,
      textPos: src.textPos,
      shade: src.shade,
      titleFont: src.titleFont,
      showArrows: src.showArrows,
      showDots: src.showDots,
      sourceCentralId: src.id,
      sourceLabel: "คลังกลางแพลตฟอร์ม",
      slides: {
        create: src.slides.map((sl, i) => ({
          schoolId: school.id,
          imageKey: sl.imageKey,
          mobileImageKey: sl.mobileImageKey,
          focusX: sl.focusX,
          focusY: sl.focusY,
          title: sl.title,
          caption: sl.caption,
          linkUrl: sl.linkUrl,
          linkNewTab: sl.linkNewTab,
          buttonText: sl.buttonText,
          textPos: sl.textPos,
          enabled: true,
          sortOrder: i,
        })),
      },
    },
  });
  await refresh(schoolCode);
  return { ok: `ดึงชุดสไลด์ “${src.name}” มาไว้ในเว็บไซต์เรียบร้อยแล้ว` };
}

/** Adopt (clone) a shared slideshow from this school's parent Education Area (district). */
export async function adoptDistrictSlideshowAction(schoolCode: string, districtSlideshowId: string): Promise<{ ok?: string; error?: string }> {
  const { school, db } = await admin(schoolCode);
  if (!school.parentSiteId) return { error: "โรงเรียนนี้ไม่ได้ผูกสังกัดเขตพื้นที่การศึกษา" };
  const parent = await platformDb().school.findUnique({
    where: { id: school.parentSiteId },
    select: { id: true, code: true, name: true },
  });
  if (!parent) return { error: "ไม่พบข้อมูลเขตพื้นที่ต้นสังกัด" };

  const src = await tenantDb(parent.id).slideshow.findFirst({
    where: { id: districtSlideshowId, shareWithChildren: true },
    include: { slides: { where: { enabled: true }, orderBy: { sortOrder: "asc" } } },
  });
  if (!src) return { error: "ไม่พบชุดสไลด์ที่แชร์จากเขตพื้นที่" };

  const mapKey = (k: string | null) => {
    if (!k) return null;
    if (SLIDE_KEY.test(k) || SLIDE_MOBILE_KEY.test(k)) return `school:${parent.code}:${k}`;
    return k;
  };

  await db.slideshow.create({
    data: {
      schoolId: school.id,
      name: src.name,
      aspect: src.aspect,
      intervalSec: src.intervalSec,
      effect: src.effect,
      textPos: src.textPos,
      shade: src.shade,
      titleFont: src.titleFont,
      showArrows: src.showArrows,
      showDots: src.showDots,
      sourceSlideshowId: src.id,
      sourceLabel: parent.name,
      slides: {
        create: src.slides.map((sl, i) => ({
          schoolId: school.id,
          imageKey: mapKey(sl.imageKey)!,
          mobileImageKey: mapKey(sl.mobileImageKey),
          focusX: sl.focusX,
          focusY: sl.focusY,
          title: sl.title,
          caption: sl.caption,
          linkUrl: sl.linkUrl,
          linkNewTab: sl.linkNewTab,
          buttonText: sl.buttonText,
          textPos: sl.textPos,
          enabled: true,
          sortOrder: i,
        })),
      },
    },
  });
  await refresh(schoolCode);
  return { ok: `ดึงชุดสไลด์ “${src.name}” จาก ${parent.name} เรียบร้อยแล้ว` };
}
