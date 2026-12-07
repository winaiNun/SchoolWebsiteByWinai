/** Slideshow options shared by the back office and the public site. Client-safe. */
export const SLIDE_ASPECTS = {
  "16/9": { label: "16:9 มาตรฐาน", css: "16 / 9" },
  "21/9": { label: "21:9 กว้างพิเศษ", css: "21 / 9" },
  "3/1": { label: "3:1 แถบยาว", css: "3 / 1" },
} as const;
export type SlideAspect = keyof typeof SLIDE_ASPECTS;
export const isSlideAspect = (v: unknown): v is SlideAspect => typeof v === "string" && v in SLIDE_ASPECTS;

export const SLIDE_EFFECTS = {
  slide: { label: "เลื่อนมาตรฐาน (Slide)", hint: "เลื่อนซ้าย-ขวา นุ่มนวล ปัดนิ้วได้" },
  fade: { label: "จางสลับเรียบหรู (Fade)", hint: "ค่อย ๆ จางทับกันอย่างสุภาพ" },
  kenburns: { label: "ซูมภาพยนตร์ (Ken Burns)", hint: "จางสลับพร้อมซูมเข้าช้า ๆ ดูมีชีวิต" },
  curtain: { label: "เปิดม่านเวที (Curtain)", hint: "ปาดเปิดภาพใหม่จากขวาไปซ้ายแบบอลังการ" },
  depth: { label: "ซ้อนมิติ 3 มิติ (Depth 3D)", hint: "ภาพเก่าถอยลึก ภาพใหม่เลื่อนทับด้านหน้า" },
  blur: { label: "โฟกัสเลนส์กล้อง (Blur Focus)", hint: "เบลอสลับคมชัดเหมือนปรับโฟกัสเลนส์" },
} as const;
export type SlideEffect = keyof typeof SLIDE_EFFECTS;
export const isSlideEffect = (v: unknown): v is SlideEffect => typeof v === "string" && v in SLIDE_EFFECTS;

export const SLIDE_TEXT_POSITIONS = {
  "bottom-left": { label: "ล่างซ้าย (ค่าเริ่มต้น)" },
  "bottom-center": { label: "ล่างกลาง" },
  "bottom-right": { label: "ล่างขวา" },
  center: { label: "กลางภาพ" },
  "top-left": { label: "บนซ้าย" },
} as const;
export type SlideTextPos = keyof typeof SLIDE_TEXT_POSITIONS;
export const isSlideTextPos = (v: unknown): v is SlideTextPos => typeof v === "string" && v in SLIDE_TEXT_POSITIONS;

export const SLIDE_SHADES = {
  none: { label: "ไม่มีพื้นมืด" },
  light: { label: "อ่อน" },
  medium: { label: "ปานกลาง (แนะนำ)" },
  dark: { label: "เข้ม (อ่านชัดสุด)" },
} as const;
export type SlideShade = keyof typeof SLIDE_SHADES;
export const isSlideShade = (v: unknown): v is SlideShade => typeof v === "string" && v in SLIDE_SHADES;

export const SLIDE_FONTS = {
  inherit: { label: "ตามฟอนต์หลักของเว็บไซต์ (ค่าเริ่มต้น)", family: "", google: "" },
  chonburi: { label: "Chonburi — หรูหรา สง่างาม", family: "'Chonburi', serif", google: "Chonburi" },
  pridi: { label: "Pridi — เส้นมีเชิงเป็นทางการ", family: "'Pridi', serif", google: "Pridi:wght@500;700" },
  kanit: { label: "Kanit — โมเดิร์นหนา เด่นชัด", family: "'Kanit', sans-serif", google: "Kanit:wght@600;800" },
  prompt: { label: "Prompt — เรียบหรู ทันสมัย", family: "'Prompt', sans-serif", google: "Prompt:wght@600;800" },
  charm: { label: "Charm — ศิลป์ไทยประณีต", family: "'Charm', cursive", google: "Charm:wght@700" },
  sriracha: { label: "Sriracha — ลายมืออบอุ่น", family: "'Sriracha', cursive", google: "Sriracha" },
  mali: { label: "Mali — สดใส เป็นกันเอง", family: "'Mali', cursive", google: "Mali:wght@600;700" },
} as const;
export type SlideFont = keyof typeof SLIDE_FONTS;
export const isSlideFont = (v: unknown): v is SlideFont => typeof v === "string" && v in SLIDE_FONTS;

