/** School location/affiliation choices (PLAN §18.2). Shared by server and client — no DB here. */

export const AFFILIATIONS = {
  OBEC: "สพฐ.",
  LOCAL_GOV: "อปท.",
  PRIVATE: "เอกชน (สช.)",
  BPP: "ตชด.",
  OTHER: "อื่น ๆ",
} as const;
export type Affiliation = keyof typeof AFFILIATIONS;

export const SCHOOL_SIZES = {
  SMALL: "เล็ก (≤ 120 คน)",
  MEDIUM: "กลาง (121–719 คน)",
  LARGE: "ใหญ่ (720–1,679 คน)",
  XLARGE: "ใหญ่พิเศษ (≥ 1,680 คน)",
} as const;
export type SchoolSizeKey = keyof typeof SCHOOL_SIZES;

export const SCHOOL_LEVELS = {
  kindergarten: "อนุบาล",
  primary: "ประถมศึกษา",
  lowerSecondary: "มัธยมศึกษาตอนต้น",
  upperSecondary: "มัธยมศึกษาตอนปลาย",
  vocational: "อาชีวศึกษา",
} as const;
export type SchoolLevel = keyof typeof SCHOOL_LEVELS;

export const AREA_KINDS = { PRIMARY: "สพป.", SECONDARY: "สพม.", OTHER: "อื่น ๆ" } as const;
export type AreaKind = keyof typeof AREA_KINDS;

export const isAffiliation = (v: unknown): v is Affiliation => typeof v === "string" && v in AFFILIATIONS;
export const isSchoolSize = (v: unknown): v is SchoolSizeKey => typeof v === "string" && v in SCHOOL_SIZES;
export const isSchoolLevel = (v: unknown): v is SchoolLevel => typeof v === "string" && v in SCHOOL_LEVELS;
export const isAreaKind = (v: unknown): v is AreaKind => typeof v === "string" && v in AREA_KINDS;

/**
 * "15.2470, 102.2629" (copied from Google Maps) → numbers. Thailand only: lat 5–21, lng 97–106.
 * Returns null for empty input, "invalid" for anything unparseable/outside Thailand.
 */
export function parseLatLng(input: string): { lat: number; lng: number } | null | "invalid" {
  const s = input.trim();
  if (!s) return null;
  const m = s.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return "invalid";
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (lat < 5 || lat > 21 || lng < 97 || lng > 106) return "invalid";
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}
