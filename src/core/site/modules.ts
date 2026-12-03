/** Website modules a school can switch on/off. Missing rows mean "default". */
export const MODULES = {
  news: { label: "ข่าวประชาสัมพันธ์", default: true },
  gallery: { label: "แกลเลอรีภาพ / อัลบั้มกิจกรรม", default: true },
  about: { label: "เกี่ยวกับโรงเรียน", default: true },
  contact: { label: "ติดต่อเรา", default: true },
  pwa: { label: "ติดตั้งเป็นแอปบนมือถือ (PWA)", default: true },
  students: { label: "นักเรียน (ทะเบียน นำเข้า DMC และสารสนเทศนักเรียน)", default: false },
  staff: { label: "บุคลากร (ทำเนียบ โครงสร้างการบริหาร ลงทะเบียนครู)", default: false },
} as const;

export type ModuleKey = keyof typeof MODULES;
export const MODULE_KEYS = Object.keys(MODULES) as ModuleKey[];

export function resolveModules(rows: { module: string; enabled: boolean }[]) {
  const result = Object.fromEntries(MODULE_KEYS.map((k) => [k, MODULES[k].default])) as Record<ModuleKey, boolean>;
  for (const r of rows) if (r.module in result) result[r.module as ModuleKey] = r.enabled;
  return result;
}
