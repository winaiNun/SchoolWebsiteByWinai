/**
 * Academic Division constants & metadata (client-safe).
 * Supports Early Childhood, Primary (Annual/Hours), Secondary (Semester/Credits), and Custom stages.
 */

export const ACADEMIC_FEATURE_KEYS = [
  "academic",
  "academic_curriculum",
  "academic_timetable",
  "academic_registry",
  "academic_attendance",
  "academic_grading",
] as const;

export type AcademicFeatureKey = (typeof ACADEMIC_FEATURE_KEYS)[number];
export type AcademicSubFeatureKey = Exclude<AcademicFeatureKey, "academic">;

export const ACADEMIC_ENTITLEMENT_META: Record<
  AcademicFeatureKey,
  { label: string; shortLabel: string; description: string; ready: boolean }
> = {
  academic: {
    label: "ฝ่ายบริหารวิชาการครบชุด (ทุกงานย่อย)",
    shortLabel: "วิชาการครบชุด",
    description: "ปลดล็อกทั้ง 5 งาน: หลักสูตร, ตารางเรียน-สอน, ทะเบียน/ประวัติข้ามปี, เช็คชื่อ และวัดผล ปพ.",
    ready: true,
  },
  academic_curriculum: {
    label: "วิชาการ: งานหลักสูตรและรายวิชา",
    shortLabel: "งานหลักสูตร",
    description: "แผนการเรียน, คลังรายวิชา (นำเข้า สพฐ.), เปิดสอนรายห้องและมอบหมายครูผู้สอน",
    ready: true,
  },
  academic_timetable: {
    label: "วิชาการ: งานจัดตารางเรียน–ตารางสอน",
    shortLabel: "ตารางเรียน-สอน",
    description: "โครงสร้างคาบเรียนแยกช่วงชั้น, จัดตารางกริดพร้อมตรวจชนครู/ห้องอัตโนมัติ และพิมพ์ตาราง",
    ready: true,
  },
  academic_registry: {
    label: "วิชาการ: งานทะเบียนและลงทะเบียนเรียน",
    shortLabel: "งานทะเบียน/ลงทะเบียนเรียน",
    description: "สร้างปีการศึกษา, เลื่อนชั้น, ลงทะเบียนเรียนทั้งห้องในคลิกเดียว และตรวจความพร้อม GPAX",
    ready: true,
  },
  academic_attendance: {
    label: "วิชาการ: งานเช็คชื่อและเวลาเรียน",
    shortLabel: "งานเช็คชื่อ (มส.)",
    description: "เช็คชื่อรายวัน/รายคาบ, สรุป % เวลาเรียน และเตือนสิทธิ์สอบ มส (< 80%) อัตโนมัติ",
    ready: true,
  },
  academic_grading: {
    label: "วิชาการ: งานวัดผลและสมุดบันทึก ปพ.5",
    shortLabel: "งานวัดผล / ปพ.5",
    description: "กรอกคะแนนเก็บ–กลางภาค–ปลายภาค, ตัดเกรด สพฐ. 0–4 / ร / มส / ผ / มผ อัตโนมัติ",
    ready: true,
  },
};

export const isAcademicFeatureKey = (k: string): k is AcademicFeatureKey =>
  (ACADEMIC_FEATURE_KEYS as readonly string[]).includes(k);

export const EDUCATION_STAGES = {
  EARLY_CHILDHOOD: {
    label: "ปฐมวัย (อนุบาล)",
    defaultCycle: "EARLY_CHILDHOOD" as const,
    defaultUnit: "NONE" as const,
  },
  PRIMARY: {
    label: "ประถมศึกษา (ป.1–ป.6)",
    defaultCycle: "ANNUAL" as const,
    defaultUnit: "HOURS" as const,
  },
  LOWER_SECONDARY: {
    label: "มัธยมศึกษาตอนต้น (ม.1–ม.3)",
    defaultCycle: "SEMESTER" as const,
    defaultUnit: "CREDITS" as const,
  },
  UPPER_SECONDARY: {
    label: "มัธยมศึกษาตอนปลาย (ม.4–ม.6)",
    defaultCycle: "SEMESTER" as const,
    defaultUnit: "CREDITS" as const,
  },
  OTHER: {
    label: "อื่น ๆ / ปรับแต่งเอง (ปวช./กศน./พิเศษ)",
    defaultCycle: "CUSTOM" as const,
    defaultUnit: "CREDITS" as const,
  },
} as const;

