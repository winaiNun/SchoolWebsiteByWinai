/**
 * Per-school layout choices (client-safe): content width, news grid sizes and the
 * hero photo's focal point. Stored in school_settings.layout (JSON, no migration needed).
 */
import { HEADER_BG_STYLES, MEGA_BG_STYLES, normalizeSectionBg, type SectionBg } from "./sections";

export type GridCols = 2 | 3 | 4 | 5 | 6;
export type GridSize = { cols: GridCols; rows: number };
export type SiteWidth = "standard" | "wide" | "full";
export type FocalPoint = { x: number; y: number };
export type HeroAlign = "left-row" | "center-stack" | "right-row" | "bottom-left";
export type HeroStyle = "classic" | "glass-card" | "glass-tint" | "clean-white";
export type HeroShadeLevel = "0" | "25" | "45" | "65" | "85";
export type HeroMobileStyle = "overlay" | "stacked";

export const HERO_STYLES: Record<HeroStyle, { label: string; hint: string }> = {
  classic: { label: "1. ฟิล์มไล่สีทับภาพ", hint: "ปรับความโปร่งใสของสีทับภาพได้ 0%–85%" },
  "glass-card": { label: "2. การ์ดแก้วเรืองแสง (Glass Card)", hint: "ภาพหลังคมชัดเต็มตา โลโก้+ข้อความอยู่ในกล่องแก้วขอบเรืองรอง" },
  "glass-tint": { label: "3. ฟิล์มแก้วบาง + แสงออร่า", hint: "ฟิล์มแก้วโปร่งแสงพร้อมแสงเรืองขอบตามสีที่ผสม" },
  "clean-white": { label: "4. พื้นขาวสะอาด (Clean White)", hint: "พื้นขาวตัวหนังสือเข้ม/สีแบรนด์ (สลับโหมดมืดอัตโนมัติ)" },
};

export const HERO_SHADE_LEVELS: Record<HeroShadeLevel, { label: string; opacity: number }> = {
  "0": { label: "ไม่ทับ (0%)", opacity: 0 },
  "25": { label: "ใสมาก (25%)", opacity: 0.25 },
  "45": { label: "โปร่งกำลังดี (45%)", opacity: 0.45 },
  "65": { label: "ปานกลาง (65%)", opacity: 0.65 },
  "85": { label: "เข้มชัด (85%)", opacity: 0.85 },
};
export type HeroMobileAspect = "16/9" | "4/3" | "3/2";
export type HeroFxStyle = "none" | "constellation" | "orbital" | "aurora" | "hexgrid" | "fireflies";
export type HeroFxIntensity = "subtle" | "medium" | "vivid";

export const HERO_ALIGNS: Record<HeroAlign, { label: string; hint: string }> = {
  "left-row": { label: "โลโก้ซ้าย + ข้อความขวา", hint: "รูปแบบมาตรฐาน อ่านง่ายสมดุล" },
  "center-stack": { label: "โลโก้กลาง + ข้อความกลางจอ", hint: "สง่างาม โดดเด่นตรงกลางแบนเนอร์" },
  "right-row": { label: "ชิดขวา", hint: "เหมาะเมื่อภาพกิจกรรมเด่นอยู่ฝั่งซ้าย" },
  "bottom-left": { label: "ชิดล่างซ้าย (โปสเตอร์)", hint: "เปิดพื้นที่ภาพด้านบนให้โล่งชัด" },
};

export const HERO_MOBILE_STYLES: Record<HeroMobileStyle, { label: string; hint: string }> = {
  overlay: { label: "ซ้อนบนภาพแบบสไลด์ (แนะนำ)", hint: "ฟิกสัดส่วนภาพบนมือถือ วางโลโก้+ข้อความทับบนภาพสวย ๆ" },
  stacked: { label: "แยกกล่องล่าง (แบบเดิม)", hint: "ภาพอยู่ด้านบน ข้อความอยู่ในกล่องสีแบรนด์ด้านล่าง" },
};

