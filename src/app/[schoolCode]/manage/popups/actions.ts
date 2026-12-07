"use server";

import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { MEDIA_KEY, objectExists, schoolKeyPrefix } from "@/core/storage";
import { VIDEO_KEY } from "@/core/media/video";
import { deleteSchoolFile } from "@/core/files";
import {
  parseYoutubeUrl,
  POPUP_ASPECT_RATIOS,
  POPUP_FREQUENCIES,
  POPUP_MEDIA_KINDS,
} from "@/core/popups/meta";

export type PopupActionState = { ok?: string; error?: string };

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function safeLinkUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (s.startsWith("/") || /^https?:\/\//i.test(s)) return s.slice(0, 500);
  return null;
}

export async function savePopup(_prev: PopupActionState, form: FormData): Promise<PopupActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const tdb = tenantDb(school.id);

  const id = String(form.get("id") ?? "").trim() || null;
  const title = String(form.get("title") ?? "").trim().slice(0, 160);
  if (!title) return { error: "กรุณาระบุชื่อป๊อปอัป" };

  const mediaKind = String(form.get("mediaKind") ?? "IMAGE");
  if (!(mediaKind in POPUP_MEDIA_KINDS)) return { error: "ชนิดสื่อไม่ถูกต้อง" };

  const aspectRatio = String(form.get("aspectRatio") ?? "4:5");
  if (!(aspectRatio in POPUP_ASPECT_RATIOS)) return { error: "สัดส่วนไม่ถูกต้อง" };

  const frequency = String(form.get("frequency") ?? "daily");
  if (!(frequency in POPUP_FREQUENCIES)) return { error: "ความถี่การแสดงไม่ถูกต้อง" };

  const imageKey = String(form.get("imageKey") ?? "").trim() || null;
  const videoKey = String(form.get("videoKey") ?? "").trim() || null;
  const youtubeUrl = String(form.get("youtubeUrl") ?? "").trim().slice(0, 500) || null;

  const existing = id ? await tdb.schoolPopup.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: "ไม่พบป๊อปอัปที่ต้องการแก้ไข" };

  if (mediaKind === "IMAGE") {
    if (!imageKey) return { error: "กรุณาอัปโหลดภาพสำหรับป๊อปอัป" };
  } else if (mediaKind === "VIDEO") {
    if (!videoKey) return { error: "กรุณาอัปโหลดไฟล์วิดีโอสั้น (MP4/WebM)" };
  } else if (mediaKind === "YOUTUBE") {
    if (!youtubeUrl || !parseYoutubeUrl(youtubeUrl)) return { error: "ลิงก์ YouTube หรือ YouTube Shorts ไม่ถูกต้อง" };
  }

  if (imageKey && imageKey !== existing?.imageKey) {
    if (!MEDIA_KEY.test(imageKey)) return { error: "ไฟล์ภาพไม่ถูกต้อง" };
    if (!(await objectExists(schoolKeyPrefix(school.id) + imageKey))) return { error: "ไม่พบไฟล์ภาพ กรุณาอัปโหลดใหม่" };
  }
  if (videoKey && videoKey !== existing?.videoKey) {
    if (!VIDEO_KEY.test(videoKey)) return { error: "ไฟล์วิดีโอไม่ถูกต้อง" };
    if (!(await objectExists(schoolKeyPrefix(school.id) + videoKey))) return { error: "ไม่พบไฟล์วิดีโอ กรุณาอัปโหลดใหม่" };
  }

  const rawLink = String(form.get("linkUrl") ?? "").trim();
  const linkUrl = safeLinkUrl(rawLink);
  if (rawLink && !linkUrl) return { error: "ลิงก์ปลายทางต้องขึ้นต้นด้วย https:// หรือ /" };

  const linkLabel = String(form.get("linkLabel") ?? "").trim().slice(0, 80) || null;
  const startsRaw = String(form.get("startsAt") ?? "").trim();
  const endsRaw = String(form.get("endsAt") ?? "").trim();
  const startsAt = startsRaw && ISO_DATE_RE.test(startsRaw) ? startsRaw : null;
  const endsAt = endsRaw && ISO_DATE_RE.test(endsRaw) ? endsRaw : null;
  if (startsAt && endsAt && endsAt < startsAt) return { error: "วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม" };

  const active = form.get("active") === "on" || form.get("active") === "true";
  const shareWithChildren =
    school.siteType === "EDUCATION_AREA" &&
    (form.get("shareWithChildren") === "on" || form.get("shareWithChildren") === "true");

  const data = {
    title,
    mediaKind,
    imageKey: mediaKind === "IMAGE" || mediaKind === "VIDEO" || mediaKind === "YOUTUBE" ? imageKey : null,
    videoKey: mediaKind === "VIDEO" ? videoKey : null,
    youtubeUrl: mediaKind === "YOUTUBE" ? youtubeUrl : null,
    aspectRatio,
    linkUrl,
    linkLabel,
    frequency,
    startsAt,
    endsAt,
    active,
    shareWithChildren,
  };

  if (existing) {
    await tdb.schoolPopup.update({ where: { id: existing.id }, data });
    if (existing.imageKey && existing.imageKey !== data.imageKey) await deleteSchoolFile(school.id, existing.imageKey);
    if (existing.videoKey && existing.videoKey !== data.videoKey) await deleteSchoolFile(school.id, existing.videoKey);
  } else {
    const count = await tdb.schoolPopup.count();
    await tdb.schoolPopup.create({ data: { ...data, schoolId: school.id, sortOrder: count } });
  }

  await refreshSite(schoolCode);
  return { ok: existing ? "บันทึกการแก้ไขป๊อปอัปแล้ว" : "สร้างป๊อปอัปใหม่เรียบร้อยแล้ว" };
}

export async function togglePopupActive(schoolCode: string, id: string, active: boolean): Promise<PopupActionState> {
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const tdb = tenantDb(school.id);
  const existing = await tdb.schoolPopup.findUnique({ where: { id } });
  if (!existing) return { error: "ไม่พบป๊อปอัป" };
  await tdb.schoolPopup.update({ where: { id }, data: { active } });
  await refreshSite(schoolCode);
  return { ok: active ? "เปิดแสดงป๊อปอัปแล้ว" : "ปิดป๊อปอัปชั่วคราวแล้ว" };
}

export async function deletePopup(schoolCode: string, id: string): Promise<PopupActionState> {
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const tdb = tenantDb(school.id);
  const existing = await tdb.schoolPopup.findUnique({ where: { id } });
  if (!existing) return { error: "ไม่พบป๊อปอัป" };
  await tdb.schoolPopup.delete({ where: { id } });
  if (existing.imageKey) await deleteSchoolFile(school.id, existing.imageKey);
  if (existing.videoKey) await deleteSchoolFile(school.id, existing.videoKey);
  await refreshSite(schoolCode);
  return { ok: "ลบป๊อปอัปแล้ว" };
}
