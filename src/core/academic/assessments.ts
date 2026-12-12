/**
 * Client-safe OBEC 2551/2560 (RTW + 8 Desirable Traits) and Primary 2568 Competency-Based Curriculum (CBEC) metadata & helpers.
 */

export const OBEC_QUALITY_LEVELS = {
  0: { label: "ไม่ผ่าน", short: "0", cls: "bg-red-100 text-red-800 border-red-300 dark:bg-red-950 dark:text-red-300 dark:border-red-800" },
  1: { label: "ผ่าน", short: "1", cls: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800" },
  2: { label: "ดี", short: "2", cls: "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950 dark:text-sky-300 dark:border-sky-800" },
  3: { label: "ดีเยี่ยม", short: "3", cls: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800" },
} as const;
export type ObecQualityLevel = 0 | 1 | 2 | 3;

export const DESIRABLE_TRAITS_8 = [
  { key: "t1", short: "1.รักชาติฯ", label: "1. รักชาติ ศาสน์ กษัตริย์" },
  { key: "t2", short: "2.ซื่อสัตย์", label: "2. ซื่อสัตย์สุจริต" },
  { key: "t3", short: "3.มีวินัย", label: "3. มีวินัย" },
  { key: "t4", short: "4.ใฝ่เรียนรู้", label: "4. ใฝ่เรียนรู้" },
  { key: "t5", short: "5.พอเพียง", label: "5. อยู่อย่างพอเพียง" },
  { key: "t6", short: "6.มุ่งมั่นฯ", label: "6. มุ่งมั่นในการทำงาน" },
  { key: "t7", short: "7.รักความเป็นไทย", label: "7. รักความเป็นไทย" },
  { key: "t8", short: "8.จิตสาธารณะ", label: "8. มีจิตสาธารณะ" },
] as const;
export type TraitKey = (typeof DESIRABLE_TRAITS_8)[number]["key"];

/** Primary Competency-Based Curriculum 2568 (6 Core Competencies, 4 Proficiency Levels) */
export const COMPETENCY_LEVELS_2568 = {
  1: { label: "เริ่มต้นพัฒนา", short: "1", cls: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800" },
  2: { label: "กำลังพัฒนา", short: "2", cls: "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950 dark:text-sky-300 dark:border-sky-800" },
  3: { label: "สามารถ", short: "3", cls: "bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-800" },
  4: { label: "เชี่ยวชาญ", short: "4", cls: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800" },
} as const;
export type CompetencyLevel = 1 | 2 | 3 | 4;

export const COMPETENCIES_2568 = [
  { key: "self", short: "จัดการตนเอง", label: "1. การจัดการตนเอง" },
  { key: "comm", short: "การสื่อสาร", label: "2. การสื่อสาร" },
  { key: "team", short: "ทำงานเป็นทีม", label: "3. การรวมพลังทำงานเป็นทีม" },
  { key: "think", short: "คิดขั้นสูง", label: "4. การคิดขั้นสูง" },
  { key: "citizen", short: "พลเมืองเข้มแข็ง", label: "5. การเป็นพลเมืองที่เข้มแข็ง" },
  { key: "sustain", short: "อยู่กับธรรมชาติฯ", label: "6. การอยู่ร่วมกับธรรมชาติและวิทยาการอย่างยั่งยืน" },
] as const;
export type CompetencyKey = (typeof COMPETENCIES_2568)[number]["key"];

export type CourseAssessmentData = {
  /** OBEC 2551: Reading, Analytical Thinking & Writing (0..3) */
  rtw?: ObecQualityLevel | null;
  /** OBEC 2551: 8 Desirable Traits (0..3) */
  traits?: Partial<Record<TraitKey, ObecQualityLevel | null>>;
  /** OBEC 2551: Mode/summary of 8 traits (0..3) */
  traitsSummary?: ObecQualityLevel | null;
  /** Primary 2568: 6 Core Competencies (1..4) */
  competencies?: Partial<Record<CompetencyKey, CompetencyLevel | null>>;
  /** Primary 2568: Overall competency level (1..4) */
  competencySummary?: CompetencyLevel | null;
  /** Primary 2568: Narrative feedback */
  narrative?: string | null;
};

export function normalizeCourseAssessment(raw: unknown): CourseAssessmentData {
  if (!raw || typeof raw !== "object") return {};
  const o = raw as Record<string, unknown>;
  // null / "" must stay empty — Number(null) is 0, which would turn a cleared cell into "0 (ไม่ผ่าน)"
  const asQ = (v: unknown): ObecQualityLevel | null => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 && n <= 3 ? (n as ObecQualityLevel) : null;
  };
  const asC = (v: unknown): CompetencyLevel | null => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 4 ? (n as CompetencyLevel) : null;
  };

  const traits: Partial<Record<TraitKey, ObecQualityLevel | null>> = {};
  if (o.traits && typeof o.traits === "object") {
    for (const t of DESIRABLE_TRAITS_8) {
      const q = asQ((o.traits as Record<string, unknown>)[t.key]);
      if (q !== null) traits[t.key] = q;
    }
  }
  const competencies: Partial<Record<CompetencyKey, CompetencyLevel | null>> = {};
  if (o.competencies && typeof o.competencies === "object") {
    for (const c of COMPETENCIES_2568) {
      const lv = asC((o.competencies as Record<string, unknown>)[c.key]);
      if (lv !== null) competencies[c.key] = lv;
    }
  }

  return {
    rtw: asQ(o.rtw),
    traits,
    traitsSummary: asQ(o.traitsSummary) ?? computeModeLevel(Object.values(traits).filter((x): x is ObecQualityLevel => x !== null)),
    competencies,
    competencySummary:
      asC(o.competencySummary) ?? computeModeLevel(Object.values(competencies).filter((x): x is CompetencyLevel => x !== null)),
    narrative: typeof o.narrative === "string" && o.narrative.trim() ? o.narrative.trim().slice(0, 400) : null,
  };
}

/** OBEC Mode (ฐานนิยม) summary: pick the most frequent level; on ties, pick the higher level per OBEC guideline. */
export function computeModeLevel<T extends number>(values: T[]): T | null {
  if (values.length === 0) return null;
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let bestVal = values[0];
  let bestCnt = -1;
  for (const [val, cnt] of counts.entries()) {
    if (cnt > bestCnt || (cnt === bestCnt && val > bestVal)) {
      bestCnt = cnt;
      bestVal = val;
    }
  }
  return bestVal;
}