export const HERO_MOBILE_ASPECTS: Record<HeroMobileAspect, { label: string; css: string }> = {
  "16/9": { label: "16:9 กว้าง (แบบสไลด์)", css: "16 / 9" },
  "3/2": { label: "3:2 สมดุล", css: "3 / 2" },
  "4/3": { label: "4:3 สูงอ่านชัด", css: "4 / 3" },
};

export const HERO_FX_STYLES: Record<HeroFxStyle, { label: string; hint: string }> = {
  none: { label: "ปิดแอนิเมชัน", hint: "แสดงเฉพาะภาพ/วิดีโอหรือพื้นสีปกติ" },
  constellation: { label: "1. โครงข่ายใยแมงมุม", hint: "จุดแสงเชื่อมเส้นใยอัจฉริยะดึงดูดตามเมาส์" },
  orbital: { label: "2. วงโคจรเรขาคณิตลอยตัว", hint: "วงแหวนและทรงเรขาคณิตขยับ Parallax ตามเมาส์" },
  aurora: { label: "3. คลื่นแสงออโรรา", hint: "ลำแสงนุ่มไล่เฉดสีไหลพริ้วเอียงรับตามเมาส์" },
  hexgrid: { label: "4. โหนดดิจิทัลหกเหลี่ยม", hint: "จุดโครงข่ายเทคโนโลยีเรืองแสงตามรัศมีเมาส์" },
  fireflies: { label: "5. ละอองแสงโบเก้ลอยตัว", hint: "ละอองแสงฟุ้งอบอุ่นลอยขึ้นและแหวกหลบตามเมาส์" },
};

export const HERO_FX_INTENSITIES: Record<HeroFxIntensity, { label: string }> = {
  subtle: { label: "เบา นุ่มนวล" },
  medium: { label: "ปานกลาง (แนะนำ)" },
  vivid: { label: "เด่น ชัดเจน" },
};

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
  align: HeroAlign;
  style: HeroStyle;
  shadeLevel: HeroShadeLevel;
  mobileStyle: HeroMobileStyle;
  mobileAspect: HeroMobileAspect;
  fx: HeroFxStyle;
  fxIntensity: HeroFxIntensity;
  fxOverMedia: boolean;
};
export type VisitorStatsStyle = "glass" | "cards" | "minimal" | "led";
export type VisitorStatsPosition = "top" | "middle" | "bottom";

export const VISITOR_STATS_STYLES: Record<VisitorStatsStyle, { label: string; hint: string }> = {
  glass: { label: "1. แถบกระจกโปร่งแสง (Glass)", hint: "แถบมนกระจกใสทันสมัย แบ่ง 3 ช่องคั่นเส้นบาง" },
  cards: { label: "2. การ์ด 3 กล่องหรู (Cards)", hint: "การ์ดแยก 3 ใบพร้อมไอคอนวงกลม ตัวเลขใหญ่ชัด" },
  minimal: { label: "3. มินิมอลเส้นบาง (Minimal)", hint: "ตัวเลขเรียงแนวนอนเรียบหรู ไม่มีกรอบกล่อง" },
  led: { label: "4. ดิจิทัลเรืองแสง (Digital)", hint: "ป้ายตัวเลขดิจิทัลขอบเรืองแสงสไตล์เทคโนโลยี" },
};

export const VISITOR_STATS_POSITIONS: Record<VisitorStatsPosition, { label: string; hint: string }> = {
  top: { label: "ด้านบนของ Footer", hint: "วางเด่นเต็มความกว้าง เหนือคอลัมน์ลิงก์ท้ายเว็บ" },
  middle: { label: "คั่นกลางเหนือแถบลิขสิทธิ์ (แนะนำ)", hint: "สมดุลระหว่างเนื้อหาท้ายเว็บและลิขสิทธิ์" },
  bottom: { label: "แนบแถบล่างสุดคู่ลิขสิทธิ์", hint: "กะทัดรัด ประหยัดพื้นที่แนวดิ่งที่สุด" },
};

