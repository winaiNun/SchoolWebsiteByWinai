import type { ModuleKey } from "./modules";

/**
 * Page sections (PLAN §7.4, small version): every public page has an ordered list of
 * sections the school can reorder, hide, and add slideshows to. Client-safe.
 */
export const PAGES = {
  home: { label: "หน้าแรก", module: null },
  news: { label: "ข่าวสาร", module: "news" },
  gallery: { label: "แกลเลอรี", module: "gallery" },
  resources: { label: "คลังสื่อการเรียนรู้", module: "mediaLibrary" },
  about: { label: "เกี่ยวกับ", module: "about" },
  contact: { label: "ติดต่อ", module: "contact" },
} as const satisfies Record<string, { label: string; module: ModuleKey | null }>;

export type PageKey = keyof typeof PAGES;
export const PAGE_KEYS = Object.keys(PAGES) as PageKey[];

type SectionDef = {
  label: string;
  module: ModuleKey | null;
  /** pages the section may be placed on */
  pages: readonly PageKey[];
  /** at most once per page (its id is its type) */
  unique: boolean;
  /** always present and visible (the page's own content) */
  fixed?: boolean;
  /** may span the full screen width */
  fullBleed?: boolean;
  /** may have a background colour / pattern / picture */
  background?: boolean;
};

const OTHER_PAGES = ["news", "gallery", "resources", "about", "contact"] as const;

export const SECTIONS = {
  hero: { label: "แบนเนอร์ชื่อโรงเรียน", module: null, pages: PAGE_KEYS, unique: true, fullBleed: true },
  news: { label: "ข่าวล่าสุด", module: "news", pages: ["home"], unique: true, background: true },
  eServices: { label: "บริการ E-Service (ไอคอนแอป)", module: "eServices", pages: ["home"], unique: true, background: true },
  mediaLibrary: { label: "คลังสื่อการเรียนรู้ (แถบเลื่อน)", module: "mediaLibrary", pages: ["home"], unique: true, background: true },
  gallery: { label: "อัลบั้มภาพล่าสุด", module: "gallery", pages: ["home"], unique: true, background: true },
  about: { label: "เกี่ยวกับโรงเรียน", module: "about", pages: ["home"], unique: true, background: true },
  studentStats: { label: "สารสนเทศนักเรียน (จำนวนนักเรียน)", module: "students", pages: ["home", "about"], unique: true, background: true },
  staffStats: { label: "สารสนเทศบุคลากรปัจจุบัน", module: "staff", pages: ["home", "about"], unique: true, background: true },
  dailyAttendance: { label: "การมาเรียนวันนี้ (ตัวเลขรวมจากการเช็คชื่อรายวัน)", module: "dailyAttendance", pages: ["home"], unique: true, background: true },
  faq: { label: "ถาม-ตอบ (Q&A / FAQ)", module: null, pages: ["home", "contact"], unique: true, background: true },
  contact: { label: "ติดต่อเรา", module: "contact", pages: ["home"], unique: true, background: true },
  main: { label: "เนื้อหาของหน้านี้", module: null, pages: OTHER_PAGES, unique: true, fixed: true },
  slideshow: { label: "แบนเนอร์สไลด์", module: null, pages: PAGE_KEYS, unique: false, fullBleed: true },
  block: { label: "บล็อกตกแต่งหน้าเว็บ", module: null, pages: PAGE_KEYS, unique: false, fullBleed: true, background: true },
} as const satisfies Record<string, SectionDef>;

export type SectionType = keyof typeof SECTIONS;
/* ---------------- section backgrounds ---------------- */

/** How the band behind a section looks. Colours come from fixed palettes with dark-mode pairs (globals.css). */
export const BG_STYLES = {
  none: { label: "ไม่มี" },
  plain: { label: "พื้นทึบเรียบ" },
  soft: { label: "สีอ่อน" },
  gradient: { label: "ไล่สีอ่อน" },
  pattern: { label: "ลวดลาย" },
  solid: { label: "สีเข้ม" },
  image: { label: "ภาพพื้นหลัง" },
} as const;
export type BgStyle = keyof typeof BG_STYLES;

