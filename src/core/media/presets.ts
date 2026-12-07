/**
 * Image presets shared by the upload endpoint, the pipeline and the picker UI.
 * Any module (news, gallery, staff, ITA, …) picks a preset instead of re-inventing sizes.
 * Client-safe: no server imports.
 */
export const IMAGE_PRESETS = {
  /** Images inside rich content */
  content: { label: "รูปในเนื้อหา", maxSide: 1600, prefix: "posts/inline/", aspects: ["original", "16/9", "4/3", "1/1", "3/4"] },
  /** News cover / card image */
  cover: { label: "รูปหน้าปก", maxSide: 1600, prefix: "posts/covers/", aspects: ["16/9"] },
  /** Photo galleries (larger, for full-screen viewing) */
  gallery: { label: "แกลเลอรี", maxSide: 2048, prefix: "gallery/", aspects: ["original", "4/3", "1/1"] },
  /** School logo: square PNG (transparency kept), also used for app icons */
  logo: { label: "โลโก้", maxSide: 512, prefix: "branding/", aspects: ["1/1"], square: true, png: true },
  /** Wide header picture replacing logo + name (keeps transparency, no crop) */
  headerBrand: { label: "ภาพหัวเว็บ", maxSide: 1200, prefix: "branding/header/", aspects: ["original"], png: true },
  /** Home page banner photo behind the school name */
  hero: { label: "ภาพปกหน้าแรก", maxSide: 2400, prefix: "branding/hero/", aspects: ["16/9", "3/1"] },
  /** Background picture behind a page section (§7.4) */
  sectionBg: { label: "ภาพพื้นหลังส่วนของหน้า", maxSide: 2400, prefix: "sections/bg/", aspects: ["original", "16/9", "21/9", "3/1"] },
  /** Slideshow slide (the slideshow picks one aspect) */
  slide: { label: "ภาพสไลด์", maxSide: 2400, prefix: "slides/", aspects: ["16/9", "21/9", "3/1"] },
  /** Slideshow picture for phones (portrait) */
  slideMobile: { label: "ภาพสไลด์สำหรับมือถือ", maxSide: 1200, prefix: "slides/m/", aspects: ["4/5"] },
  /** Heading picture shown instead of the icon (labels) */
  headingIcon: { label: "ภาพหัวข้อ", maxSide: 256, prefix: "labels/icons/", aspects: ["1/1"], square: true, png: true },
  /** Wide banner behind a heading (labels) */
  headingBanner: { label: "แบนเนอร์หัวข้อ", maxSide: 2000, prefix: "labels/banners/", aspects: ["4/1", "3/1", "16/9"] },
  /** Super admin announcement picture (platform storage, not a school's) */
  announcement: { label: "ภาพประกาศ", maxSide: 1200, prefix: "announcements/", aspects: ["16/9"] },
  /** Central media library cover picture (platform storage) */
  centralMediaCover: { label: "ภาพปกคลังสื่อกลาง", maxSide: 1200, prefix: "medialib/covers/", aspects: ["16/9"] },
  /** E-Service app icon uploaded by a school (square PNG) */
  eServiceIcon: { label: "ไอคอน E-Service", maxSide: 256, prefix: "eservices/icons/", aspects: ["1/1"], square: true, png: true },
  /** Central E-Service app icon uploaded by super admin (platform storage) */
  centralEServiceIcon: { label: "ไอคอน E-Service กลาง", maxSide: 256, prefix: "eservices/central/", aspects: ["1/1"], square: true, png: true },
  /** Reusable Image-Link content block image */
  blockImage: { label: "ภาพบล็อกตกแต่ง", maxSide: 1600, prefix: "blocks/images/", aspects: ["original", "16/9", "4/3", "1/1", "3/1"] },
  /** Platform central content block image uploaded by super admin */
  centralBlockImage: { label: "ภาพบล็อกตกแต่งกลาง", maxSide: 1600, prefix: "central-blocks/images/", aspects: ["original", "16/9", "4/3", "1/1", "3/1"] },
  /** Platform central slideshow image uploaded by super admin */
  centralSlide: { label: "ภาพสไลด์กลาง", maxSide: 2400, prefix: "central-slides/", aspects: ["16/9", "21/9", "3/1"] },
  /** Platform central slideshow mobile image */
  centralSlideMobile: { label: "ภาพสไลด์กลาง (มือถือ)", maxSide: 1200, prefix: "central-slides/m/", aspects: ["4/5"] },
  /** Platform central news cover image */
  centralNewsCover: { label: "ภาพปกข่าวส่วนกลาง", maxSide: 1600, prefix: "central-news/", aspects: ["16/9"] },
  /** Staff / profile photos */
  avatar: { label: "รูปบุคคล", maxSide: 600, prefix: "people/", aspects: ["3/4", "1/1"] },
  /** Student photo — PRIVATE (PDPA §14/§19.7): only via the logged-in photo route, never /media */
  studentPhoto: { label: "รูปนักเรียน", maxSide: 600, prefix: "private/students/", aspects: ["3/4"] },
} as const;

export type ImagePreset = keyof typeof IMAGE_PRESETS;
export type AspectKey = (typeof IMAGE_PRESETS)[ImagePreset]["aspects"][number];

export const ASPECT_LABEL: Record<string, string> = {
  original: "ต้นฉบับ",
  "21/9": "21:9 กว้างพิเศษ",
  "4/5": "4:5 แนวตั้ง (มือถือ)",
  "4/1": "4:1 แถบยาว",
  "3/1": "3:1 แถบกว้าง",
  "16/9": "16:9 แนวนอน",
  "4/3": "4:3",
  "1/1": "1:1 จัตุรัส",
  "3/4": "3:4 แนวตั้ง",
};

export function aspectValue(a: string): number | null {
  if (a === "original") return null;
  const [w, h] = a.split("/").map(Number);
  return w && h ? w / h : null;
}

export function isPreset(v: string): v is ImagePreset {
  return v in IMAGE_PRESETS;
}

/** Crop rectangle as fractions (0–1) of the EXIF-rotated image — independent of resolution. */
export type CropFractions = { x: number; y: number; w: number; h: number };

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const ACCEPT_IMAGES = "image/*,.heic,.heif,.avif";
