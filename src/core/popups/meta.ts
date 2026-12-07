/**
 * Client-safe metadata & helpers for Welcome / Announcement Popups.
 */
import { bangkokTodayIso } from "@/core/site/layout";

export type PopupMediaKind = "IMAGE" | "VIDEO" | "YOUTUBE";
export type PopupAspectRatio = "4:5" | "1:1" | "16:9" | "9:16" | "auto";
export type PopupFrequency = "daily" | "session" | "always";

export const POPUP_MEDIA_KINDS: Record<PopupMediaKind, { label: string; hint: string }> = {
  IMAGE: { label: "ภาพโปสเตอร์ / แบนเนอร์", hint: "อัปโหลดภาพประชาสัมพันธ์ (รองรับ WebP/JPG/PNG)" },
  VIDEO: { label: "วิดีโอสั้น (MP4/WebM)", hint: "เล่นอัตโนมัติแบบปิดเสียง ลื่นบนมือถือ (จำกัดไม่เกิน 60 วินาที)" },
  YOUTUBE: { label: "วิดีโอ YouTube / Shorts", hint: "แปะลิงก์ YouTube หรือ YouTube Shorts ไม่เปลืองพื้นที่เซิร์ฟเวอร์" },
};

export const POPUP_ASPECT_RATIOS: Record<PopupAspectRatio, { label: string; hint: string; css: string; maxWidth: string }> = {
  "4:5": { label: "4:5 แนวตั้งโปสเตอร์ (แนะนำ)", hint: "สวยพอดีจอมือถือและคอมพิวเตอร์", css: "aspect-[4/5]", maxWidth: "max-w-[440px]" },
  "1:1": { label: "1:1 สี่เหลี่ยมจัตุรัส", hint: "เหมาะกับโปสเตอร์โซเชียล / ประกาศทั่วไป", css: "aspect-square", maxWidth: "max-w-[480px]" },
  "16:9": { label: "16:9 แนวนอน (YouTube)", hint: "เหมาะกับแบนเนอร์แนวนอนและวิดีโอ YouTube", css: "aspect-video", maxWidth: "max-w-[720px]" },
  "9:16": { label: "9:16 แนวตั้งเต็ม (Shorts)", hint: "เหมาะกับ YouTube Shorts / วิดีโอสั้นแนวตั้ง", css: "aspect-[9/16]", maxWidth: "max-w-[360px]" },
  auto: { label: "อัตโนมัติตามสัดส่วนภาพ", hint: "แสดงตามสัดส่วนจริงของภาพที่อัปโหลด", css: "", maxWidth: "max-w-[600px]" },
};

export const POPUP_FREQUENCIES: Record<PopupFrequency, { label: string; hint: string }> = {
  daily: { label: "วันละ 1 ครั้ง (แนะนำ)", hint: "ไม่รบกวนผู้ใช้ที่เปิดเข้ามาดูเว็บซ้ำในวันเดียวกัน" },
  session: { label: "ครั้งเดียวต่อรอบเปิดเบราว์เซอร์", hint: "แสดงใหม่เมื่อผู้ใช้ปิดแล้วเปิดเบราว์เซอร์ใหม่" },
  always: { label: "แสดงทุกครั้งที่เปิดหน้าแรก", hint: "เหมาะสำหรับประกาศด่วนมากชั่วคราว" },
};

/** Extract YouTube video ID from watch, youtu.be, shorts, or embed URLs. */
export function parseYoutubeUrl(raw: string | null | undefined): { id: string; isShort: boolean } | null {
  if (!raw) return null;
  const s = raw.trim();
  const patterns: { re: RegExp; isShort: boolean }[] = [
    { re: /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/, isShort: true },
    { re: /youtu\.be\/([a-zA-Z0-9_-]{11})/, isShort: false },
    { re: /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/, isShort: false },
    { re: /youtube\.com\/watch\?[^#]*v=([a-zA-Z0-9_-]{11})/, isShort: false },
  ];
  for (const { re, isShort } of patterns) {
    const m = s.match(re);
    if (m?.[1]) return { id: m[1], isShort };
  }
  return null;
}

export function isPopupScheduledNow(
  startsAt?: string | null,
  endsAt?: string | null,
  todayIso = bangkokTodayIso(),
): boolean {
  if (startsAt && todayIso < startsAt) return false;
  if (endsAt && todayIso > endsAt) return false;
  return true;
}

export type PublicPopupItem = {
  id: string;
  title: string;
  mediaKind: PopupMediaKind;
  imageUrl: string | null;
  videoUrl: string | null;
  youtubeUrl: string | null;
  aspectRatio: PopupAspectRatio;
  linkUrl: string | null;
  linkLabel: string | null;
  frequency: PopupFrequency;
  startsAt: string | null;
  endsAt: string | null;
  fromDistrict: boolean;
};
