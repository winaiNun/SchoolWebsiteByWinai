export const THEMES = {
  classic: { label: "คลาสสิก", description: "แถบหัวสีประจำโรงเรียน มุมเหลี่ยม เป็นทางการ" },
  modern: { label: "โมเดิร์น", description: "พื้นขาว การ์ดมีเงา มุมโค้ง" },
  friendly: { label: "สดใส", description: "พื้นสีอ่อน มุมโค้งมาก เหมาะกับประถม" },
} as const;

export type ThemeKey = keyof typeof THEMES;

export function isTheme(v: string): v is ThemeKey {
  return v in THEMES;
}

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Black or white text, whichever reads better on the given background. */
export function contrastText(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return l > 0.4 ? "#111827" : "#ffffff";
}

/** First Thai consonant (or letter) of a school name, without the "โรงเรียน" prefix. */
export function initialOf(name: string) {
  const n = name.replace(/^โรงเรียน/, "").trim();
  return n.match(/[ก-ฮA-Za-z0-9]/)?.[0] ?? "ร";
}
