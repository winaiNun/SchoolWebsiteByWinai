/**
 * Official School / Organization Orders metadata & Thai numeral helpers (client-safe).
 */

export const ORDER_CATEGORIES = [
  "บริหารทั่วไป",
  "วิชาการ",
  "บริหารงานบุคคล",
  "งบประมาณ",
  "กิจการนักเรียน",
  "อื่น ๆ",
] as const;

export const ORDER_NUMERAL_MODES = {
  INHERIT: { label: "ตามค่าเริ่มต้นของโรงเรียน" },
  THAI: { label: "แสดงเป็นเลขไทย (๑๒๓)" },
  ARABIC: { label: "แสดงเป็นเลขอารบิก (123)" },
} as const;
export type OrderNumeralMode = keyof typeof ORDER_NUMERAL_MODES;
export const isOrderNumeralMode = (v: unknown): v is OrderNumeralMode => typeof v === "string" && v in ORDER_NUMERAL_MODES;

export const ORDER_FILE_KEY = /^orders\/[0-9a-f-]{36}\.pdf$/;
export const SHARED_ORDER_FILE_KEY = /^school:[a-z0-9-]+:orders\/[0-9a-f-]{36}\.pdf$/i;

export function resolveOrderFileUrl(fileKey: string | null | undefined, schoolCode?: string): string | null {
  const k = (fileKey ?? "").trim();
  if (!k) return null;
  const m = k.match(/^school:([a-z0-9-]+):(orders\/[0-9a-f-]{36}\.pdf)$/i);
  if (m) return `/${m[1]}/media/${m[2]}`;
  if (schoolCode) return `/${schoolCode}/media/${k}`;
  return null;
}

/** Modules that a SCHOOL_ADMIN can delegate to a TEACHER / staff member. */
export const DELEGATABLE_MODULES = {
  orders: { label: "จัดการคำสั่งโรงเรียน", description: "เพิ่ม แก้ไข ลบ และอัปโหลดไฟล์คำสั่งแทนแอดมินได้" },
} as const;
export type DelegatableModule = keyof typeof DELEGATABLE_MODULES;
export const isDelegatableModule = (v: unknown): v is DelegatableModule => typeof v === "string" && v in DELEGATABLE_MODULES;

const TH_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];
const TH_MONTHS_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** Convert Arabic digits 0-9 to Thai digits ๐-๙. */
export function toThaiDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => TH_DIGITS[Number(d)] ?? d);
}

/** Convert Thai digits ๐-๙ to Arabic digits 0-9 (for consistent search & storage). */
export function toArabicDigits(input: string): string {
  return input.replace(/[๐-๙]/g, (ch) => String(ch.charCodeAt(0) - 0x0e50));
}

/** Format an ISO "YYYY-MM-DD" date string in Thai Buddhist Era, optionally using Thai numerals. */
export function formatOrderDate(isoDate: string, useThaiNumerals: boolean): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  const yearBE = Number(m[1]) + 543;
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const text = `${day} ${TH_MONTHS_SHORT[monthIdx] ?? m[2]} ${yearBE}`;
  return useThaiNumerals ? toThaiDigits(text) : text;
}

/** Resolve whether an order should display Thai numerals given its mode and the school default. */
export function shouldUseThaiNumerals(mode: string, schoolDefault: boolean): boolean {
  if (mode === "THAI") return true;
  if (mode === "ARABIC") return false;
  return schoolDefault;
}

/** Validate an external/Google Drive URL for an order. */
export function normalizeOrderUrl(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s || s.length > 600) return null;
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(s)) return null;
  return s;
}

/** Natural sort comparator for Thai order numbers like "9/2569" < "12/2569". */
const naturalCollator = new Intl.Collator("th", { numeric: true, sensitivity: "base" });
export function compareOrderNumber(a: string, b: string): number {
  return naturalCollator.compare(toArabicDigits(a), toArabicDigits(b));
}

export type PublicOrderItem = {
  id: string;
  orderNumber: string;
  orderYear: number;
  orderDate: string; // YYYY-MM-DD
  title: string;
  category: string;
  docUrl: string;
  docKind: "drive" | "pdf";
  fileName: string | null;
  note: string | null;
  useThaiNumerals: boolean;
  viewCount: number;
};
