import "server-only";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { DEFAULT_PLANS, GRACE_DAYS } from "./meta";
import type { EntitlementKind, MediaAccessTier, SubscriptionStatus } from "@/generated/prisma/client";

export type SchoolAccessContext = {
  schoolId: string;
  planCode: string;
  planName: string;
  planRank: number;
  storageQuotaMb: number;
  includedModules: string[];
  subscriptionStatus: SubscriptionStatus | "FREE";
  endsAt: Date | null;
  graceEndsAt: Date | null;
  entitlements: {
    kind: EntitlementKind;
    targetId: string;
    endsAt: Date | null;
  }[];
};

/** Idempotently seeds the 3 starter plans if the plans table is empty. */
export async function ensureDefaultPlans() {
  const pdb = platformDb();
  const count = await pdb.plan.count();
  if (count > 0) return;
  for (const p of DEFAULT_PLANS) {
    await pdb.plan.upsert({
      where: { code: p.code },
      create: {
        code: p.code,
        name: p.name,
        description: p.description,
        rank: p.rank,
        storageQuotaMb: p.storageQuotaMb,
        includedModules: [...p.includedModules],
      },
      update: {},
    });
  }
}

/** Loads a school's effective plan + active entitlements (RLS-safe via tenantDb). */
export async function getSchoolAccessContext(schoolId: string): Promise<SchoolAccessContext> {
  const tdb = tenantDb(schoolId);
  const now = new Date();
  const [sub, entitlements] = await Promise.all([
    tdb.schoolSubscription.findUnique({
      where: { schoolId },
      include: { plan: true },
    }),
    tdb.schoolEntitlement.findMany({
      where: {
        schoolId,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      },
      select: { kind: true, targetId: true, endsAt: true },
    }),
  ]);

  if (!sub) {
    return {
      schoolId,
      planCode: "free",
      planName: "ฟรี (เริ่มต้น)",
      planRank: 0,
      storageQuotaMb: 1024,
      includedModules: [],
      subscriptionStatus: "FREE",
      endsAt: null,
      graceEndsAt: null,
      entitlements,
    };
  }

  // Check expiry & 15-day grace window
  const graceEnd = sub.graceEndsAt ?? (sub.endsAt ? new Date(sub.endsAt.getTime() + GRACE_DAYS * 86_400_000) : null);
  let effectiveStatus: SubscriptionStatus = sub.status;
  if (effectiveStatus === "ACTIVE" && sub.endsAt && sub.endsAt < now) {
    effectiveStatus = graceEnd && graceEnd > now ? "GRACE" : "EXPIRED";
  }
  const hasPlanBenefits = effectiveStatus === "ACTIVE" || effectiveStatus === "GRACE";

  return {
    schoolId,
    planCode: sub.plan.code,
    planName: sub.plan.name,
    planRank: hasPlanBenefits ? sub.plan.rank : 0,
    storageQuotaMb: hasPlanBenefits ? sub.plan.storageQuotaMb : 1024,
    includedModules: hasPlanBenefits ? sub.plan.includedModules : [],
    subscriptionStatus: effectiveStatus,
    endsAt: sub.endsAt,
    graceEndsAt: graceEnd,
    entitlements,
  };
}

/** Whether a school can pick & display a given central media item. */
export function canAccessCentralMedia(
  ctx: SchoolAccessContext,
  item: { id: string; collectionId?: string | null; accessTier: MediaAccessTier; minPlanRank: number },
): boolean {
  if (item.accessTier === "FREE") return true;
  if (
    ctx.entitlements.some(
      (e) =>
        (e.kind === "MEDIA_ITEM" && e.targetId === item.id) ||
        (e.kind === "MEDIA_COLLECTION" && item.collectionId && e.targetId === item.collectionId),
    )
  ) {
    return true;
  }
  if (item.accessTier === "PLAN") {
    return ctx.planRank >= item.minPlanRank;
  }
  return false;
}

/** Whether a school has an explicit entitlement or plan rank covering a module. */
export function hasModuleEntitlement(ctx: SchoolAccessContext, moduleKey: string): boolean {
  if (ctx.includedModules.length === 0) return true; // free/default fallback
  if (ctx.includedModules.includes(moduleKey)) return true;
  return ctx.entitlements.some((e) => e.kind === "MODULE" && e.targetId === moduleKey);
}