export type VisitorStatsOptions = {
  enabled: boolean;
  style: VisitorStatsStyle;
  position: VisitorStatsPosition;
  /** ISO date "YYYY-MM-DD" from which stats are summed & displayed */
  startDate: string;
  /** Optional starting offset (e.g. 2000 when migrating from an old website) */
  baseCount: number;
};

export type ScrollProgressStyle = "none" | "brand-gradient" | "glow" | "solid" | "ring-only";

export const SCROLL_PROGRESS_STYLES: Record<ScrollProgressStyle, { label: string; hint: string }> = {
  "brand-gradient": { label: "แถบไล่สีแบรนด์ (แนะนำ)", hint: "เส้นไล่สีหลัก–สีรองด้านบนสุด ลื่น 60 FPS ทั้งคอมและมือถือ" },
  glow: { label: "แถบเรืองแสง (Glow)", hint: "เส้นสีแบรนด์มีแสงฟุ้งเรืองรอง เด่นชัดในโหมดมืด" },
  solid: { label: "แถบสีเรียบ (Solid)", hint: "เส้นสีหลักเรียบหรู สไตล์ทางการ" },
  "ring-only": { label: "เฉพาะปุ่มวงกลม % มุมล่าง", hint: "ไม่มีเส้นด้านบน แสดงเฉพาะปุ่มวงกลมบอก % กลับขึ้นบนสุด" },
  none: { label: "ปิดการแสดงผล", hint: "ไม่แสดงแถบความคืบหน้าการอ่าน" },
};

export type ScrollProgressOptions = {
  style: ScrollProgressStyle;
  showTopButton: boolean;
};

export const SCROLL_PROGRESS_DEFAULTS: ScrollProgressOptions = {
  style: "brand-gradient",
  showTopButton: true,
};

export function normalizeScrollProgress(v: unknown): ScrollProgressOptions {
  const o = (v ?? {}) as Partial<Record<keyof ScrollProgressOptions, unknown>>;
  return {
    style: typeof o.style === "string" && o.style in SCROLL_PROGRESS_STYLES ? (o.style as ScrollProgressStyle) : SCROLL_PROGRESS_DEFAULTS.style,
    showTopButton: typeof o.showTopButton === "boolean" ? o.showTopButton : SCROLL_PROGRESS_DEFAULTS.showTopButton,
  };
}

export type MourningLevel = "off" | "grayscale-100" | "grayscale-60" | "ribbon-only";
export type MourningRibbonStyle = "badge-sash" | "classic-sash" | "minimal-bow" | "folded-sash";

export const MOURNING_RIBBON_STYLES: Record<MourningRibbonStyle, { label: string; hint: string }> = {
  "badge-sash": { label: "1. แถบคาด + เหรียญริบบิ้น (แนะนำ)", hint: "แถบดำคาดมุมพร้อมวงกลมขาวและริบบิ้นดำตรงกลาง" },
  "classic-sash": { label: "2. แถบคาดดำขอบเงิน", hint: "แถบคาดมุมสีดำเรียบหรู แต่งขอบเส้นบางสุภาพ" },
  "minimal-bow": { label: "3. ริบบิ้นไขว้มินิมอล", hint: "ริบบิ้นไขว้ลอยมุมซ้ายบน ไม่มีแถบคาดหลัง" },
  "folded-sash": { label: "4. โบว์ไว้อาลัยคลาสสิก", hint: "โบว์ริบบิ้นสีดำพับสองชั้นสไตล์ทางการ" },
};

export const MOURNING_LEVELS: Record<MourningLevel, { label: string; hint: string }> = {
  off: { label: "ปิดโหมดไว้ทุกข์ (สีปกติ)", hint: "แสดงสีเว็บไซต์ตามปกติ" },
  "grayscale-100": { label: "ขาว-ดำทั้งเว็บ (100%)", hint: "ปรับโทนสีทั้งเว็บไซต์เป็นขาว-ดำเต็มรูปแบบ" },
  "grayscale-60": { label: "ลดสีสุภาพ (60%)", hint: "ลดความสดของสีลง 60% ยังพอมองเห็นรายละเอียดภาพข่าว" },
  "ribbon-only": { label: "สีปกติ + ติดเฉพาะริบบิ้นดำ", hint: "คงสีเว็บไซต์ตามปกติ แสดงเฉพาะริบบิ้นดำมุมซ้ายบน" },
};

