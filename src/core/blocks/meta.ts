/**
 * Reusable Luxury Section Blocks metadata, fonts, YouTube parser, and normalizers — client-safe.
 */
import type { IconName } from "@/components/icons/registry";

export const BLOCK_KINDS = {
  IMAGE_LINKS: { label: "ภาพลิงก์ (Image Links)", short: "ภาพลิงก์", hint: "แทรกรูปภาพพร้อมลิงก์ภายใน/ภายนอก เลือกได้ 5 รูปแบบหรู" },
  PROMO_BUTTONS: { label: "ปุ่มโฆษณา / CTA ใหญ่", short: "ปุ่มโฆษณา", hint: "แถบโปรโมตและปุ่มขนาดใหญ่สะดุดตา ลิงก์ภายใน/ภายนอก" },
  ANIMATED_TEXT: { label: "ตัวอักษรแอนิเมต", short: "ข้อความแอนิเมต", hint: "ข้อความพิเศษฟอนต์เฉพาะ ย่อขยายตามจอ 6 เอฟเฟกต์ พร้อมลิงก์" },
  YOUTUBE_GRID: { label: "วิดีโอ YouTube", short: "วิดีโอ YouTube", hint: "แทรกวิดีโอ YouTube 4 รูปแบบ เลือกแถว/คอลัมน์ โหลดไวด้วย Lite Facade" },
} as const;
export type BlockKind = keyof typeof BLOCK_KINDS;
export const BLOCK_KIND_KEYS = Object.keys(BLOCK_KINDS) as BlockKind[];
export const isBlockKind = (v: unknown): v is BlockKind => typeof v === "string" && v in BLOCK_KINDS;

export const IMAGE_LINK_STYLES = {
  spotlight: { label: "แบนเนอร์เดี่ยวหรู (Spotlight)", hint: "ภาพกว้างเต็มตาพร้อมกรอบเงาหรู" },
  grid: { label: "กริดการ์ดหรู (2–4 คอลัมน์)", hint: "การ์ดภาพซูมนุ่ม + แถบชื่อแก้วใส" },
  bento: { label: "Bento Magazine (1 ใหญ่ + รอง)", hint: "เลย์เอาต์นิตยสาร ภาพหลักใหญ่คู่ภาพรอง" },
  strip: { label: "แถบเลื่อนแนวนอน (Carousel)", hint: "ปัดซ้าย–ขวาบนมือถือ + ลูกศรแก้วบนคอม" },
  split: { label: "แบนเนอร์คู่ 50/50 (Split)", hint: "สองภาพเด่นเคียงข้างกันอย่างสมมาตร" },
} as const;
export type ImageLinkStyle = keyof typeof IMAGE_LINK_STYLES;

export const PROMO_BUTTON_STYLES = {
  hero: { label: "แถบโฆษณาไล่เฉด (Hero CTA)", hint: "แถบโปรโมตเต็มความกว้างพร้อมแสง Glow และปุ่มใหญ่" },
  shimmer: { label: "ปุ่มใหญ่แสง Shimmer หรู", hint: "ปุ่มขนาดใหญ่พิเศษมีแสงเงาวิบวับไหลพาดผ่าน" },
  glass: { label: "การ์ดปุ่มแก้วใส (Liquid Glass)", hint: "ปุ่มแก้วโปร่งแสงพร้อมไอคอน เรียง 1–4 คอลัมน์" },
  banner: { label: "การ์ดแอ็กชันมีไอคอนใหญ่", hint: "การ์ดขอบมน ไอคอนใหญ่ซ้าย ข้อความกลาง ลูกศรขวา" },
} as const;
export type PromoButtonStyle = keyof typeof PROMO_BUTTON_STYLES;

export const ANIMATED_TEXT_EFFECTS = {
  shimmer: { label: "Gradient Shimmer (แสงไหลพาด)", hint: "ตัวอักษรไล่เฉดสีที่มีประกายแสงไหลผ่านหรูหรา" },
  rise: { label: "Cinema Rise (ลอยขึ้นแบบภาพยนตร์)", hint: "ค่อย ๆ เฟดและลอยขึ้นอย่างสง่างาม" },
  typewriter: { label: "Typewriter (พิมพ์ดีดทีละตัว)", hint: "พิมพ์ข้อความทีละตัวพร้อมเคอร์เซอร์กระพริบ" },
  glow: { label: "Soft Glow Pulse (เรืองแสงนุ่ม)", hint: "แสงเงาเรืองรองนุ่มนวลเป็นจังหวะ" },
  marquee: { label: "Marquee Ticker (ข้อความวิ่งหรู)", hint: "ข้อความวิ่งต่อเนื่องนุ่ม ๆ หยุดเมื่อชี้เมาส์" },
  badge: { label: "Glass Badge Headline", hint: "พาดหัวใหญ่คู่ป้ายแก้วใสและเส้นคั่นสีทอง/แบรนด์" },
} as const;
export type AnimatedTextEffect = keyof typeof ANIMATED_TEXT_EFFECTS;

export const ANIMATED_TEXT_FONTS = {
  chonburi: { label: "Chonburi — หรูหรา สง่างาม", family: "'Chonburi', serif", google: "Chonburi" },
  pridi: { label: "Pridi — เส้นมีเชิงเป็นทางการ", family: "'Pridi', serif", google: "Pridi:wght@500;700" },
  kanit: { label: "Kanit — โมเดิร์นหนา เด่นชัด", family: "'Kanit', sans-serif", google: "Kanit:wght@600;800" },
  prompt: { label: "Prompt — เรียบหรู ทันสมัย", family: "'Prompt', sans-serif", google: "Prompt:wght@600;800" },
  charm: { label: "Charm — ศิลป์ไทยประณีต", family: "'Charm', cursive", google: "Charm:wght@700" },
  sriracha: { label: "Sriracha — ลายมืออบอุ่น", family: "'Sriracha', cursive", google: "Sriracha" },
  mali: { label: "Mali — สดใส เป็นกันเอง", family: "'Mali', cursive", google: "Mali:wght@600;700" },
} as const;
export type AnimatedTextFont = keyof typeof ANIMATED_TEXT_FONTS;

