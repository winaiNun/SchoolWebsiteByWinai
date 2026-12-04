/** Client-safe constants for content pages (PLAN §21). */

export const PAGE_LAYOUTS = {
  standard: { label: "มาตรฐาน", hint: "ความกว้างอ่านสบาย เหมาะกับข้อความยาว" },
  wide: { label: "กว้าง", hint: "เหมาะกับตาราง PDF และภาพหลายภาพ" },
  full: { label: "เต็มความกว้าง", hint: "ใช้ทั้งความกว้างของเว็บ เหมาะกับสไลด์ Canva และ HTML" },
  sidebar: { label: "มีเมนูข้าง", hint: "เมนูด้านซ้ายแสดงหน้าอื่นในหมวดเดียวกัน (จากเมนูหลักที่มีลิงก์มาหน้านี้) และสารบัญ" },
} as const;
export type PageLayout = keyof typeof PAGE_LAYOUTS;
export const isPageLayout = (v: string): v is PageLayout => v in PAGE_LAYOUTS;

export const PAGE_HEADERS = {
  plain: { label: "เรียบ", hint: "ชื่อหน้า คำอธิบาย แล้วตามด้วยภาพปก (ถ้ามี)" },
  banner: { label: "แบนเนอร์", hint: "ภาพปกเต็มแถบ มีชื่อหน้าซ้อนบนภาพ (ต้องมีภาพปก)" },
} as const;
export type PageHeaderStyle = keyof typeof PAGE_HEADERS;
export const isPageHeader = (v: string): v is PageHeaderStyle => v in PAGE_HEADERS;

/** Thai/English letters (incl. Thai marks), digits and "-" — 1–80 chars, no leading/trailing "-". */
export const SLUG_RE = /^[a-z0-9฀-๿](?:[a-z0-9฀-๿-]{0,78}[a-z0-9฀-๿])?$/;

export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^a-z0-9฀-๿]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}
