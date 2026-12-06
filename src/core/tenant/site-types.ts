/**
 * Multi-Site Tenant Types (ARCHITECTURE-EXPANSION §1) — client-safe.
 * One database supports Schools, Education Areas (สพท.), Organizations, and Personal sites.
 */
import type { ModuleKey } from "@/core/site/modules";

export const SITE_TYPES = {
  SCHOOL: {
    label: "โรงเรียน / สถานศึกษา",
    description: "เว็บไซต์โรงเรียนพร้อมข่าว แกลเลอรี คลังสื่อ บุคลากร และระบบนักเรียน",
    defaultModules: ["news", "gallery", "pages", "mediaLibrary", "about", "contact", "pwa"] as readonly ModuleKey[],
  },
  EDUCATION_AREA: {
    label: "สำนักงานเขตพื้นที่การศึกษา (สพท.)",
    description: "เว็บไซต์หน่วยงานระดับเขตพื้นที่ ข่าวสาร โครงสร้างหน่วยงาน และคลังสื่อ",
    defaultModules: ["news", "gallery", "pages", "mediaLibrary", "about", "contact", "staff", "pwa"] as readonly ModuleKey[],
  },
  ORGANIZATION: {
    label: "องค์กร / หน่วยงานทั่วไป",
    description: "เว็บไซต์องค์กร มูลนิธิ หรือชมรม พร้อมข่าว หน้าเนื้อหา และคลังสื่อ",
    defaultModules: ["news", "gallery", "pages", "mediaLibrary", "about", "contact", "pwa"] as readonly ModuleKey[],
  },
  PERSONAL: {
    label: "เว็บไซต์ส่วนตัว / พอร์ตโฟลิโอ",
    description: "เว็บไซต์ส่วนตัว บทความ แกลเลอรี และคลังผลงาน",
    defaultModules: ["news", "gallery", "pages", "mediaLibrary", "about", "contact"] as readonly ModuleKey[],
  },
} as const;

export type SiteTypeKey = keyof typeof SITE_TYPES;
export const SITE_TYPE_KEYS = Object.keys(SITE_TYPES) as SiteTypeKey[];
export const isSiteType = (v: string): v is SiteTypeKey => v in SITE_TYPES;

/** Human-friendly URL slug for non-school (or school alias) sites: lowercase letters, digits, hyphens. */
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,59}$/;

/** Platform routes that a tenant slug must never collide with. */
const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "platform-media",
  "login",
  "logout",
  "register",
  "auth",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);

export function isValidTenantSlug(v: string): boolean {
  return SLUG_PATTERN.test(v) && !RESERVED_SLUGS.has(v) && !/^\d{10}$/.test(v);
}