export type MourningOptions = {
  level: MourningLevel;
  showRibbon: boolean;
  ribbonStyle: MourningRibbonStyle;
  /** Optional ISO "YYYY-MM-DD" (Asia/Bangkok) inclusive start date */
  startDate?: string;
  /** Optional ISO "YYYY-MM-DD" (Asia/Bangkok) inclusive end date */
  endDate?: string;
  /** District (EDUCATION_AREA): broadcast mourning mode to child schools */
  applyToChildren?: boolean;
  /** Child school: inherit parent district's mourning mode when school's own is off */
  inheritFromParent?: boolean;
};

export const MOURNING_DEFAULTS: MourningOptions = {
  level: "off",
  showRibbon: true,
  ribbonStyle: "badge-sash",
  applyToChildren: true,
  inheritFromParent: true,
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeMourning(v: unknown): MourningOptions {
  const o = (v ?? {}) as Partial<Record<keyof MourningOptions, unknown>>;
  const startDate = typeof o.startDate === "string" && ISO_DATE_RE.test(o.startDate) ? o.startDate : undefined;
  const endDate = typeof o.endDate === "string" && ISO_DATE_RE.test(o.endDate) ? o.endDate : undefined;
  return {
    level: typeof o.level === "string" && o.level in MOURNING_LEVELS ? (o.level as MourningLevel) : MOURNING_DEFAULTS.level,
    showRibbon: typeof o.showRibbon === "boolean" ? o.showRibbon : MOURNING_DEFAULTS.showRibbon,
    ribbonStyle:
      typeof o.ribbonStyle === "string" && o.ribbonStyle in MOURNING_RIBBON_STYLES
        ? (o.ribbonStyle as MourningRibbonStyle)
        : MOURNING_DEFAULTS.ribbonStyle,
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
    applyToChildren: typeof o.applyToChildren === "boolean" ? o.applyToChildren : true,
    inheritFromParent: typeof o.inheritFromParent === "boolean" ? o.inheritFromParent : true,
  };
}

/** Today's YYYY-MM-DD in Asia/Bangkok (UTC+7). */
export function bangkokTodayIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** True when a mourning config is enabled and within its optional Bangkok date window. */
export function isMourningActiveNow(m: MourningOptions | undefined, todayIso = bangkokTodayIso()): boolean {
  if (!m || m.level === "off") return false;
  if (m.startDate && todayIso < m.startDate) return false;
  if (m.endDate && todayIso > m.endDate) return false;
  return true;
}

export const VISITOR_STATS_DEFAULTS: VisitorStatsOptions = {
  enabled: true,
  style: "glass",
  position: "middle",
  startDate: "2026-01-01",
  baseCount: 0,
};

export function normalizeVisitorStats(v: unknown): VisitorStatsOptions {
  const o = (v ?? {}) as Partial<Record<keyof VisitorStatsOptions, unknown>>;
  const startRaw = typeof o.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.startDate) ? o.startDate : VISITOR_STATS_DEFAULTS.startDate;
  const baseRaw = Number(o.baseCount);
  const baseCount = Number.isFinite(baseRaw) && baseRaw >= 0 ? Math.min(999_999_999, Math.floor(baseRaw)) : 0;
  return {
    enabled: typeof o.enabled === "boolean" ? o.enabled : VISITOR_STATS_DEFAULTS.enabled,
    style: typeof o.style === "string" && o.style in VISITOR_STATS_STYLES ? (o.style as VisitorStatsStyle) : VISITOR_STATS_DEFAULTS.style,
    position: typeof o.position === "string" && o.position in VISITOR_STATS_POSITIONS ? (o.position as VisitorStatsPosition) : VISITOR_STATS_DEFAULTS.position,
    startDate: startRaw,
    baseCount,
  };
}

