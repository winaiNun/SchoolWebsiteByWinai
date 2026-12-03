import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { byGrade } from "./grades";

export type GradeStats = { grade: string; male: number; female: number; total: number; rooms: number };
export type RoundStats = {
  id: string;
  year: number;
  round: number;
  /** ISO date (YYYY-MM-DD) — plain string so it passes to client components */
  dataDate: string;
  total: number;
  male: number;
  female: number;
  rooms: number;
  byGrade: GradeStats[];
};

/**
 * Public totals for every confirmed DMC round, oldest first (PLAN §19.5) — numbers only, never names.
 * Each round comes from its own snapshot, so old rounds never change when later data does.
 * A round imported twice keeps the latest confirmation. Cached per school; confirming calls refreshSite.
 */
export async function getStudentRounds(schoolId: string): Promise<RoundStats[]> {
  "use cache";
  cacheForSchool(schoolId);
  const tdb = tenantDb(schoolId);
  const imports = await tdb.dmcImport.findMany({
    where: { status: "CONFIRMED" },
    orderBy: [{ confirmedAt: "desc" }],
    select: { id: true, year: true, round: true, dataDate: true },
  });
  const latest = new Map<string, (typeof imports)[number]>();
  for (const i of imports) if (!latest.has(`${i.year}-${i.round}`)) latest.set(`${i.year}-${i.round}`, i);
  const picked = [...latest.values()].sort((a, b) => a.year - b.year || a.round - b.round);
  if (picked.length === 0) return [];

  const ids = picked.map((i) => i.id);
  const [counts, rooms] = await Promise.all([
    tdb.studentSnapshot.groupBy({ by: ["importId", "grade", "gender"], where: { importId: { in: ids } }, _count: { _all: true } }),
    tdb.studentSnapshot.groupBy({ by: ["importId", "grade", "room"], where: { importId: { in: ids } } }),
  ]);

  return picked.map((imp) => {
    const c = counts.filter((x) => x.importId === imp.id);
    const r = rooms.filter((x) => x.importId === imp.id);
    const grades = [...new Set(c.map((x) => x.grade))].sort(byGrade);
    const rows = grades.map((grade) => {
      const male = c.find((x) => x.grade === grade && x.gender === "MALE")?._count._all ?? 0;
      const female = c.find((x) => x.grade === grade && x.gender === "FEMALE")?._count._all ?? 0;
      const total = c.filter((x) => x.grade === grade).reduce((n, x) => n + x._count._all, 0);
      return { grade, male, female, total, rooms: r.filter((x) => x.grade === grade).length };
    });
    return {
      id: imp.id,
      year: imp.year,
      round: imp.round,
      dataDate: imp.dataDate.toISOString().slice(0, 10),
      total: rows.reduce((n, x) => n + x.total, 0),
      male: rows.reduce((n, x) => n + x.male, 0),
      female: rows.reduce((n, x) => n + x.female, 0),
      rooms: r.length,
      byGrade: rows,
    };
  });
}
