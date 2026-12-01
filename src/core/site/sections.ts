import type { ModuleKey } from "./modules";

export const SECTIONS = {
  hero: { label: "แบนเนอร์ชื่อโรงเรียน", module: null },
  news: { label: "ข่าวล่าสุด", module: "news" },
  gallery: { label: "อัลบั้มภาพล่าสุด", module: "gallery" },
  about: { label: "เกี่ยวกับโรงเรียน", module: "about" },
  contact: { label: "ติดต่อเรา", module: "contact" },
} as const satisfies Record<string, { label: string; module: ModuleKey | null }>;

export type SectionType = keyof typeof SECTIONS;
export type HomeSection = { type: SectionType; enabled: boolean };

export const DEFAULT_SECTIONS: HomeSection[] = [
  { type: "hero", enabled: true },
  { type: "news", enabled: true },
  { type: "gallery", enabled: true },
  { type: "about", enabled: true },
  { type: "contact", enabled: true },
];

/** Sanitize stored JSON: keep known types once, append any missing ones. */
export function normalizeSections(value: unknown): HomeSection[] {
  const out: HomeSection[] = [];
  if (Array.isArray(value)) {
    for (const v of value) {
      const type = (v as HomeSection)?.type;
      if (type in SECTIONS && !out.some((s) => s.type === type)) out.push({ type, enabled: Boolean((v as HomeSection).enabled) });
    }
  }
  for (const d of DEFAULT_SECTIONS) if (!out.some((s) => s.type === d.type)) out.push(d);
  return out;
}
