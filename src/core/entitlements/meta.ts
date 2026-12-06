/**
 * Plans & Entitlements metadata (client-safe).
 * See docs/ARCHITECTURE-EXPANSION.md §3 & docs/PLAN.md §9.
 */
import type { ModuleKey } from "@/core/site/modules";

export const GRACE_DAYS = 15;

export const SUBSCRIPTION_STATUS_LABEL = {
  ACTIVE: "ใช้งานอยู่",
  GRACE: "ช่วงผ่อนผัน (15 วัน)",
  EXPIRED: "หมดอายุ",
  CANCELED: "ยกเลิก",
} as const;
export type SubscriptionStatusKey = keyof typeof SUBSCRIPTION_STATUS_LABEL;

export const ENTITLEMENT_KIND_LABEL = {
  MODULE: "ปลดล็อกระบบย่อย (Module)",
  MEDIA_ITEM: "ปลดล็อกสื่อพรีเมียม (รายชิ้น)",
  MEDIA_COLLECTION: "ปลดล็อกชุดสื่อพรีเมียม (Collection)",
} as const;
export type EntitlementKindKey = keyof typeof ENTITLEMENT_KIND_LABEL;

export const DEFAULT_PLANS: readonly {
  code: string;
  name: string;
  description: string;
  rank: number;
  storageQuotaMb: number;
  includedModules: readonly ModuleKey[];
}[] = [
  {
    code: "free",
    name: "ฟรี (เริ่มต้น)",
    description: "เว็บไซต์โรงเรียนพื้นฐาน ข่าว แกลเลอรี หน้าเนื้อหา และคลังสื่อฟรี",
    rank: 0,
    storageQuotaMb: 1024,
    includedModules: ["news", "gallery", "pages", "about", "contact", "pwa"],
  },
  {
    code: "standard",
    name: "มาตรฐาน (Standard)",
    description: "เพิ่มระบบนักเรียน DMC บุคลากร และคลังสื่อระดับมาตรฐาน",
    rank: 10,
    storageQuotaMb: 5120,
    includedModules: ["news", "gallery", "pages", "about", "contact", "pwa", "students", "staff"],
  },
  {
    code: "pro",
    name: "โปร (Pro)",
    description: "ครบทุกระบบ รวมคลังสื่อส่วนกลางระดับ Pro และพื้นที่เก็บไฟล์เพิ่ม",
    rank: 20,
    storageQuotaMb: 20480,
    includedModules: ["news", "gallery", "pages", "about", "contact", "pwa", "students", "staff"],
  },
];
