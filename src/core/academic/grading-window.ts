/**
 * Client-safe Grading Window Resolver & OBEC Remedial Exam Rules.
 * Precedence: Offering Override > Teacher Override > Global Term Window.
 * Expired overrides automatically fall back to Global Term Window.
 */
import { computeObecGrade, type ObecGrade } from "./grading";

export type GradingWindowState = {
  collectOpen: boolean;
  midtermOpen: boolean;
  finalOpen: boolean;
  remedialOpen: boolean;
};

export type GradingOverrideInput = {
  collectOpen: boolean | null;
  midtermOpen: boolean | null;
  finalOpen: boolean | null;
  remedialOpen: boolean | null;
  expiresAt: Date | string | null;
  note?: string | null;
};

export type EffectiveGradingAccess = GradingWindowState & {
  source: "GLOBAL" | "TEACHER_OVERRIDE" | "OFFERING_OVERRIDE";
  expiresAt: string | null;
  overrideNote: string | null;
};

export const DEFAULT_GRADING_WINDOW: GradingWindowState = {
  collectOpen: true,
  midtermOpen: false,
  finalOpen: false,
  remedialOpen: false,
};

function isActiveOverride(ov: GradingOverrideInput | null | undefined, nowMs: number): ov is GradingOverrideInput {
  if (!ov) return false;
  if (!ov.expiresAt) return true;
  const exp = ov.expiresAt instanceof Date ? ov.expiresAt.getTime() : new Date(ov.expiresAt).getTime();
  return Number.isFinite(exp) && exp > nowMs;
}

export function resolveEffectiveGradingAccess(opts: {
  globalWindow?: Partial<GradingWindowState> | null;
  teacherOverride?: GradingOverrideInput | null;
  offeringOverride?: GradingOverrideInput | null;
  nowMs?: number;
}): EffectiveGradingAccess {
  const nowMs = opts.nowMs ?? Date.now();
  const base: GradingWindowState = {
    collectOpen: opts.globalWindow?.collectOpen ?? DEFAULT_GRADING_WINDOW.collectOpen,
    midtermOpen: opts.globalWindow?.midtermOpen ?? DEFAULT_GRADING_WINDOW.midtermOpen,
    finalOpen: opts.globalWindow?.finalOpen ?? DEFAULT_GRADING_WINDOW.finalOpen,
    remedialOpen: opts.globalWindow?.remedialOpen ?? DEFAULT_GRADING_WINDOW.remedialOpen,
  };

  let source: EffectiveGradingAccess["source"] = "GLOBAL";
  let expiresAt: string | null = null;
  let overrideNote: string | null = null;
  const eff = { ...base };

  if (isActiveOverride(opts.teacherOverride, nowMs)) {
    const ov = opts.teacherOverride;
    if (ov.collectOpen !== null) eff.collectOpen = ov.collectOpen;
    if (ov.midtermOpen !== null) eff.midtermOpen = ov.midtermOpen;
    if (ov.finalOpen !== null) eff.finalOpen = ov.finalOpen;
    if (ov.remedialOpen !== null) eff.remedialOpen = ov.remedialOpen;
    source = "TEACHER_OVERRIDE";
    expiresAt = ov.expiresAt ? new Date(ov.expiresAt).toISOString() : null;
    overrideNote = ov.note ?? null;
  }

  if (isActiveOverride(opts.offeringOverride, nowMs)) {
    const ov = opts.offeringOverride;
    if (ov.collectOpen !== null) eff.collectOpen = ov.collectOpen;
    if (ov.midtermOpen !== null) eff.midtermOpen = ov.midtermOpen;
    if (ov.finalOpen !== null) eff.finalOpen = ov.finalOpen;
    if (ov.remedialOpen !== null) eff.remedialOpen = ov.remedialOpen;
    source = "OFFERING_OVERRIDE";
    expiresAt = ov.expiresAt ? new Date(ov.expiresAt).toISOString() : null;
    overrideNote = ov.note ?? null;
  }

  return { ...eff, source, expiresAt, overrideNote };
}

/**
 * OBEC Remedial Grade Rule:
 * - Solving "0" or "มส": passing score (>= 50) caps at grade "1" (gradePoint 1.0); < 50 stays "0".
 * - Solving "ร" (incomplete work/exam): earns full computed grade (1..4) based on total score.
 * - Solving "มผ" (activity): >= 50 → "ผ", else "มผ".
 */
export function computeRemedialGrade(opts: {
  originalGrade: string;
  newTotalScore: number;
  isActivity: boolean;
}): { grade: ObecGrade; gradePoint: number | null } {
  const { originalGrade, newTotalScore, isActivity } = opts;
  if (isActivity || originalGrade === "มผ") {
    return newTotalScore >= 50 ? { grade: "ผ", gradePoint: null } : { grade: "มผ", gradePoint: null };
  }
  if (originalGrade === "0" || originalGrade === "มส") {
    return newTotalScore >= 50 ? { grade: "1", gradePoint: 1.0 } : { grade: "0", gradePoint: 0.0 };
  }
  // "ร" earns full computed grade
  return computeObecGrade(newTotalScore, false);
}

export const REMEDIAL_ELIGIBLE_GRADES = new Set(["0", "ร", "มส", "มผ"]);
