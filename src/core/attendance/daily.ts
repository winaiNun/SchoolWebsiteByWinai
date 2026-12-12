import "server-only";
import { tenantDb, type Tx } from "@/core/tenant/db";
import { byGrade, classLabel } from "@/core/students/grades";
import {
  DEFAULT_DAILY_SETTINGS,
  UNCHECKED,
  addCounts,
  countCodes,
  dateValue,
  dayOfMonth,
  emptyCounts,
  isDailyCode,
  isoOf,
  lastSchoolDays,
  monthStartIso,
  type DailyCounts,
  type DailySettings,
} from "./daily-codes";

type Tdb = ReturnType<typeof tenantDb>;

export async function getDailySettings(tdb: Tdb): Promise<DailySettings> {
  const s = await tdb.dailyAttendanceSettings.findFirst({});
  if (!s) return { ...DEFAULT_DAILY_SETTINGS };
  return { lineUpTime: s.lineUpTime, lateAfter: s.lateAfter, remindAfter: s.remindAfter, schoolDays: s.schoolDays, editDays: s.editDays };
}

/** classrooms (of any year) this user is homeroom advisor of */
export async function advisorClassroomIds(tdb: Tdb, userId: string): Promise<string[]> {
  const staff = await tdb.staff.findFirst({ where: { userId }, select: { id: true } });
  if (!staff) return [];
  const rows = await tdb.classroomAdvisor.findMany({ where: { staffId: staff.id }, select: { classroomId: true } });
  return rows.map((r) => r.classroomId);
}

/** status character of each student on one day ('.' = not checked) */
export async function readDay(tdb: Tdb, studentIds: string[], iso: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (studentIds.length === 0) return out;
  const pos = dayOfMonth(iso) - 1;
  const rows = await tdb.dailyAttendanceMonth.findMany({
    where: { studentId: { in: studentIds }, month: dateValue(monthStartIso(iso)) },
    select: { studentId: true, days: true },
  });
  for (const r of rows) out.set(r.studentId, r.days.charAt(pos) || UNCHECKED);
  return out;
}

export type DayEntry = { studentId: string; code: string; note?: string };

/**
 * Save one room's line-up check for one day: writes one character per student into the month
 * strings (a single INSERT … ON CONFLICT for the whole room), the per-room counts, and notes.
 */
export async function saveRoomDay(
  tx: Tx,
  args: { schoolId: string; classroomId: string; iso: string; entries: DayEntry[]; userId: string | null; method?: string },
) {
  const entries = args.entries.filter((e) => isDailyCode(e.code));
  const pos = dayOfMonth(args.iso);
  const month = monthStartIso(args.iso);
  if (entries.length > 0) {
    const ids = entries.map((e) => e.studentId);
    const codes = entries.map((e) => e.code);
    await tx.$executeRaw`
      INSERT INTO daily_attendance_months (school_id, student_id, month, days, updated_at)
      SELECT ${args.schoolId}::uuid, t.sid, ${month}::date, overlay(repeat('.', 31) placing t.c from ${pos}::int for 1), now()
      FROM unnest(${ids}::uuid[], ${codes}::text[]) AS t(sid, c)
      ON CONFLICT (student_id, month) DO UPDATE
        SET days = overlay(daily_attendance_months.days placing substr(EXCLUDED.days, ${pos}::int, 1) from ${pos}::int for 1),
            updated_at = now()`;
  }
  const c = countCodes(entries.map((e) => e.code));
  const date = dateValue(args.iso);
  await tx.dailyRoomCheck.upsert({
    where: { classroomId_date: { classroomId: args.classroomId, date } },
    create: { schoolId: args.schoolId, classroomId: args.classroomId, date, ...c, method: args.method ?? "TEACHER", checkedById: args.userId },
    update: { ...c, method: args.method ?? "TEACHER", checkedById: args.userId, checkedAt: new Date() },
  });
  // notes: keep only the ones that have text
  const withNote = entries.filter((e) => e.note?.trim());
  const noNote = entries.filter((e) => !e.note?.trim()).map((e) => e.studentId);
  if (noNote.length) await tx.dailyAttendanceNote.deleteMany({ where: { studentId: { in: noNote }, date } });
  for (const e of withNote) {
    const note = e.note!.trim().slice(0, 120);
    await tx.dailyAttendanceNote.upsert({
      where: { studentId_date: { studentId: e.studentId, date } },
      create: { schoolId: args.schoolId, studentId: e.studentId, date, note },
      update: { note },
    });
  }
  return c;
}

