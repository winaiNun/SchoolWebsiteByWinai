/**
 * Client-safe metadata & types for Public Q&A / FAQ.
 */
export const FAQ_DEFAULT_CATEGORIES = [
  "ทั่วไป",
  "การรับสมัคร",
  "วิชาการ",
  "กิจกรรม",
  "บริการออนไลน์",
  "การติดต่อ",
] as const;

export type FaqStatus = "PUBLISHED" | "PENDING" | "HIDDEN";

export type PublicFaqItem = {
  id: string;
  category: string;
  question: string;
  answer: string;
  askedByName: string | null;
  pinned: boolean;
  fromDistrict: boolean;
};