export const ANIMATED_TEXT_SIZES = {
  md: { label: "กลาง (Fluid)", css: "clamp(1.35rem, 2.4vw, 2.15rem)" },
  lg: { label: "ใหญ่ (Fluid)", css: "clamp(1.7rem, 3.6vw, 3.15rem)" },
  xl: { label: "ใหญ่มาก Hero (Fluid)", css: "clamp(2rem, 4.8vw, 4.1rem)" },
} as const;
export type AnimatedTextSize = keyof typeof ANIMATED_TEXT_SIZES;

export const YOUTUBE_STYLES = {
  cinema: { label: "Cinema Showcase (1 จอใหญ่ + รายการ)", hint: "จอหลักใหญ่เต็มตา กดสลับเล่นคลิปย่อยได้ทันที" },
  grid: { label: "Luxury Video Grid (เลือกแถว/คอลัมน์)", hint: "กริดการ์ด 16:9 ปุ่ม Play แก้วใส โหลดไว" },
  bento: { label: "Bento Video (1 เด่นใหญ่ + คลิปรอง)", hint: "สไตล์หน้าข่าวสถานีโทรทัศน์" },
  shorts: { label: "Shorts แนวตั้ง 9:16 (Carousel)", hint: "สำหรับคลิปสั้นแนวตั้ง ปัดซ้าย–ขวาบนมือถือ" },
} as const;
export type YouTubeStyle = keyof typeof YOUTUBE_STYLES;

export const BLOCK_IMAGE_KEY = /^blocks\/images\/[0-9a-f-]{36}\.(?:webp|png)$/;
export const CENTRAL_BLOCK_IMAGE_KEY = /^central-blocks\/images\/[0-9a-f-]{36}\.(?:webp|png)$/;
export const SHARED_SCHOOL_BLOCK_IMAGE_KEY = /^school:[a-z0-9-]+:blocks\/images\/[0-9a-f-]{36}\.(?:webp|png)$/i;
export const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function resolveBlockImageUrl(imageKey: string | null | undefined, schoolCode?: string): string {
  const k = (imageKey ?? "").trim();
  if (!k) return "";
  if (k.startsWith("/") || /^https?:\/\//i.test(k)) return k;
  if (CENTRAL_BLOCK_IMAGE_KEY.test(k)) return `/platform-media/${k}`;
  const m = k.match(/^school:([a-z0-9-]+):(blocks\/images\/[0-9a-f-]{36}\.(?:webp|png))$/i);
  if (m) return `/${m[1]}/media/${m[2]}`;
  if (schoolCode) return `/${schoolCode}/media/${k}`;
  return "";
}

/** Extract 11-character YouTube video ID from watch, youtu.be, shorts, or embed URLs. */
export function extractYouTubeId(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (u.hostname.includes("youtube.com") || u.hostname.includes("youtube-nocookie.com")) {
      const v = u.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split("/").filter(Boolean);
      if ((parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") && parts[1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[1])) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizeBlockLink(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s || s.length > 600) return null;
  if (/^\/[^/\\]/.test(s) || s === "/") return s;
  if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) return s;
  return null;
}

export function resolveBlockHref(url: string | null | undefined, schoolSeg: string): { href: string; external: boolean } | null {
  const clean = normalizeBlockLink(url);
  if (!clean) return null;
  const external = /^https?:\/\//i.test(clean);
  return {
    href: external ? clean : `/${schoolSeg}${clean === "/" ? "" : clean}`,
    external,
  };
}

/* ---------- Config types per block kind ---------- */

export type ImageLinkEntry = {
  id: string;
  imageKey: string;
  imageUrl?: string;
  title: string;
  subtitle?: string;
  badge?: string;
  url: string;
  openNewTab?: boolean;
};

export type ImageLinksConfig = {
  heading?: string;
  subheading?: string;
  cols: 2 | 3 | 4;
  items: ImageLinkEntry[];
};

export type PromoButtonEntry = {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  url: string;
  iconName: IconName;
  color: string;
  openNewTab?: boolean;
};

export type PromoButtonsConfig = {
  heading?: string;
  subheading?: string;
  cols: 1 | 2 | 3 | 4;
  items: PromoButtonEntry[];
};

export type AnimatedTextConfig = {
  text: string;
  subtext?: string;
  badge?: string;
  font: AnimatedTextFont;
  size: AnimatedTextSize;
  align: "left" | "center" | "right";
  colorFrom: string;
  colorTo: string;
  url?: string;
  openNewTab?: boolean;
};

export type YouTubeVideoEntry = {
  id: string;
  videoId: string;
  url: string;
  title: string;
  subtitle?: string;
};

export type YouTubeGridConfig = {
  heading?: string;
  subheading?: string;
  cols: 1 | 2 | 3 | 4;
  rows: 1 | 2 | 3;
  items: YouTubeVideoEntry[];
};

export type ContentBlockView = {
  id: string;
  kind: BlockKind;
  name: string;
  style: string;
  config: ImageLinksConfig | PromoButtonsConfig | AnimatedTextConfig | YouTubeGridConfig;
};
