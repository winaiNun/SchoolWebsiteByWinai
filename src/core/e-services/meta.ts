/**
 * E-Service App Launcher metadata & URL helpers — client-safe.
 */
import type { IconName } from "@/components/icons/registry";

export const ESERVICE_CATEGORIES = [
  "บริการสาธารณะ",
  "งานวิชาการและสื่อ",
  "งานบริหารและครู",
  "ระบบ สพฐ. / ภายนอก",
] as const;

export const ESERVICE_STYLES = {
  glass: { label: "แก้วใส (Liquid Glass)", hint: "โปร่งแสงมีมิติแสงสะท้อนขอบแก้ว (แนะนำ)" },
  vivid: { label: "สีสดไล่เฉด (App Store)", hint: "สีเข้มสดใสไล่เฉดเงาวาว" },
  soft: { label: "พาสเทลเรียบหรู (Soft)", hint: "สีอ่อนสบายตาแนวโมเดิร์นมินิมอล" },
  outline: { label: "เส้นขอบคริสตัล (Outline)", hint: "โปร่งใสเน้นเส้นขอบสีคมชัด" },
} as const;
export type EServiceStyle = keyof typeof ESERVICE_STYLES;
export const isEServiceStyle = (v: unknown): v is EServiceStyle => typeof v === "string" && v in ESERVICE_STYLES;

export const ESERVICE_HOME_MODES = {
  compact: { label: "พับเก็บ — คลิกเพื่อเปิด", hint: "หน้าแรกสะอาดไม่รก กดแล้วกางไอคอนทั้งหมด" },
  expanded: { label: "แสดงไอคอนทั้งหมดทันที", hint: "กางโชว์ตารางไอคอนครบทุกบริการบนหน้าแรก" },
} as const;
export type EServiceHomeMode = keyof typeof ESERVICE_HOME_MODES;
export const isEServiceHomeMode = (v: unknown): v is EServiceHomeMode => typeof v === "string" && v in ESERVICE_HOME_MODES;

export const ESERVICE_COLORS = [
  { hex: "#2563eb", name: "น้ำเงิน" },
  { hex: "#0284c7", name: "ฟ้า" },
  { hex: "#0d9488", name: "เขียวมินต์" },
  { hex: "#16a34a", name: "เขียว" },
  { hex: "#4f46e5", name: "คราม" },
  { hex: "#7c3aed", name: "ม่วง" },
  { hex: "#d97706", name: "ส้มอำพัน" },
  { hex: "#e11d48", name: "ชมพูแดง" },
] as const;

export const ESERVICE_ICON_CHOICES: readonly { name: IconName; label: string }[] = [
  { name: "globe", label: "เว็บไซต์" },
  { name: "document", label: "เอกสาร / คำสั่ง" },
  { name: "library", label: "คลังสื่อ" },
  { name: "ita", label: "สมศ. / ITA" },
  { name: "news", label: "ข่าวสาร" },
  { name: "gallery", label: "แกลเลอรี" },
  { name: "directory", label: "บุคลากร" },
  { name: "student", label: "นักเรียน" },
  { name: "calendar", label: "ปฏิทิน / ปีการศึกษา" },
  { name: "download", label: "ดาวน์โหลด / DMC" },
  { name: "folder", label: "โฟลเดอร์ / Drive" },
  { name: "approved", label: "อนุมัติงาน" },
  { name: "dashboard", label: "แดชบอร์ด" },
  { name: "settings", label: "ตั้งค่า / ระบบงาน" },
  { name: "phone", label: "ติดต่อ / แจ้งเหตุ" },
  { name: "mail", label: "จดหมาย / หนังสือราชการ" },
  { name: "film", label: "วิดีโอ / สื่อ" },
  { name: "tag", label: "ป้าย / บริการ" },
];

export const ESERVICE_ICON_KEY = /^eservices\/icons\/[0-9a-f-]{36}\.(?:png|webp)$/;
export const CENTRAL_ESERVICE_ICON_KEY = /^eservices\/central\/[0-9a-f-]{36}\.(?:png|webp)$/;
export const SHARED_ESERVICE_ICON_KEY = /^school:[a-z0-9-]+:eservices\/icons\/[0-9a-f-]{36}\.(?:png|webp)$/i;

export function resolveEServiceIconUrl(iconKey: string | null | undefined, iconIsPlatform: boolean, schoolCode?: string): string | null {
  const k = (iconKey ?? "").trim();
  if (!k) return null;
  if (iconIsPlatform || CENTRAL_ESERVICE_ICON_KEY.test(k)) return `/platform-media/${k}`;
  const m = k.match(/^school:([a-z0-9-]+):(eservices\/icons\/[0-9a-f-]{36}\.(?:png|webp))$/i);
  if (m) return `/${m[1]}/media/${m[2]}`;
  if (schoolCode) return `/${schoolCode}/media/${k}`;
  return null;
}

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Allow internal path ("/orders", "/manage/news") or external URL ("https://..."). */
export function normalizeEServiceUrl(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s || s.length > 600) return null;
  if (/^\/[^/\\]/.test(s) || s === "/") return s;
  if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) return s;
  return null;
}

export type PublicEServiceItem = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  iconType: "ICON" | "IMAGE";
  iconName: IconName;
  iconColor: string;
  iconUrl: string | null;
  url: string;
  accessMode: "PUBLIC" | "AUTH_REQUIRED";
  openNewTab: boolean;
  showOnHome: boolean;
  showInPopup: boolean;
};

/**
 * Resolve clickable href for an E-Service app icon.
 * - Internal paths ("/orders", "/manage/news") are prefixed with `/{schoolSeg}`.
 * - AUTH_REQUIRED services redirect through `/{schoolSeg}/login?next=...` when visitor is not signed in.
 */
export function resolveEServiceLink(
  item: Pick<PublicEServiceItem, "url" | "accessMode" | "openNewTab">,
  schoolSeg: string,
  isSignedIn: boolean,
): { href: string; external: boolean } {
  const isExternal = /^https?:\/\//i.test(item.url);
  const target = isExternal ? item.url : `/${schoolSeg}${item.url === "/" ? "" : item.url}`;

  if (item.accessMode === "AUTH_REQUIRED" && !isSignedIn) {
    return {
      href: `/${schoolSeg}/login?next=${encodeURIComponent(target)}`,
      external: false,
    };
  }
  return {
    href: target,
    external: isExternal || item.openNewTab,
  };
}