/** Phone pictures are always portrait 4:5. */
export const MOBILE_ASPECT = "4/5";

/** 0 = manual (no autoplay), otherwise seconds per slide */
export const SLIDE_INTERVALS = [0, 3, 4, 5, 6, 8, 10, 12, 15] as const;
export const MAX_SLIDES = 10;
export const SLIDE_TEXT_MAX = { title: 100, caption: 200, buttonText: 30, link: 500 } as const;

/** Storage keys the slideshow pipeline produces (presets "slide" and "slideMobile"). */
export const SLIDE_KEY = /^slides\/[0-9a-f-]{36}\.(?:webp|png)$/;
export const SLIDE_MOBILE_KEY = /^slides\/m\/[0-9a-f-]{36}\.(?:webp|png)$/;
export const CENTRAL_SLIDE_KEY = /^central-slides\/[0-9a-f-]{36}\.(?:webp|png)$/;
export const CENTRAL_SLIDE_MOBILE_KEY = /^central-slides\/m\/[0-9a-f-]{36}\.(?:webp|png)$/;
export const SHARED_SLIDE_KEY = /^school:[a-z0-9-]+:slides\/[0-9a-f-]{36}\.(?:webp|png)$/i;
export const SHARED_SLIDE_MOBILE_KEY = /^school:[a-z0-9-]+:slides\/m\/[0-9a-f-]{36}\.(?:webp|png)$/i;

/** Resolves own school slide keys, platform central slide keys, parent district shared keys, or /landing/... assets. */
export function resolveSlideMediaUrl(key: string | null | undefined, schoolCode?: string): string {
  const k = (key ?? "").trim();
  if (!k) return "";
  if (k.startsWith("/") || /^https?:\/\//i.test(k)) return k;
  if (CENTRAL_SLIDE_KEY.test(k) || CENTRAL_SLIDE_MOBILE_KEY.test(k)) return `/platform-media/${k}`;
  const m = k.match(/^school:([a-z0-9-]+):(slides\/(?:m\/)?[0-9a-f-]{36}\.(?:webp|png))$/i);
  if (m) return `/${m[1]}/media/${m[2]}`;
  if (schoolCode) return `/${schoolCode}/media/${k}`;
  return "";
}

/** Internal path of this site, or an https:// link. */
export function normalizeSlideLink(v: string | null | undefined): string | null {
  const s = (v ?? "").trim();
  if (!s) return null;
  if (s.length > SLIDE_TEXT_MAX.link) return null;
  if (/^\/[^/\\]/.test(s) || s === "/") return s;
  if (/^https:\/\/[^\s]+$/i.test(s)) return s;
  return null;
}

/** Shown right now: enabled and inside its optional date window. */
export function isSlideLive(s: { enabled: boolean; startsAt: Date | null; endsAt: Date | null }, now = new Date()) {
  return s.enabled && (!s.startsAt || s.startsAt <= now) && (!s.endsAt || s.endsAt > now);
}

/** What the public carousel needs for one slide. */
export type SlideView = {
  id: string;
  image: string;
  mobileImage: string | null;
  focusX: number;
  focusY: number;
  title: string | null;
  caption: string | null;
  linkUrl: string | null;
  linkNewTab: boolean;
  buttonText: string | null;
  textPos?: SlideTextPos | null;
  /** short muted video (the slideshow waits for it to end); `image` is its poster */
  video: string | null;
  videoOnPhone: boolean;
};
