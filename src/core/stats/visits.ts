import "server-only";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";

export type SiteVisitorSummary = {
  today: number;
  month: number;
  total: number;
};

/** Current calendar date in Asia/Bangkok ("YYYY-MM-DD"). */
export function bangkokTodayIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "01";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * Aggregated site visits (today, this month, and total since startDate + baseCount).
 * Cached per school ("minutes") so public pages stay fast and never hammer PostgreSQL.
 */
export async function getSiteVisitorStats(
  schoolId: string,
  startDateIso: string,
  baseCount: number,
): Promise<SiteVisitorSummary> {
  "use cache";
  cacheForSchool(schoolId, "minutes");

  const todayIso = bangkokTodayIso();
  const monthStartIso = `${todayIso.slice(0, 7)}-01`;
  const effectiveStartIso = /^\d{4}-\d{2}-\d{2}$/.test(startDateIso) ? startDateIso : "2026-01-01";
  const effectiveMonthStart = monthStartIso > effectiveStartIso ? monthStartIso : effectiveStartIso;

  const tdb = tenantDb(schoolId);
  const [todayRow, monthAgg, totalAgg] = await Promise.all([
    todayIso >= effectiveStartIso
      ? tdb.siteDailyVisit.findUnique({
          where: { schoolId_visitDate: { schoolId, visitDate: new Date(`${todayIso}T00:00:00.000Z`) } },
          select: { views: true },
        })
      : Promise.resolve(null),
    tdb.siteDailyVisit.aggregate({
      where: { visitDate: { gte: new Date(`${effectiveMonthStart}T00:00:00.000Z`) } },
      _sum: { views: true },
    }),
    tdb.siteDailyVisit.aggregate({
      where: { visitDate: { gte: new Date(`${effectiveStartIso}T00:00:00.000Z`) } },
      _sum: { views: true },
    }),
  ]);

  return {
    today: todayRow?.views ?? 0,
    month: monthAgg._sum.views ?? 0,
    total: Math.max(0, baseCount) + (totalAgg._sum.views ?? 0),
  };
}

/** Total recorded views per school across a district network (for District admin overview). */
export async function getDistrictNetworkVisitMap(schoolIds: string[]): Promise<Map<string, number>> {
  if (schoolIds.length === 0) return new Map();
  const grouped = await platformDb().siteDailyVisit.groupBy({
    by: ["schoolId"],
    where: { schoolId: { in: schoolIds } },
    _sum: { views: true },
  });
  return new Map(grouped.map((g) => [g.schoolId, g._sum.views ?? 0]));
}
