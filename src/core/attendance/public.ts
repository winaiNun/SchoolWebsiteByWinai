import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { byGrade, gradeLabel } from "@/core/students/grades";
import { addCounts, bangkokToday, emptyCounts, isoOf, type DailyCounts } from "./daily-codes";

export type PublicDaily = {
  /** day the figures are for (latest day with any check, up to today) */
  iso: string;
  isToday: boolean;
  total: DailyCounts;
  roomsChecked: number;
  roomsTotal: number;
  grades: { grade: string; label: string; counts: DailyCounts }[];
  /** recent days with data, oldest first */
  trend: { iso: string; counts: DailyCounts }[];
};

/**
 * Home-page "การมาเรียนวันนี้" figures — totals only (school and grade level), never names or rooms
 * (PDPA). Reads the per-room summaries only. Cached per school for a few minutes: teachers check
 * all morning, and clearing the whole site cache on every room saved would cost more than it helps.
 */
export async function getPublicDaily(schoolId: string, trendDays = 10): Promise<PublicDaily | null> {
  "use cache";
  cacheForSchool(schoolId, "minutes");
  const tdb = tenantDb(schoolId);
  const today = bangkokToday();
  const latest = await tdb.dailyRoomCheck.findFirst({
    where: { date: { lte: new Date(`${today}T00:00:00Z`) } },
    orderBy: { date: "desc" },
    select: { date: true },
  });
  if (!latest) return null;
  const iso = isoOf(latest.date);

  const recentDates = await tdb.dailyRoomCheck.findMany({
    where: { date: { lte: latest.date } },
    distinct: ["date"],
    orderBy: { date: "desc" },
    take: trendDays,
    select: { date: true },
  });
  const checks = await tdb.dailyRoomCheck.findMany({
    where: { date: { in: recentDates.map((d) => d.date) } },
    select: { date: true, total: true, present: true, late: true, absent: true, sick: true, leave: true, activity: true, classroom: { select: { grade: true, yearId: true } } },
  });
  const day = checks.filter((c) => isoOf(c.date) === iso);
  const yearId = day[0]?.classroom.yearId;
  const roomsTotal = yearId
    ? (await tdb.studentEnrollment.groupBy({ by: ["classroomId"], where: { yearId, student: { status: "ACTIVE" } } })).length
    : 0;

  const pick = (c: (typeof checks)[number]): DailyCounts => ({
    total: c.total,
    present: c.present,
    late: c.late,
    absent: c.absent,
    sick: c.sick,
    leave: c.leave,
    activity: c.activity,
  });
  const gradeMap = new Map<string, DailyCounts>();
  let total = emptyCounts();
  for (const c of day) {
    total = addCounts(total, pick(c));
    gradeMap.set(c.classroom.grade, addCounts(gradeMap.get(c.classroom.grade) ?? emptyCounts(), pick(c)));
  }
  const trend = recentDates
    .map((d) => isoOf(d.date))
    .reverse()
    .map((d) => ({ iso: d, counts: checks.filter((c) => isoOf(c.date) === d).reduce((acc, c) => addCounts(acc, pick(c)), emptyCounts()) }));

  return {
    iso,
    isToday: iso === today,
    total,
    roomsChecked: day.length,
    roomsTotal: Math.max(roomsTotal, day.length),
    grades: [...gradeMap.entries()].sort(([a], [b]) => byGrade(a, b)).map(([grade, counts]) => ({ grade, label: gradeLabel(grade), counts })),
    trend,
  };
}
