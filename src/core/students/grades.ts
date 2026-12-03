/** Grade levels (Thai basic education) — client-safe. Keys are stored in classrooms.grade / snapshots.grade. */
export const GRADE_LEVELS = {
  K1: { label: "อ.1", full: "อนุบาล 1", stage: "kindergarten", order: 1 },
  K2: { label: "อ.2", full: "อนุบาล 2", stage: "kindergarten", order: 2 },
  K3: { label: "อ.3", full: "อนุบาล 3", stage: "kindergarten", order: 3 },
  P1: { label: "ป.1", full: "ประถมศึกษาปีที่ 1", stage: "primary", order: 4 },
  P2: { label: "ป.2", full: "ประถมศึกษาปีที่ 2", stage: "primary", order: 5 },
  P3: { label: "ป.3", full: "ประถมศึกษาปีที่ 3", stage: "primary", order: 6 },
  P4: { label: "ป.4", full: "ประถมศึกษาปีที่ 4", stage: "primary", order: 7 },
  P5: { label: "ป.5", full: "ประถมศึกษาปีที่ 5", stage: "primary", order: 8 },
  P6: { label: "ป.6", full: "ประถมศึกษาปีที่ 6", stage: "primary", order: 9 },
  M1: { label: "ม.1", full: "มัธยมศึกษาปีที่ 1", stage: "lowerSecondary", order: 10 },
  M2: { label: "ม.2", full: "มัธยมศึกษาปีที่ 2", stage: "lowerSecondary", order: 11 },
  M3: { label: "ม.3", full: "มัธยมศึกษาปีที่ 3", stage: "lowerSecondary", order: 12 },
  M4: { label: "ม.4", full: "มัธยมศึกษาปีที่ 4", stage: "upperSecondary", order: 13 },
  M5: { label: "ม.5", full: "มัธยมศึกษาปีที่ 5", stage: "upperSecondary", order: 14 },
  M6: { label: "ม.6", full: "มัธยมศึกษาปีที่ 6", stage: "upperSecondary", order: 15 },
} as const;

export type GradeKey = keyof typeof GRADE_LEVELS;
export const GRADE_KEYS = Object.keys(GRADE_LEVELS) as GradeKey[];
export const isGrade = (v: string): v is GradeKey => v in GRADE_LEVELS;

const PREFIX: Record<string, string> = { "อ.": "K", "ป.": "P", "ม.": "M" };

/** "ม.1" / "ม. 1" / "ป.6" → "M1" (null when unreadable). */
export function parseGrade(v: unknown): GradeKey | null {
  const m = String(v ?? "").replace(/\s+/g, "").match(/^(อ\.|ป\.|ม\.)([1-6])$/);
  if (!m) return null;
  const key = `${PREFIX[m[1]]}${m[2]}`;
  return isGrade(key) ? key : null;
}

/** First grade of a stage: a new student here is "new", elsewhere "transferred in". */
export const ENTRY_GRADES: GradeKey[] = ["K1", "P1", "M1", "M4"];

export const gradeLabel = (g: string) => (isGrade(g) ? GRADE_LEVELS[g].label : g);
export const classLabel = (g: string, room: number) => `${gradeLabel(g)}/${room}`;
export const byGrade = (a: string, b: string) => (isGrade(a) && isGrade(b) ? GRADE_LEVELS[a].order - GRADE_LEVELS[b].order : a.localeCompare(b));
