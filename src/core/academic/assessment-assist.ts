/**
 * ตัวช่วยประเมินคุณลักษณะ / อ่าน·คิด·เขียน / สมรรถนะ (client-safe).
 * Settings live in SchoolSettings.academicDocConfig.assist and are switched on/off by the
 * academic admin (งานวัดผล). Every helper is only a suggestion: it fills EMPTY cells, shows a
 * warning, and the teacher reviews before saving (OBEC: traits are assessed separately from grades).
 */
import {
  COMPETENCIES_2568,
  computeModeLevel,
  DESIRABLE_TRAITS_8,
  type CompetencyKey,
  type CompetencyLevel,
  type CourseAssessmentData,
  type ObecQualityLevel,
  type TraitKey,
} from "./assessments";

export type AttendanceRule = { enabled: boolean; traits: TraitKey[]; level: ObecQualityLevel };

export type AssessmentAssistConfig = {
  /** A. show grade / total / attendance / late next to each student (read-only) */
  showContext: boolean;
  /** B. "เติมตามเกณฑ์" button */
  rulesEnabled: boolean;
  lowAttendance: AttendanceRule & { belowPct: number };
  manyLate: AttendanceRule & { atLeast: number };
  /** remaining empty traits get this level (null = leave empty) */
  defaultTraitLevel: ObecQualityLevel | null;
  /** 2568: empty competencies get this level (null = leave empty) */
  defaultCompetencyLevel: CompetencyLevel | null;
  /** C. อ่าน·คิด·เขียน suggested from the subject grade */
  rtwFromGrade: boolean;
};

export const DEFAULT_ASSIST_CONFIG: AssessmentAssistConfig = {
  showContext: true,
  rulesEnabled: false,
  lowAttendance: { enabled: true, belowPct: 80, traits: ["t3", "t4", "t6"], level: 1 },
  manyLate: { enabled: true, atLeast: 5, traits: ["t3"], level: 1 },
  defaultTraitLevel: 2,
  defaultCompetencyLevel: 3,
  rtwFromGrade: false,
};

/** C. grade → อ่าน·คิด·เขียน (3 ดีเยี่ยม · 2 ดี · 1 ผ่าน · 0 ไม่ผ่าน) */
export const RTW_FROM_GRADE: Record<string, ObecQualityLevel> = {
  "4": 3,
  "3.5": 3,
  "3": 2,
  "2.5": 2,
  "2": 2,
  "1.5": 1,
  "1": 1,
  "0": 0,
};

const TRAIT_KEYS = new Set<string>(DESIRABLE_TRAITS_8.map((t) => t.key));

export function normalizeAssistConfig(raw: unknown): AssessmentAssistConfig {
  const d = DEFAULT_ASSIST_CONFIG;
  if (!raw || typeof raw !== "object") return { ...d, lowAttendance: { ...d.lowAttendance }, manyLate: { ...d.manyLate } };
  const o = raw as Record<string, unknown>;
  const bool = (v: unknown, def: boolean) => (typeof v === "boolean" ? v : def);
  const q = (v: unknown, def: ObecQualityLevel | null): ObecQualityLevel | null => {
    if (v === null) return null;
    const n = Number(v);
    return v !== undefined && v !== "" && Number.isInteger(n) && n >= 0 && n <= 3 ? (n as ObecQualityLevel) : def;
  };
  const c = (v: unknown, def: CompetencyLevel | null): CompetencyLevel | null => {
    if (v === null) return null;
    const n = Number(v);
    return v !== undefined && v !== "" && Number.isInteger(n) && n >= 1 && n <= 4 ? (n as CompetencyLevel) : def;
  };
  const traits = (v: unknown, def: TraitKey[]) => (Array.isArray(v) ? (v.filter((k) => typeof k === "string" && TRAIT_KEYS.has(k)) as TraitKey[]) : def);
  const rule = <T extends AttendanceRule>(v: unknown, def: T): AttendanceRule => {
    const r = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
    return { enabled: bool(r.enabled, def.enabled), traits: traits(r.traits, def.traits), level: q(r.level, def.level) ?? def.level };
  };
  const la = o.lowAttendance && typeof o.lowAttendance === "object" ? (o.lowAttendance as Record<string, unknown>) : {};
  const ml = o.manyLate && typeof o.manyLate === "object" ? (o.manyLate as Record<string, unknown>) : {};
  const pct = Number(la.belowPct);
  const late = Number(ml.atLeast);
  return {
    showContext: bool(o.showContext, d.showContext),
    rulesEnabled: bool(o.rulesEnabled, d.rulesEnabled),
    lowAttendance: { ...rule(o.lowAttendance, d.lowAttendance), belowPct: Number.isFinite(pct) && pct >= 1 && pct <= 100 ? Math.round(pct) : d.lowAttendance.belowPct },
    manyLate: { ...rule(o.manyLate, d.manyLate), atLeast: Number.isFinite(late) && late >= 1 && late <= 200 ? Math.round(late) : d.manyLate.atLeast },
    defaultTraitLevel: "defaultTraitLevel" in o ? q(o.defaultTraitLevel, d.defaultTraitLevel) : d.defaultTraitLevel,
    defaultCompetencyLevel: "defaultCompetencyLevel" in o ? c(o.defaultCompetencyLevel, d.defaultCompetencyLevel) : d.defaultCompetencyLevel,
    rtwFromGrade: bool(o.rtwFromGrade, d.rtwFromGrade),
  };
}