/* ---------------- dashboard ---------------- */

export type RoomDay = {
  id: string;
  label: string;
  grade: string;
  enrolled: number;
  counts: DailyCounts | null; // null = not checked yet
  checkedAt: string | null;
  checkedBy: string | null;
  advisors: string[];
  mine: boolean;
};

export type FollowUp = { studentId: string; name: string; code: string; room: string; roomId: string; streak?: number; lateCount?: number; absentCount?: number };

export type DailyOverview = {
  iso: string;
  isSchoolDay: boolean;
  total: DailyCounts;
  enrolled: number;
  rooms: RoomDay[];
  grades: { grade: string; label: string; counts: DailyCounts; enrolled: number; rooms: number; checkedRooms: number }[];
  trend: { iso: string; counts: DailyCounts; rooms: number }[];
  absentToday: (FollowUp & { status: string; note: string | null })[];
  streaks: FollowUp[];
  frequentLate: FollowUp[];
};

const personName = (p: { prefix: string | null; firstName: string; lastName: string }) => `${p.prefix ?? ""}${p.firstName} ${p.lastName}`;

/**
 * Everything the daily dashboard shows for one day. Reads the per-room summaries for totals
 * and trend, and the month strings only for the follow-up lists (one month + the one before).
 */
export async function dailyOverview(
  tdb: Tdb,
  args: { yearId: string; iso: string; settings: DailySettings; myRoomIds: Set<string>; trendDays?: number },
): Promise<DailyOverview> {
  const { iso, settings } = args;
  const enrollments = await tdb.studentEnrollment.findMany({
    where: { yearId: args.yearId, student: { status: "ACTIVE" } },
    select: {
      studentId: true,
      classroom: { select: { id: true, grade: true, room: true } },
      student: { select: { studentCode: true, person: { select: { prefix: true, firstName: true, lastName: true } } } },
    },
  });
  const roomIds = [...new Set(enrollments.map((e) => e.classroom.id))];
  const trendDates = lastSchoolDays(iso, args.trendDays ?? 20, settings.schoolDays);
  const [checks, advisors] = await Promise.all([
    tdb.dailyRoomCheck.findMany({
      where: { classroomId: { in: roomIds }, date: { in: [...new Set([...trendDates, iso])].map(dateValue) } },
    }),
    tdb.classroomAdvisor.findMany({
      where: { classroomId: { in: roomIds } },
      orderBy: { slot: "asc" },
      select: { classroomId: true, staff: { select: { person: { select: { prefix: true, firstName: true, lastName: true } } } } },
    }),
  ]);
  const checkerIds = [...new Set(checks.filter((c) => isoOf(c.date) === iso && c.checkedById).map((c) => c.checkedById!))];
  const checkerStaff = checkerIds.length
    ? await tdb.staff.findMany({ where: { userId: { in: checkerIds } }, select: { userId: true, person: { select: { firstName: true, lastName: true } } } })
    : [];
  const checkerName = new Map(checkerStaff.map((s) => [s.userId!, `${s.person.firstName} ${s.person.lastName}`]));

  const roomMap = new Map<string, RoomDay>();
  for (const e of enrollments) {
    const r = roomMap.get(e.classroom.id) ?? {
      id: e.classroom.id,
      label: classLabel(e.classroom.grade, e.classroom.room),
      grade: e.classroom.grade,
      enrolled: 0,
      counts: null,
      checkedAt: null,
      checkedBy: null,
      advisors: [],
      mine: args.myRoomIds.has(e.classroom.id),
    };
    r.enrolled++;
    roomMap.set(e.classroom.id, r);
  }
  for (const a of advisors) {
    const r = roomMap.get(a.classroomId);
    if (r) r.advisors.push(personName(a.staff.person));
  }
  const today = checks.filter((c) => isoOf(c.date) === iso);
  for (const c of today) {
    const r = roomMap.get(c.classroomId);
    if (!r) continue;
    r.counts = { total: c.total, present: c.present, late: c.late, absent: c.absent, sick: c.sick, leave: c.leave, activity: c.activity };
    r.checkedAt = c.checkedAt.toISOString();
    r.checkedBy = c.checkedById ? (checkerName.get(c.checkedById) ?? "ผู้ดูแลระบบ") : null;
  }
  const rooms = [...roomMap.values()].sort((a, b) => byGrade(a.grade, b.grade) || a.label.localeCompare(b.label, "th", { numeric: true }));

  let total = emptyCounts();
  const gradeMap = new Map<string, DailyOverview["grades"][number]>();
  for (const r of rooms) {
    const g = gradeMap.get(r.grade) ?? { grade: r.grade, label: r.label.split("/")[0], counts: emptyCounts(), enrolled: 0, rooms: 0, checkedRooms: 0 };
    g.enrolled += r.enrolled;
    g.rooms++;
    if (r.counts) {
      g.checkedRooms++;
      g.counts = addCounts(g.counts, r.counts);
      total = addCounts(total, r.counts);
    }
    gradeMap.set(r.grade, g);
  }

  const trend = trendDates.map((d) => {
    const day = checks.filter((c) => isoOf(c.date) === d);
    return { iso: d, rooms: day.length, counts: day.reduce((acc, c) => addCounts(acc, c), emptyCounts()) };
  });

  // follow-up lists from the month strings (this month + previous month for streaks)
  const studentIds = enrollments.map((e) => e.studentId);
  const thisMonth = monthStartIso(iso);
  const prevMonth = monthStartIso(isoOf(new Date(dateValue(thisMonth).getTime() - 86400000)));
  const monthRows = studentIds.length
    ? await tdb.dailyAttendanceMonth.findMany({
        where: { studentId: { in: studentIds }, month: { in: [dateValue(prevMonth), dateValue(thisMonth)] } },
        select: { studentId: true, month: true, days: true },
      })
    : [];
  const byStudent = new Map<string, { prev?: string; cur?: string }>();
  for (const r of monthRows) {
    const o = byStudent.get(r.studentId) ?? {};
    if (isoOf(r.month) === thisMonth) o.cur = r.days;
    else o.prev = r.days;
    byStudent.set(r.studentId, o);
  }
  const notes = await tdb.dailyAttendanceNote.findMany({ where: { studentId: { in: studentIds }, date: dateValue(iso) }, select: { studentId: true, note: true } });
  const noteOf = new Map(notes.map((n) => [n.studentId, n.note]));

  const absentToday: DailyOverview["absentToday"] = [];
  const streaks: FollowUp[] = [];
  const frequentLate: FollowUp[] = [];
  const todayPos = dayOfMonth(iso);
  for (const e of enrollments) {
    const m = byStudent.get(e.studentId);
    if (!m) continue;
    const base: FollowUp = {
      studentId: e.studentId,
      name: personName(e.student.person),
      code: e.student.studentCode,
      room: classLabel(e.classroom.grade, e.classroom.room),
      roomId: e.classroom.id,
    };
    const cur = (m.cur ?? "").slice(0, todayPos);
    const todayCode = cur.charAt(todayPos - 1);
    if (todayCode === "A" || todayCode === "S" || todayCode === "K") absentToday.push({ ...base, status: todayCode, note: noteOf.get(e.studentId) ?? null });
    // consecutive absences (A) ending today, skipping unchecked days/holidays
    const seq = ((m.prev ?? "").trimEnd() + cur).replace(/[ .]/g, "");
    let streak = 0;
    for (let i = seq.length - 1; i >= 0 && seq[i] === "A"; i--) streak++;
    if (streak >= 3) streaks.push({ ...base, streak });
    const lateCount = [...cur].filter((c) => c === "L").length;
    const absentCount = [...cur].filter((c) => c === "A").length;
    if (lateCount >= 3) frequentLate.push({ ...base, lateCount, absentCount });
  }
  const statusOrder = { A: 0, S: 1, K: 2 } as Record<string, number>;
  absentToday.sort((a, b) => statusOrder[a.status] - statusOrder[b.status] || a.room.localeCompare(b.room, "th", { numeric: true }));
  streaks.sort((a, b) => (b.streak ?? 0) - (a.streak ?? 0));
  frequentLate.sort((a, b) => (b.lateCount ?? 0) - (a.lateCount ?? 0));

  const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay() || 7;
  return {
    iso,
    isSchoolDay: settings.schoolDays.includes(weekday),
    total,
    enrolled: enrollments.length,
    rooms,
    grades: [...gradeMap.values()],
    trend,
    absentToday,
    streaks,
    frequentLate,
  };
}

/** one student's month strings for a range of months (student page history) */
export async function studentMonths(tdb: Tdb, studentId: string, months: string[]) {
  const rows = await tdb.dailyAttendanceMonth.findMany({
    where: { studentId, month: { in: months.map(dateValue) } },
    select: { month: true, days: true },
  });
  return new Map(rows.map((r) => [isoOf(r.month), r.days]));
}