/** `hex` is only for the back-office swatches; the site uses the classes (brand = the school colour). */
export const BG_COLORS = {
  brand: { label: "สีประจำโรงเรียน", hex: "" },
  blue: { label: "น้ำเงิน", hex: "#2563eb" },
  sky: { label: "ฟ้า", hex: "#0284c7" },
  green: { label: "เขียว", hex: "#16a34a" },
  amber: { label: "เหลืองส้ม", hex: "#d97706" },
  rose: { label: "ชมพู", hex: "#e11d48" },
  violet: { label: "ม่วง", hex: "#7c3aed" },
  gray: { label: "เทา", hex: "#475569" },
} as const;
export type BgColor = keyof typeof BG_COLORS;

export const BG_PATTERNS = {
  dots: { label: "จุด" },
  grid: { label: "ตาราง" },
  diagonal: { label: "เส้นเฉียง" },
  scales: { label: "เกล็ด" },
  plus: { label: "กากบาท" },
} as const;
export type BgPattern = keyof typeof BG_PATTERNS;

/** Veil over a background picture so the text stays readable. */
export const BG_OVERLAYS = {
  light: { label: "ขาวจาง (ตัวอักษรเข้ม)" },
  dark: { label: "มืด (ตัวอักษรขาว)" },
  brand: { label: "สีประจำโรงเรียน (ตัวอักษรขาว)" },
} as const;
export type BgOverlay = keyof typeof BG_OVERLAYS;

export type SectionBg = { style: Exclude<BgStyle, "none">; color: BgColor; pattern?: BgPattern; imageKey?: string; overlay?: BgOverlay; width: "full" | "box" };

export const SECTION_BG_KEY = /^sections\/bg\/[\w-]+\.(webp|png|jpe?g)$/;

const inKeys = <T extends string>(o: Record<T, unknown>, v: unknown): v is T => typeof v === "string" && v in o;

/** Styles each place offers ("none" = default look). */
export const SECTION_BG_STYLES: BgStyle[] = ["none", "soft", "gradient", "pattern", "solid", "image"];
export const HEADER_BG_STYLES: BgStyle[] = ["none", "plain", "soft", "gradient", "pattern", "solid", "image"];
export const MEGA_BG_STYLES: BgStyle[] = ["none", "soft", "gradient", "pattern", "image"];

export function normalizeSectionBg(v: unknown, allowed: readonly BgStyle[] = SECTION_BG_STYLES): SectionBg | undefined {
  const r = (v ?? {}) as Record<string, unknown>;
  if (!inKeys(BG_STYLES, r.style) || r.style === "none" || !allowed.includes(r.style)) return undefined;
  const style = r.style;
  const out: SectionBg = { style, color: inKeys(BG_COLORS, r.color) ? r.color : "brand", width: r.width === "box" ? "box" : "full" };
  if (style === "pattern") out.pattern = inKeys(BG_PATTERNS, r.pattern) ? r.pattern : "dots";
  if (style === "image") {
    if (typeof r.imageKey !== "string" || !SECTION_BG_KEY.test(r.imageKey)) return undefined; // a picture background needs a picture
    out.imageKey = r.imageKey;
    out.overlay = inKeys(BG_OVERLAYS, r.overlay) ? r.overlay : "light";
  }
  return out;
}

/** CSS classes of a background (shared by sections, the header and the mega panel — globals.css). */
export function bgClasses(bg: SectionBg) {
  return [`sec-bg-${bg.style}`, `bgc-${bg.color}`, bg.pattern ? `pat-${bg.pattern}` : "", bg.overlay ? `veil-${bg.overlay}` : "", bgIsDark(bg) ? "on-dark" : ""].filter(Boolean).join(" ");
}

/** Text on the band is white (dark colour or dark/brand veil). */
export const bgIsDark = (bg: SectionBg) => bg.style === "solid" || (bg.style === "image" && bg.overlay !== "light");

/** Background pictures used anywhere (storage bookkeeping). */
export function sectionBgKeys(ps: PageSections): string[] {
  return [...new Set(PAGE_KEYS.flatMap((p) => ps[p].flatMap((s) => (s.bg?.imageKey ? [s.bg.imageKey] : []))))];
}

export type Section = { id: string; type: SectionType; enabled: boolean; fullBleed?: boolean; slideshowId?: string; blockId?: string; bg?: SectionBg };
export type PageSections = Record<PageKey, Section[]>;

export const MAX_SLIDESHOWS_PER_PAGE = 3;
export const MAX_BLOCKS_PER_PAGE = 10;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECTION_ID = /^[a-z0-9-]{1,40}$/;