/** Curated 2-color gradient presets for schools, districts, organizations, and personal portfolios. */
export const BRAND_GRADIENT_PRESETS: readonly { name: string; hint: string; primary: string; secondary: string }[] = [
  { name: "น้ำเงินกรม – ทองอำพัน", hint: "ราชการ / สพฐ.", primary: "#1d4ed8", secondary: "#b45309" },
  { name: "กรมท่า – ฟ้าคราม", hint: "ดิจิทัล / ทันสมัย", primary: "#1e3a8a", secondary: "#0284c7" },
  { name: "เลือดหมู – ทองคำ", hint: "คลาสสิก / สง่างาม", primary: "#881337", secondary: "#b45309" },
  { name: "เขียวมรกต – ฟ้าน้ำทะเล", hint: "สิ่งแวดล้อม / สุขภาพ", primary: "#047857", secondary: "#0e7490" },
  { name: "ม่วงรอยัล – ชมพูโรส", hint: "สร้างสรรค์ / ศิลปะ", primary: "#6d28d9", secondary: "#be185d" },
  { name: "ส้มอิฐ – แดงทับทิม", hint: "พลัง / กิจกรรม", primary: "#c2410c", secondary: "#b91c1c" },
  { name: "คราม – ม่วงลาเวนเดอร์", hint: "เทคโนโลยี / STEM", primary: "#3730a3", secondary: "#7c3aed" },
  { name: "ชาร์โคล – ทองคำ", hint: "องค์กรหรู / พอร์ตส่วนตัว", primary: "#1e293b", secondary: "#a16207" },
];

/** Login page left brand panel background options */
export type LoginBgMode = "brand" | "hero" | "custom";
export type LoginOverlayTone = "brand" | "dark" | "minimal";

export const LOGIN_BG_MODES: Record<LoginBgMode, { label: string; hint: string }> = {
  brand: { label: "กราฟิกสีแบรนด์ (ค่าเริ่มต้น)", hint: "พื้นสีประจำหน่วยงานพร้อมลวดลายกราฟิกเรียบหรู" },
  hero: { label: "ใช้ภาพปกหน้าแรก", hint: "ดึงภาพปก (Hero) ของเว็บไซต์มาแสดงอัตโนมัติ" },
  custom: { label: "อัปโหลดภาพเฉพาะหน้าล็อกอิน", hint: "กำหนดภาพเฉพาะสำหรับฝั่งซ้ายของหน้าเข้าสู่ระบบ" },
};

export const LOGIN_OVERLAY_TONES: Record<LoginOverlayTone, { label: string; hint: string }> = {
  brand: { label: "ฟิล์มสีแบรนด์", hint: "ย้อมโทนสีประจำหน่วยงานทับภาพ ตัวอักษรอ่านชัด" },
  dark: { label: "ฟิล์มเข้มโปร่งแสง", hint: "คงสีจริงของภาพพร้อมฟิล์มดำนุ่ม อ่านง่ายทุกโทนภาพ" },
  minimal: { label: "ภาพสว่างชัด", hint: "เน้นโชว์ภาพเต็มตา ใส่เงาเข้มเฉพาะขอบบน–ล่าง" },
};

export type LoginPanelOptions = {
  bgMode: LoginBgMode;
  imageKey?: string;
  overlay: LoginOverlayTone;
};

export const LOGIN_DEFAULTS: LoginPanelOptions = {
  bgMode: "brand",
  overlay: "dark",
};

const LOGIN_IMAGE_KEY_RE = /^branding\/hero\/[a-z0-9._-]+\.(?:webp|png|jpe?g)$/i;

export function normalizeLogin(v: unknown): LoginPanelOptions {
  const o = (v ?? {}) as Partial<Record<keyof LoginPanelOptions, unknown>>;
  const bgMode: LoginBgMode =
    typeof o.bgMode === "string" && o.bgMode in LOGIN_BG_MODES ? (o.bgMode as LoginBgMode) : LOGIN_DEFAULTS.bgMode;
  const overlay: LoginOverlayTone =
    typeof o.overlay === "string" && o.overlay in LOGIN_OVERLAY_TONES ? (o.overlay as LoginOverlayTone) : LOGIN_DEFAULTS.overlay;
  const imageKey = typeof o.imageKey === "string" && LOGIN_IMAGE_KEY_RE.test(o.imageKey) ? o.imageKey : undefined;
  return {
    bgMode,
    overlay,
    ...(imageKey ? { imageKey } : {}),
  };
}

