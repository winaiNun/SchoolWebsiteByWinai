/** Fonts a school can pick (Google Fonts with Thai support). Client-safe. */
export const FONTS = {
  sarabun: { label: "Sarabun (สารบรรณ)", description: "ค่าเริ่มต้น อ่านง่าย เป็นทางการ ใกล้เคียงหนังสือราชการ" },
  prompt: { label: "Prompt", description: "ทันสมัย หัวกลม เหมาะกับเว็บทั่วไป" },
  kanit: { label: "Kanit", description: "หนา ชัด โดดเด่น เหมาะกับหัวข้อ" },
  noto: { label: "Noto Sans Thai", description: "เรียบ สะอาด อ่านง่ายทุกขนาด" },
  plex: { label: "IBM Plex Sans Thai", description: "เรียบหรู ดูเป็นมืออาชีพ" },
} as const;

export type FontKey = keyof typeof FONTS;
export const DEFAULT_FONT: FontKey = "sarabun";

export function isFont(v: string): v is FontKey {
  return v in FONTS;
}