const def = (type: SectionType): SectionDef => SECTIONS[type];

export const DEFAULT_PAGE_SECTIONS: PageSections = {
  home: [
    { id: "hero", type: "hero", enabled: true, fullBleed: true },
    { id: "eServices", type: "eServices", enabled: true },
    { id: "news", type: "news", enabled: true },
    { id: "gallery", type: "gallery", enabled: true },
    { id: "about", type: "about", enabled: true },
    { id: "studentStats", type: "studentStats", enabled: true },
    { id: "dailyAttendance", type: "dailyAttendance", enabled: true },
    { id: "staffStats", type: "staffStats", enabled: true },
    { id: "contact", type: "contact", enabled: true },
  ],
  news: [{ id: "main", type: "main", enabled: true }],
  gallery: [{ id: "main", type: "main", enabled: true }],
  resources: [{ id: "main", type: "main", enabled: true }],
  about: [{ id: "main", type: "main", enabled: true }],
  contact: [{ id: "main", type: "main", enabled: true }],
};

/** Sanitize one page: known types allowed on the page, unique ones once, fixed ones present, max slideshows. */
function normalizePage(page: PageKey, value: unknown): Section[] {
  const out: Section[] = [];
  let slideshows = 0;
  let blocks = 0;
  if (Array.isArray(value)) {
    for (const raw of value) {
      const v = (raw ?? {}) as Partial<Section>;
      const type = v.type as SectionType;
      if (!(type in SECTIONS) || !(def(type).pages as readonly string[]).includes(page)) continue;
      const d = def(type);
      if (d.unique && out.some((s) => s.type === type)) continue;
      const s: Section = { id: d.unique ? type : String(v.id ?? ""), type, enabled: d.fixed ? true : Boolean(v.enabled) };
      if (!d.unique && !SECTION_ID.test(s.id)) continue;
      if (!d.unique && out.some((x) => x.id === s.id)) continue;
      if (d.fullBleed) s.fullBleed = Boolean(v.fullBleed);
      if (d.background) {
        const bg = normalizeSectionBg(v.bg);
        if (bg) s.bg = bg;
      }
      if (type === "slideshow") {
        if (slideshows >= MAX_SLIDESHOWS_PER_PAGE) continue;
        s.slideshowId = typeof v.slideshowId === "string" && UUID.test(v.slideshowId) ? v.slideshowId : undefined;
        slideshows++;
      }
      if (type === "block") {
        if (blocks >= MAX_BLOCKS_PER_PAGE) continue;
        s.blockId = typeof v.blockId === "string" && UUID.test(v.blockId) ? v.blockId : undefined;
        blocks++;
      }
      out.push(s);
    }
  }
  // unique sections that belong on this page but are missing are appended (hidden ones stay hidden)
  for (const d of DEFAULT_PAGE_SECTIONS[page]) if (!out.some((s) => s.type === d.type)) out.push({ ...d });
  return out;
}

/**
 * Read stored page sections. `legacyHome` is the old school_settings.home_sections list
 * ([{ type, enabled }]) used until the school saves the new format.
 */
export function normalizePageSections(value: unknown, legacyHome?: unknown): PageSections {
  const v = (value && typeof value === "object" ? value : {}) as Partial<Record<PageKey, unknown>>;
  const out = {} as PageSections;
  for (const page of PAGE_KEYS) {
    let raw = v[page];
    if (page === "home" && raw === undefined && Array.isArray(legacyHome)) {
      raw = (legacyHome as { type: string; enabled: boolean }[]).map((s) => ({ ...s, id: s.type, fullBleed: s.type === "hero" }));
    }
    out[page] = normalizePage(page, raw);
  }
  return out;
}

/** Slideshow ids referenced anywhere (to validate they belong to the school). */
export function referencedSlideshowIds(ps: PageSections): string[] {
  return [...new Set(PAGE_KEYS.flatMap((p) => ps[p].filter((s) => s.slideshowId).map((s) => s.slideshowId!)))];
}

/** ContentBlock ids referenced anywhere (to validate they belong to the school). */
export function referencedBlockIds(ps: PageSections): string[] {
  return [...new Set(PAGE_KEYS.flatMap((p) => ps[p].filter((s) => s.blockId).map((s) => s.blockId!)))];
}