/** Site header: logo + name + motto, or one picture instead of all three */
export type HeaderBrand = "logoText" | "image";
export type SiteLayout = {
  width: SiteWidth;
  homeNews: GridSize;
  newsArchive: GridSize;
  heroFocus: FocalPoint;
  hero: HeroOptions;
  visitorStats: VisitorStatsOptions;
  scrollProgress: ScrollProgressOptions;
  mourning: MourningOptions;
  login: LoginPanelOptions;
  /** Optional 2nd brand colour for 2-tone gradient theme (undefined = classic single colour) */
  secondaryColor?: string;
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
  align: "left-row",
  style: "classic",
  shadeLevel: "45",
  mobileStyle: "overlay",
  mobileAspect: "16/9",
  fx: "none",
  fxIntensity: "medium",
  fxOverMedia: true,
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
    align: typeof o.align === "string" && o.align in HERO_ALIGNS ? (o.align as HeroAlign) : HERO_DEFAULTS.align,
    style: typeof o.style === "string" && o.style in HERO_STYLES ? (o.style as HeroStyle) : HERO_DEFAULTS.style,
    shadeLevel: typeof o.shadeLevel === "string" && o.shadeLevel in HERO_SHADE_LEVELS ? (o.shadeLevel as HeroShadeLevel) : HERO_DEFAULTS.shadeLevel,
    mobileStyle: typeof o.mobileStyle === "string" && o.mobileStyle in HERO_MOBILE_STYLES ? (o.mobileStyle as HeroMobileStyle) : HERO_DEFAULTS.mobileStyle,
    mobileAspect: typeof o.mobileAspect === "string" && o.mobileAspect in HERO_MOBILE_ASPECTS ? (o.mobileAspect as HeroMobileAspect) : HERO_DEFAULTS.mobileAspect,
    fx: typeof o.fx === "string" && o.fx in HERO_FX_STYLES ? (o.fx as HeroFxStyle) : HERO_DEFAULTS.fx,
    fxIntensity: typeof o.fxIntensity === "string" && o.fxIntensity in HERO_FX_INTENSITIES ? (o.fxIntensity as HeroFxIntensity) : HERO_DEFAULTS.fxIntensity,
    fxOverMedia: flag("fxOverMedia"),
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
  visitorStats: VISITOR_STATS_DEFAULTS,
  scrollProgress: SCROLL_PROGRESS_DEFAULTS,
  mourning: MOURNING_DEFAULTS,
  login: LOGIN_DEFAULTS,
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
  const secColor = typeof o.secondaryColor === "string" && /^#[0-9a-fA-F]{6}$/.test(o.secondaryColor) ? o.secondaryColor : undefined;
  return {
    ...(headerBg ? { headerBg: { ...headerBg, width: "full" as const } } : {}),
    ...(megaBg ? { megaBg: { ...megaBg, width: "full" as const } } : {}),
    ...(secColor ? { secondaryColor: secColor } : {}),
    width: o.width === "wide" || o.width === "full" ? o.width : "standard",
    homeNews: grid(o.homeNews, LAYOUT_DEFAULTS.homeNews, ROW_OPTIONS.homeNews),
    newsArchive: grid(o.newsArchive, LAYOUT_DEFAULTS.newsArchive, ROW_OPTIONS.newsArchive),
    heroFocus: normalizeFocus(o.heroFocus),
    hero: normalizeHero(o.hero),
    visitorStats: normalizeVisitorStats(o.visitorStats),
    scrollProgress: normalizeScrollProgress(o.scrollProgress),
    mourning: normalizeMourning(o.mourning),
    login: normalizeLogin(o.login),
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