export type EducationStageKey = keyof typeof EDUCATION_STAGES;
export const EDUCATION_STAGE_KEYS = Object.keys(EDUCATION_STAGES) as EducationStageKey[];

export const GRADING_CYCLES = {
  ANNUAL: "รายปีการศึกษา (ประถม)",
  SEMESTER: "รายภาคเรียน (มัธยม)",
  EARLY_CHILDHOOD: "ประเมินพัฒนาการ 4 ด้าน (ปฐมวัย)",
  CUSTOM: "กำหนดเอง",
} as const;
export type GradingCycleKey = keyof typeof GRADING_CYCLES;

export const CREDIT_UNITS = {
  HOURS: "ชั่วโมง/ปี",
  CREDITS: "หน่วยกิต",
  NONE: "ไม่นับหน่วยกิต",
} as const;
export type CreditUnitKey = keyof typeof CREDIT_UNITS;

export const SUBJECT_GROUPS = {
  THAI: { label: "ภาษาไทย", short: "ไทย", badge: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300" },
  MATH: { label: "คณิตศาสตร์", short: "คณิต", badge: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300" },
  SCIENCE: { label: "วิทยาศาสตร์และเทคโนโลยี", short: "วิทย์ฯ", badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300" },
  SOCIAL: { label: "สังคมศึกษา ศาสนา และวัฒนธรรม", short: "สังคม", badge: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300" },
  HEALTH_PE: { label: "สุขศึกษาและพลศึกษา", short: "สุขฯ/พละ", badge: "bg-lime-100 text-lime-800 dark:bg-lime-950/60 dark:text-lime-300" },
  ART: { label: "ศิลปะ", short: "ศิลปะ", badge: "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950/60 dark:text-fuchsia-300" },
  CAREER: { label: "การงานอาชีพ", short: "การงาน", badge: "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300" },
  FOREIGN_LANG: { label: "ภาษาต่างประเทศ", short: "ภาษาฯ", badge: "bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300" },
  ACTIVITY: { label: "กิจกรรมพัฒนาผู้เรียน", short: "กิจกรรม", badge: "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300" },
  EARLY_CHILDHOOD: { label: "ประสบการณ์สำคัญ (ปฐมวัย)", short: "ปฐมวัย", badge: "bg-pink-100 text-pink-800 dark:bg-pink-950/60 dark:text-pink-300" },
  OTHER: { label: "อื่น ๆ / วิชาเลือกเฉพาะทาง", short: "อื่น ๆ", badge: "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300" },
} as const;
export type SubjectGroupKey = keyof typeof SUBJECT_GROUPS;
export const SUBJECT_GROUP_KEYS = Object.keys(SUBJECT_GROUPS) as SubjectGroupKey[];

export const SUBJECT_KINDS = {
  CORE: "รายวิชาพื้นฐาน",
  ELECTIVE: "รายวิชาเพิ่มเติม",
  ACTIVITY: "กิจกรรมพัฒนาผู้เรียน",
} as const;
export type SubjectKindKey = keyof typeof SUBJECT_KINDS;

export const DAYS_OF_WEEK = [
  { day: 1, label: "จันทร์", short: "จ." },
  { day: 2, label: "อังคาร", short: "อ." },
  { day: 3, label: "พุธ", short: "พ." },
  { day: 4, label: "พฤหัสบดี", short: "พฤ." },
  { day: 5, label: "ศุกร์", short: "ศ." },
  { day: 6, label: "เสาร์", short: "ส." },
] as const;

export const TERM_NUMBER_LABELS: Record<number, string> = {
  0: "ตลอดปีการศึกษา (รายปี)",
  1: "ภาคเรียนที่ 1",
  2: "ภาคเรียนที่ 2",
};

export const ROOM_TYPES = {
  CLASSROOM: "ห้องเรียนปกติ",
  LAB_SCI: "ห้องปฏิบัติการวิทยาศาสตร์",
  LAB_COM: "ห้องคอมพิวเตอร์",
  ART_MUSIC: "ห้องศิลปะ / ดนตรี",
  GYM: "โรงยิม / สนามกีฬา",
  AUDITORIUM: "หอประชุม / ลานกิจกรรม",
  OTHER: "ห้องพิเศษอื่น ๆ",
} as const;
export type RoomTypeKey = keyof typeof ROOM_TYPES;
export const ROOM_TYPE_KEYS = Object.keys(ROOM_TYPES) as RoomTypeKey[];

export const PREFERRED_TIMES = {
  ANY: "ช่วงใดก็ได้",
  MORNING: "เน้นช่วงเช้า (ลงบ่ายได้แต่เลี่ยงคาบท้าย)",
  AFTERNOON: "เน้นช่วงบ่าย (หลังพักเที่ยง)",
} as const;
export type PreferredTimeKey = keyof typeof PREFERRED_TIMES;

/** Preset period-split patterns for common weekly period counts (1 chunk per day, consecutive within day). */
export function getBlockPatternPresets(periodsPerWeek: number): { value: string; label: string }[] {
  const n = Math.max(1, Math.min(12, Math.floor(periodsPerWeek || 1)));
  const map: Record<number, { value: string; label: string }[]> = {
    1: [{ value: "1", label: "1 (คาบเดี่ยว)" }],
    2: [
      { value: "1+1", label: "1+1 (แยก 2 วัน)" },
      { value: "2", label: "2 (คาบคู่ติดกัน)" },
    ],
    3: [
      { value: "1+1+1", label: "1+1+1 (แยก 3 วัน)" },
      { value: "2+1", label: "2+1 (คู่ 1 วัน + เดี่ยว 1 วัน)" },
      { value: "3", label: "3 (3 คาบติด)" },
    ],
    4: [
      { value: "2+2", label: "2+2 (คู่ 2 วัน คนละวัน)" },
      { value: "1+1+1+1", label: "1+1+1+1 (แยก 4 วัน)" },
      { value: "2+1+1", label: "2+1+1 (คู่ 1 + เดี่ยว 2)" },
      { value: "3+1", label: "3+1 (ปฏิบัติ 3 + เดี่ยว 1)" },
      { value: "4", label: "4 (4 คาบติดเฉพาะสาขา)" },
    ],
    5: [
      { value: "1+1+1+1+1", label: "1+1+1+1+1 (วันละ 1 คาบ)" },
      { value: "2+2+1", label: "2+2+1 (คู่ 2 วัน + เดี่ยว 1)" },
      { value: "2+1+1+1", label: "2+1+1+1" },
      { value: "3+2", label: "3+2 (ปฏิบัติ 3 + คู่ 2)" },
    ],
    6: [
      { value: "2+2+2", label: "2+2+2 (คู่ 3 วัน)" },
      { value: "2+2+1+1", label: "2+2+1+1" },
      { value: "3+3", label: "3+3 (3 คาบติด 2 วัน)" },
      { value: "3+2+1", label: "3+2+1" },
    ],
  };
  if (map[n]) return map[n];
  return [
    { value: Array(n).fill("1").join("+"), label: `${Array(n).fill("1").join("+")} (แยกวันละ 1)` },
    ...(n % 2 === 0 ? [{ value: Array(n / 2).fill("2").join("+"), label: `${Array(n / 2).fill("2").join("+")} (คาบคู่)` }] : []),
  ];
}

/** Normalize user input like "2+2", "3, 1", "4" into canonical "2+2" or null if invalid. */
export function normalizeBlockPattern(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const parts = raw
    .trim()
    .split(/[+,\-\s/]+/)
    .map((s) => Number.parseInt(s, 10))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 8);
  if (parts.length === 0) return null;
  return parts.join("+");
}

/** Resolve a subject's blockPattern (or legacy blockSize) into concrete daily chunk sizes summing to remainingPeriods. */
export function resolveBlockChunks(
  blockPattern: string | null | undefined,
  remainingPeriods: number,
  fallbackBlockSize = 1,
): number[] {
  if (remainingPeriods <= 0) return [];
  const norm = normalizeBlockPattern(blockPattern);
  if (norm) {
    const parsed = norm.split("+").map(Number);
    const sum = parsed.reduce((a, b) => a + b, 0);
    if (sum === remainingPeriods) return parsed;
    // If partially scheduled (e.g. locked slots took some periods), consume chunks up to remainingPeriods
    const out: number[] = [];
    let left = remainingPeriods;
    for (const chunk of parsed) {
      if (left <= 0) break;
      const take = Math.min(chunk, left);
      out.push(take);
      left -= take;
    }
    while (left > 0) {
      out.push(1);
      left--;
    }
    return out;
  }

  const out: number[] = [];
  let left = remainingPeriods;
  const useDouble = fallbackBlockSize >= 2 && left >= 2;
  if (useDouble) {
    while (left >= 2) {
      out.push(2);
      left -= 2;
    }
  }
  while (left > 0) {
    out.push(1);
    left -= 1;
  }
  return out;
}

export const BELL_TEMPLATES = {
  PRIMARY_6: {
    name: "ตารางคาบเรียนระดับประถมศึกษา (6 คาบ/วัน)",
    stage: "PRIMARY" as EducationStageKey,
    days: [1, 2, 3, 4, 5],
    periods: [
      { periodNo: 1, label: "คาบที่ 1", startTime: "08:30", endTime: "09:30", isBreak: false },
      { periodNo: 2, label: "คาบที่ 2", startTime: "09:30", endTime: "10:30", isBreak: false },
      { periodNo: 3, label: "คาบที่ 3", startTime: "10:30", endTime: "11:30", isBreak: false },
      { periodNo: 4, label: "พักกลางวัน", startTime: "11:30", endTime: "12:30", isBreak: true },
      { periodNo: 5, label: "คาบที่ 4", startTime: "12:30", endTime: "13:30", isBreak: false },
      { periodNo: 6, label: "คาบที่ 5", startTime: "13:30", endTime: "14:30", isBreak: false },
      { periodNo: 7, label: "คาบที่ 6", startTime: "14:30", endTime: "15:30", isBreak: false },
    ],
  },
  SECONDARY_8: {
    name: "ตารางคาบเรียนระดับมัธยมศึกษา (8 คาบ/วัน)",
    stage: "LOWER_SECONDARY" as EducationStageKey,
    days: [1, 2, 3, 4, 5],
    periods: [
      { periodNo: 1, label: "คาบที่ 1", startTime: "08:30", endTime: "09:20", isBreak: false },
      { periodNo: 2, label: "คาบที่ 2", startTime: "09:20", endTime: "10:10", isBreak: false },
      { periodNo: 3, label: "คาบที่ 3", startTime: "10:10", endTime: "11:00", isBreak: false },
      { periodNo: 4, label: "คาบที่ 4", startTime: "11:00", endTime: "11:50", isBreak: false },
      { periodNo: 5, label: "พักกลางวัน", startTime: "11:50", endTime: "12:40", isBreak: true },
      { periodNo: 6, label: "คาบที่ 5", startTime: "12:40", endTime: "13:30", isBreak: false },
      { periodNo: 7, label: "คาบที่ 6", startTime: "13:30", endTime: "14:20", isBreak: false },
      { periodNo: 8, label: "คาบที่ 7", startTime: "14:20", endTime: "15:10", isBreak: false },
      { periodNo: 9, label: "คาบที่ 8", startTime: "15:10", endTime: "16:00", isBreak: false },
    ],
  },
} as const;
