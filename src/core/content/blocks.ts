/**
 * Layout blocks for rich content (PLAN §21.4, P3b) — client-safe constants shared by the editor,
 * the sanitizer (doc.ts) and the renderer. All colours come from the school theme + fixed tones
 * with dark-mode pairs (globals.css), never from free input.
 */
import type { IconName } from "@/components/icons/registry";

export const COLUMN_LAYOUTS = {
  "1-1": { label: "2 คอลัมน์เท่ากัน", count: 2 },
  "2-1": { label: "2 คอลัมน์ (ซ้ายกว้าง)", count: 2 },
  "1-2": { label: "2 คอลัมน์ (ขวากว้าง)", count: 2 },
  "1-1-1": { label: "3 คอลัมน์", count: 3 },
} as const;
export type ColumnLayout = keyof typeof COLUMN_LAYOUTS;
export const isColumnLayout = (v: unknown): v is ColumnLayout => typeof v === "string" && v in COLUMN_LAYOUTS;

export const CALLOUT_TONES = {
  info: { label: "ข้อมูล (ฟ้า)", icon: "about" },
  success: { label: "สำเร็จ (เขียว)", icon: "check" },
  warning: { label: "ข้อควรระวัง (เหลือง)", icon: "alert" },
  brand: { label: "สีประจำโรงเรียน", icon: "star" },
} as const satisfies Record<string, { label: string; icon: IconName }>;
export type CalloutTone = keyof typeof CALLOUT_TONES;
export const isCalloutTone = (v: unknown): v is CalloutTone => typeof v === "string" && v in CALLOUT_TONES;

export const SPACER_SIZES = { sm: { label: "เล็ก" }, md: { label: "กลาง" }, lg: { label: "ใหญ่" } } as const;
export type SpacerSize = keyof typeof SPACER_SIZES;
export const isSpacerSize = (v: unknown): v is SpacerSize => typeof v === "string" && v in SPACER_SIZES;

export const BUTTON_STYLES = { solid: { label: "ปุ่มทึบ" }, outline: { label: "ปุ่มเส้นขอบ" } } as const;
export type ButtonStyle = keyof typeof BUTTON_STYLES;
export const isButtonStyle = (v: unknown): v is ButtonStyle => typeof v === "string" && v in BUTTON_STYLES;

export const BLOCK_ALIGNS = ["left", "center", "right"] as const;
export type BlockAlign = (typeof BLOCK_ALIGNS)[number];
export const isBlockAlign = (v: unknown): v is BlockAlign => v === "left" || v === "center" || v === "right";

export const BLOCK_LIMITS = { buttonLabel: 60, cardTitle: 80, cardText: 200 } as const;
