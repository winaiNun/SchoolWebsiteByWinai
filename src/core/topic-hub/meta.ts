/**
 * Topic Hub / Evidence Board metadata (client-safe).
 * Supports 3 admin-configurable modes: LINK_LIST, IMAGE_LINK (banner/grid + recommended sizes), GDRIVE_FOLDER.
 */
import type { IconName } from "@/components/icons/registry";
import type { ImagePreset } from "@/core/media/presets";

export const TOPIC_ITEM_MODES = {
  LINK_LIST: { label: "ชื่อ + ลิงก์ (ภายใน / ภายนอก)", icon: "link" as IconName, hint: "ใส่ชื่อรายการและลิงก์เว็บหรือหน้าในโรงเรียน" },
  IMAGE_LINK: { label: "ภาพลิงก์ / ป้ายแบนเนอร์", icon: "gallery" as IconName, hint: "อัปโหลดภาพป้ายพร้อมลิงก์ปลายทางตามขนาดที่กำหนด" },
  GDRIVE_FOLDER: { label: "โฟลเดอร์ Google Drive", icon: "folder" as IconName, hint: "วางลิงก์โฟลเดอร์ Drive ที่แชร์สาธารณะ เพื่อแสดงไฟล์และภาพตัวอย่าง" },
} as const;
export type TopicItemModeKey = keyof typeof TOPIC_ITEM_MODES;
export const isTopicItemMode = (v: string): v is TopicItemModeKey => v in TOPIC_ITEM_MODES;

export const TOPIC_IMAGE_LAYOUTS = {
  BANNER_SINGLE: { label: "ป้ายแถวเดียว (เต็มความกว้าง)", gridClass: "grid-cols-1" },
  GRID_2: { label: "2 คอลัมน์ (หลายแถว)", gridClass: "grid-cols-1 sm:grid-cols-2" },
  GRID_3: { label: "3 คอลัมน์ (หลายแถว)", gridClass: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" },
  GRID_4: { label: "4 คอลัมน์ (หลายแถว)", gridClass: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" },
} as const;
export type TopicImageLayoutKey = keyof typeof TOPIC_IMAGE_LAYOUTS;
export const isTopicImageLayout = (v: string): v is TopicImageLayoutKey => v in TOPIC_IMAGE_LAYOUTS;

export const TOPIC_IMAGE_ASPECTS = {
  RATIO_4_1: { label: "4:1 ป้ายแถบยาว", recommended: "1200 × 300 px (4:1)", css: "aspect-[4/1]", preset: "headingBanner" as ImagePreset },
  RATIO_3_1: { label: "3:1 ป้ายแถบกว้าง", recommended: "1200 × 400 px (3:1)", css: "aspect-[3/1]", preset: "headingBanner" as ImagePreset },
  RATIO_16_9: { label: "16:9 แนวนอนมาตรฐาน", recommended: "1200 × 675 px (16:9)", css: "aspect-video", preset: "cover" as ImagePreset },
  RATIO_4_3: { label: "4:3 การ์ดภาพ", recommended: "800 × 600 px (4:3)", css: "aspect-[4/3]", preset: "cover" as ImagePreset },
  RATIO_1_1: { label: "1:1 จัตุรัส", recommended: "600 × 600 px (1:1)", css: "aspect-square", preset: "cover" as ImagePreset },
} as const;
export type TopicImageAspectKey = keyof typeof TOPIC_IMAGE_ASPECTS;
export const isTopicImageAspect = (v: string): v is TopicImageAspectKey => v in TOPIC_IMAGE_ASPECTS;

export const TOPIC_LIST_VIEWS = {
  CARDS: { label: "การ์ด" },
  ROWS: { label: "แถวรายการ" },
} as const;
export type TopicListViewKey = keyof typeof TOPIC_LIST_VIEWS;
export const isTopicListView = (v: string): v is TopicListViewKey => v in TOPIC_LIST_VIEWS;

export const BOARD_SLUG_RE = /^[a-z0-9][a-z0-9-]{1,79}$/;