export type AssistContext = {
  grade: string; // "" when not graded yet
  total: number | null;
  attTotal: number;
  attPresent: number;
  attLate: number;
};

export function attendancePct(c: AssistContext) {
  return c.attTotal > 0 ? Math.round((c.attPresent / c.attTotal) * 100) : null;
}

/** B (2551). Suggest levels for EMPTY trait cells only; returns the new data and how many cells were filled. */
export function suggestTraits(cur: CourseAssessmentData, ctx: AssistContext, cfg: AssessmentAssistConfig) {
  const pct = attendancePct(ctx);
  const low = cfg.lowAttendance.enabled && pct !== null && pct < cfg.lowAttendance.belowPct;
  const late = cfg.manyLate.enabled && ctx.attLate >= cfg.manyLate.atLeast;
  const traits = { ...(cur.traits ?? {}) };
  let filled = 0;
  for (const t of DESIRABLE_TRAITS_8) {
    if (traits[t.key] !== null && traits[t.key] !== undefined) continue;
    const candidates: ObecQualityLevel[] = [];
    if (low && cfg.lowAttendance.traits.includes(t.key)) candidates.push(cfg.lowAttendance.level);
    if (late && cfg.manyLate.traits.includes(t.key)) candidates.push(cfg.manyLate.level);
    const level = candidates.length ? (Math.min(...candidates) as ObecQualityLevel) : cfg.defaultTraitLevel;
    if (level === null) continue;
    traits[t.key] = level;
    filled++;
  }
  const vals = Object.values(traits).filter((x): x is ObecQualityLevel => x !== null && x !== undefined);
  return { data: { ...cur, traits, traitsSummary: computeModeLevel(vals) }, filled };
}

/** B (2568). Empty competencies → the default level. */
export function suggestCompetencies(cur: CourseAssessmentData, cfg: AssessmentAssistConfig) {
  const competencies = { ...(cur.competencies ?? {}) } as Partial<Record<CompetencyKey, CompetencyLevel | null>>;
  let filled = 0;
  if (cfg.defaultCompetencyLevel !== null) {
    for (const k of COMPETENCIES_2568) {
      if (competencies[k.key] !== null && competencies[k.key] !== undefined) continue;
      competencies[k.key] = cfg.defaultCompetencyLevel;
      filled++;
    }
  }
  const vals = Object.values(competencies).filter((x): x is CompetencyLevel => x !== null && x !== undefined);
  return { data: { ...cur, competencies, competencySummary: computeModeLevel(vals) }, filled };
}

/** C. Empty อ่าน·คิด·เขียน → from the grade (skips ร / มส / not graded). */
export function suggestRtw(cur: CourseAssessmentData, ctx: AssistContext) {
  if (cur.rtw !== null && cur.rtw !== undefined) return { data: cur, filled: 0 };
  const lv = RTW_FROM_GRADE[ctx.grade];
  if (lv === undefined) return { data: cur, filled: 0 };
  return { data: { ...cur, rtw: lv }, filled: 1 };
}
