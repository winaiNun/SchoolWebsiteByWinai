/**
 * Per-school layout choices (client-safe): content width, news grid sizes and the
 * hero photo's focal point. Stored in school_settings.layout (JSON, no migration needed).
 */
import { HEADER_BG_STYLES, MEGA_BG_STYLES, normalizeSectionBg, type SectionBg } from "./sections";

export type GridCols = 2 | 3 | 4 | 5 | 6;
export type GridSize = { cols: GridCols; rows: number };
export type SiteWidth = "standard" | "wide" | "full";
export type FocalPoint = { x: number; y: number };
/** What the school banner shows (hide any part; the name stays readable for screen readers/Google). */
export type HeroOptions = {
  showLogo: boolean;
  showWelcome: boolean;
  showName: boolean;
  showMotto: boolean;
  showButtons: boolean;
  /** white circle behind the logo, or none (transparent PNG floats on the banner) */
  logoFrame: "circle" | "none";
  /** play the banner video on phones too (default: poster only, saves mobile data) */
  videoOnPhone: boolean;
};
/** Site header: logo + name + motto, or one picture instead of all three */
export type HeaderBrand = "logoText" | "image";
export type SiteLayout = {
  width: SiteWidth;
  homeNews: GridSize;
  newsArchive: GridSize;
  heroFocus: FocalPoint;
  hero: HeroOptions;
  headerBrand: HeaderBrand;
  /** menu bar background (undefined = the theme's own look) */
  headerBg?: SectionBg;
  /** background of every mega menu panel (undefined = plain surface); pictures always get a light veil */
  megaBg?: SectionBg;
};

export const HERO_DEFAULTS: HeroOptions = {
  showLogo: true,
  showWelcome: true,
  showName: true,
  showMotto: true,
  showButtons: true,
  logoFrame: "circle",
  videoOnPhone: false,
};

export function normalizeHero(v: unknown): HeroOptions {
  const o = (v ?? {}) as Partial<Record<keyof HeroOptions, unknown>>;
  const flag = (k: keyof HeroOptions) => (typeof o[k] === "boolean" ? (o[k] as boolean) : (HERO_DEFAULTS[k] as boolean));
  return {
    showLogo: flag("showLogo"),
    showWelcome: flag("showWelcome"),
    showName: flag("showName"),
    showMotto: flag("showMotto"),
    showButtons: flag("showButtons"),
    logoFrame: o.logoFrame === "none" ? "none" : "circle",
    videoOnPhone: flag("videoOnPhone"),
  };
}

export const SITE_WIDTHS: Record<SiteWidth, { label: string; hint: string }> = {
  standard: { label: "มาตรฐาน", hint: "กว้างสุดประมาณ 1150px · อ่านสบายที่สุด" },
  wide: { label: "กว้าง", hint: "ประมาณ 1400px · เห็นการ์ดต่อแถวมากขึ้น" },
  full: { label: "เต็มจอ", hint: "เต็มความกว้างจอ (ย่อหน้าข้อความยังคุมความยาวบรรทัด)" },
};

export const LAYOUT_DEFAULTS: SiteLayout = {
  width: "standard",
  homeNews: { cols: 4, rows: 2 },
  newsArchive: { cols: 4, rows: 4 },
  heroFocus: { x: 50, y: 50 },
  hero: HERO_DEFAULTS,
  headerBrand: "logoText",
};

export const COL_OPTIONS: GridCols[] = [2, 3, 4, 5, 6];
export const ROW_OPTIONS = { homeNews: [1, 2, 3, 4], newsArchive: [2, 3, 4, 5, 6] } as const;

function grid(v: unknown, def: GridSize, rows: readonly number[]): GridSize {
  const o = (v ?? {}) as Partial<GridSize>;
  const cols = COL_OPTIONS.includes(o.cols as GridCols) ? (o.cols as GridCols) : def.cols;
  const r = rows.includes(Number(o.rows)) ? Number(o.rows) : def.rows;
  return { cols, rows: r };
}

/** Focal point in percent (0–100), defaults to the centre. */
export function normalizeFocus(v: unknown): FocalPoint {
  const o = (v ?? {}) as Partial<FocalPoint>;
  const clamp = (n: unknown) => (Number.isFinite(Number(n)) ? Math.min(100, Math.max(0, Math.round(Number(n)))) : 50);
  return { x: clamp(o.x), y: clamp(o.y) };
}

export function normalizeLayout(v: unknown): SiteLayout {
  const o = (v ?? {}) as Partial<Record<keyof SiteLayout, unknown>>;
  const headerBg = normalizeSectionBg(o.headerBg, HEADER_BG_STYLES);
  const megaRaw = normalizeSectionBg(o.megaBg, MEGA_BG_STYLES);
  const megaBg = megaRaw ? { ...megaRaw, ...(megaRaw.imageKey ? { overlay: "light" as const } : {}) } : undefined;
  return {
    ...(headerBg ? { headerBg: { ...headerBg, width: "full" as const } } : {}),
    ...(megaBg ? { megaBg: { ...megaBg, width: "full" as const } } : {}),
    width: o.width === "wide" || o.width === "full" ? o.width : "standard",
    homeNews: grid(o.homeNews, LAYOUT_DEFAULTS.homeNews, ROW_OPTIONS.homeNews),
    newsArchive: grid(o.newsArchive, LAYOUT_DEFAULTS.newsArchive, ROW_OPTIONS.newsArchive),
    heroFocus: normalizeFocus(o.heroFocus),
    hero: normalizeHero(o.hero),
    headerBrand: o.headerBrand === "image" ? "image" : "logoText",
  };
}

/** Static class strings (Tailwind must see them literally). Phones: 1 column, tablets: 2. */
export const GRID_CLASS: Record<GridCols, string> = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5",
  6: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6",
};

export const pageSize = (g: GridSize) => g.cols * g.rows;

/** CSS object-position for a focal point. */
export const focusPosition = (f: FocalPoint) => `${f.x}% ${f.y}%`;
