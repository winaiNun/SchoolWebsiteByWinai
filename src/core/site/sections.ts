import type { ModuleKey } from "./modules";

/**
 * Page sections (PLAN §7.4, small version): every public page has an ordered list of
 * sections the school can reorder, hide, and add slideshows to. Client-safe.
 */
export const PAGES = {
  home: { label: "หน้าแรก", module: null },
  news: { label: "ข่าวสาร", module: "news" },
  gallery: { label: "แกลเลอรี", module: "gallery" },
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
};

const OTHER_PAGES = ["news", "gallery", "about", "contact"] as const;

export const SECTIONS = {
  hero: { label: "แบนเนอร์ชื่อโรงเรียน", module: null, pages: ["home"], unique: true, fullBleed: true },
  news: { label: "ข่าวล่าสุด", module: "news", pages: ["home"], unique: true },
  gallery: { label: "อัลบั้มภาพล่าสุด", module: "gallery", pages: ["home"], unique: true },
  about: { label: "เกี่ยวกับโรงเรียน", module: "about", pages: ["home"], unique: true },
  studentStats: { label: "สารสนเทศนักเรียน (จำนวนนักเรียน)", module: "students", pages: ["home", "about"], unique: true },
  contact: { label: "ติดต่อเรา", module: "contact", pages: ["home"], unique: true },
  main: { label: "เนื้อหาของหน้านี้", module: null, pages: OTHER_PAGES, unique: true, fixed: true },
  slideshow: { label: "แบนเนอร์สไลด์", module: null, pages: PAGE_KEYS, unique: false, fullBleed: true },
} as const satisfies Record<string, SectionDef>;

export type SectionType = keyof typeof SECTIONS;
export type Section = { id: string; type: SectionType; enabled: boolean; fullBleed?: boolean; slideshowId?: string };
export type PageSections = Record<PageKey, Section[]>;

export const MAX_SLIDESHOWS_PER_PAGE = 3;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECTION_ID = /^[a-z0-9-]{1,40}$/;

const def = (type: SectionType): SectionDef => SECTIONS[type];

export const DEFAULT_PAGE_SECTIONS: PageSections = {
  home: [
    { id: "hero", type: "hero", enabled: true, fullBleed: true },
    { id: "news", type: "news", enabled: true },
    { id: "gallery", type: "gallery", enabled: true },
    { id: "about", type: "about", enabled: true },
    { id: "studentStats", type: "studentStats", enabled: true },
    { id: "contact", type: "contact", enabled: true },
  ],
  news: [{ id: "main", type: "main", enabled: true }],
  gallery: [{ id: "main", type: "main", enabled: true }],
  about: [{ id: "main", type: "main", enabled: true }],
  contact: [{ id: "main", type: "main", enabled: true }],
};

/** Sanitize one page: known types allowed on the page, unique ones once, fixed ones present, max slideshows. */
function normalizePage(page: PageKey, value: unknown): Section[] {
  const out: Section[] = [];
  let slideshows = 0;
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
      if (type === "slideshow") {
        if (slideshows >= MAX_SLIDESHOWS_PER_PAGE) continue;
        s.slideshowId = typeof v.slideshowId === "string" && UUID.test(v.slideshowId) ? v.slideshowId : undefined;
        slideshows++;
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
