import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { byGrade } from "./grades";

export type StudentStats = {
  dataDate: Date;
  total: number;
  male: number;
  female: number;
  rooms: number;
  byGrade: { grade: string; male: number; female: number; total: number; rooms: number }[];
};

/**
 * Public totals from the latest CONFIRMED import's snapshot (PLAN §19.5) — numbers only, never names.
 * Cached per school; confirming an import calls refreshSite.
 */
export async function getStudentStats(schoolId: string): Promise<StudentStats | null> {
  "use cache";
  cacheForSchool(schoolId);
  const tdb = tenantDb(schoolId);
  const imp = await tdb.dmcImport.findFirst({
    where: { status: "CONFIRMED" },
    orderBy: [{ dataDate: "desc" }, { confirmedAt: "desc" }],
    select: { id: true, dataDate: true },
  });
  if (!imp) return null;
  const [counts, rooms] = await Promise.all([
    tdb.studentSnapshot.groupBy({ by: ["grade", "gender"], where: { importId: imp.id }, _count: { _all: true } }),
    tdb.studentSnapshot.groupBy({ by: ["grade", "room"], where: { importId: imp.id } }),
  ]);
  const grades = [...new Set(counts.map((c) => c.grade))].sort(byGrade);
  const rows = grades.map((grade) => {
    const male = counts.find((c) => c.grade === grade && c.gender === "MALE")?._count._all ?? 0;
    const female = counts.find((c) => c.grade === grade && c.gender === "FEMALE")?._count._all ?? 0;
    const all = counts.filter((c) => c.grade === grade).reduce((n, c) => n + c._count._all, 0);
    return { grade, male, female, total: all, rooms: rooms.filter((r) => r.grade === grade).length };
  });
  return {
    dataDate: imp.dataDate,
    total: rows.reduce((n, r) => n + r.total, 0),
    male: rows.reduce((n, r) => n + r.male, 0),
    female: rows.reduce((n, r) => n + r.female, 0),
    rooms: rooms.length,
    byGrade: rows,
  };
}
