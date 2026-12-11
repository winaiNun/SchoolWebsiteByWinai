import "server-only";
import { getSchoolAccessContext, type SchoolAccessContext } from "@/core/entitlements";
import type { AcademicSubFeatureKey } from "./meta";

export type AcademicAccessFlags = {
  bundle: boolean;
  curriculum: boolean;
  timetable: boolean;
  registry: boolean;
  attendance: boolean;
  grading: boolean;
  any: boolean;
};

/**
 * Platform-gated entitlement check for Academic Division.
 * Unlike free website modules, academic features NEVER default to true —
 * they must be explicitly unlocked by Platform Super Admin via either:
 *   - bundle key "academic" (unlocks all 5 sub-systems), OR
 *   - individual sub-key (e.g. "academic_curriculum", "academic_timetable").
 */
export function hasAcademicFeature(ctx: SchoolAccessContext, feature: AcademicSubFeatureKey): boolean {
  const hasBundle =
    ctx.includedModules.includes("academic") ||
    ctx.entitlements.some((e) => e.kind === "MODULE" && e.targetId === "academic");
  if (hasBundle) return true;
  return (
    ctx.includedModules.includes(feature) ||
    ctx.entitlements.some((e) => e.kind === "MODULE" && e.targetId === feature)
  );
}

export function resolveAcademicAccess(ctx: SchoolAccessContext): AcademicAccessFlags {
  const bundle =
    ctx.includedModules.includes("academic") ||
    ctx.entitlements.some((e) => e.kind === "MODULE" && e.targetId === "academic");
  const curriculum = bundle || hasAcademicFeature(ctx, "academic_curriculum");
  const timetable = bundle || hasAcademicFeature(ctx, "academic_timetable");
  const registry = bundle || hasAcademicFeature(ctx, "academic_registry");
  const attendance = bundle || hasAcademicFeature(ctx, "academic_attendance");
  const grading = bundle || hasAcademicFeature(ctx, "academic_grading");
  return {
    bundle,
    curriculum,
    timetable,
    registry,
    attendance,
    grading,
    any: bundle || curriculum || timetable || registry || attendance || grading,
  };
}

export async function getAcademicAccess(schoolId: string): Promise<AcademicAccessFlags> {
  const ctx = await getSchoolAccessContext(schoolId);
  return resolveAcademicAccess(ctx);
}

/** Whether a school user may manage Academic Division back-office pages. */
export function canManageAcademic(membership: { role: string; delegatedModules: string[] }): boolean {
  if (membership.role === "SCHOOL_ADMIN") return true;
  if (membership.role === "TEACHER" && membership.delegatedModules.includes("academic")) return true;
  return false;
}
