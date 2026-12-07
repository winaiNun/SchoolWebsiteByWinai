/**
 * Media / Resource Library metadata (client-safe).
 * Shared by /admin/media-library, /[schoolCode]/manage/media-library, and /[schoolCode]/resources.
 */
import type { IconName } from "@/components/icons/registry";

export const MEDIA_KINDS = {
  DOCUMENT: { label: "เอกสาร / PDF / ใบงาน", icon: "document" as IconName },
  VIDEO: { label: "วิดีโอการเรียนรู้", icon: "video" as IconName },
  INTERACTIVE: { label: "สื่ออินเทอร์แอกทีฟ / เกม", icon: "sparkles" as IconName },
  IMAGE: { label: "ภาพประกอบ / อินโฟกราฟิก", icon: "gallery" as IconName },
  AUDIO: { label: "สื่อเสียง / พอดแคสต์", icon: "music" as IconName },
  LINK: { label: "ลิงก์แหล่งเรียนรู้", icon: "external" as IconName },
} as const;
export type MediaKindKey = keyof typeof MEDIA_KINDS;
export const isMediaKind = (v: string): v is MediaKindKey => v in MEDIA_KINDS;

export const ACCESS_TIERS = {
  FREE: { label: "ฟรี (ทุกโรงเรียน)", tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
  PLAN: { label: "ตามแพ็กเกจ", tone: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300" },
  PAID: { label: "พรีเมียม (เปิดสิทธิ์เฉพาะ)", tone: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
} as const;
export type AccessTierKey = keyof typeof ACCESS_TIERS;
export const isAccessTier = (v: string): v is AccessTierKey => v in ACCESS_TIERS;

export const SUBJECT_GROUPS = [
  "ภาษาไทย",
  "คณิตศาสตร์",
  "วิทยาศาสตร์และเทคโนโลยี",
  "สังคมศึกษา ศาสนา และวัฒนธรรม",
  "สุขศึกษาและพลศึกษา",
  "ศิลปะ",
  "การงานอาชีพ",
  "ภาษาต่างประเทศ",
  "กิจกรรมพัฒนาผู้เรียน",
  "ทั่วไป / บริหารสถานศึกษา",
] as const;

export const GRADE_LEVELS = [
  "ปฐมวัย",
  "ป.1–ป.3",
  "ป.4–ป.6",
  "ม.1–ม.3",
  "ม.4–ม.6",
  "ทุกระดับชั้น",
] as const;

export function centralMediaUrl(key: string) {
  return `/platform-media/${key}`;
}

export const SHARED_MEDIA_COVER_KEY = /^school:[a-z0-9-]+:[\w./-]+\.(?:webp|png|jpe?g)$/i;

export function resolveSchoolMediaCoverUrl(coverKey: string | null | undefined, schoolCode?: string): string | null {
  const k = (coverKey ?? "").trim();
  if (!k) return null;
  if (k.startsWith("/") || /^https?:\/\//i.test(k)) return k;
  const m = k.match(/^school:([a-z0-9-]+):([\w./-]+)$/i);
  if (m) return `/${m[1]}/media/${m[2]}`;
  if (schoolCode) return `/${schoolCode}/media/${k}`;
  return null;
}
