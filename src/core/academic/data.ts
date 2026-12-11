import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { byGrade, classLabel } from "@/core/students/grades";

export async function getPublicAcademicData(schoolId: string) {
  "use cache";
  cacheForSchool(schoolId);

  const tdb = tenantDb(schoolId);
  const [settings, programs, subjects, rawYears, schedules] = await Promise.all([
    tdb.schoolSettings.findUnique({ where: { schoolId }, select: { academicPublicTimetable: true } }),
    tdb.academicProgram.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    }),
    tdb.subject.findMany({
      where: { active: true },
      orderBy: [{ gradeLevel: "asc" }, { subjectGroup: "asc" }, { code: "asc" }],
    }),
    tdb.academicYear.findMany({
      orderBy: [{ isCurrent: "desc" }, { year: "desc" }],
    }),
    tdb.bellSchedule.findMany({
      include: { periods: { orderBy: [{ sortOrder: "asc" }, { periodNo: "asc" }] } },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    }),
  ]);

  const showTimetable = settings?.academicPublicTimetable ?? true;
  const years = rawYears.map((y) => ({ id: y.id, year: y.year, isCurrent: y.isCurrent }));
  const currentYear = rawYears[0] ?? null;

  let classrooms: { id: string; yearId: string; grade: string; room: number; label: string }[] = [];
  let slots: {
    yearId: string;
    termNumber: number;
    classroomId: string;
    scheduleId: string;
    dayOfWeek: number;
    periodNo: number;
    subjectCode: string;
    subjectName: string;
    subjectGroup: string;
    teacherName: string;
    roomName: string;
  }[] = [];

  if (showTimetable && years.length > 0 && schedules.length > 0) {
    const [rawClassrooms, rawSlots] = await Promise.all([
      tdb.classroom.findMany(),
      tdb.timetableSlot.findMany({
        include: {
          offering: { include: { subject: { select: { code: true, nameTh: true, subjectGroup: true } } } },
          teacher: { include: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
          room: { select: { code: true, name: true } },
        },
      }),
    ]);

    classrooms = [...rawClassrooms]
      .sort((a, b) => byGrade(a.grade, b.grade) || a.room - b.room)
      .map((c) => ({ id: c.id, yearId: c.yearId, grade: c.grade, room: c.room, label: classLabel(c.grade, c.room) }));

    slots = rawSlots.map((sl) => ({
      yearId: sl.yearId,
      termNumber: sl.termNumber,
      classroomId: sl.classroomId,
      scheduleId: sl.scheduleId,
      dayOfWeek: sl.dayOfWeek,
      periodNo: sl.periodNo,
      subjectCode: sl.offering.subject.code,
      subjectName: sl.offering.subject.nameTh,
      subjectGroup: sl.offering.subject.subjectGroup,
      teacherName: sl.teacher
        ? `${sl.teacher.person.prefix ?? ""}${sl.teacher.person.firstName} ${sl.teacher.person.lastName}`.trim()
        : "",
      roomName: sl.room?.name ?? sl.roomName ?? "",
    }));
  }

  return {
    showTimetable,
    currentYear: currentYear?.year ?? null,
    years,
    programs: programs.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      stage: p.stage,
      gradingCycle: p.gradingCycle,
      creditUnit: p.creditUnit,
      description: p.description ?? "",
    })),
    subjects: subjects.map((s) => ({
      id: s.id,
      code: s.code,
      nameTh: s.nameTh,
      subjectGroup: s.subjectGroup,
      kind: s.kind,
      gradeLevel: s.gradeLevel,
      credits: s.credits ? Number(s.credits) : null,
      hoursPerYear: s.hoursPerYear,
      hoursPerWeek: s.hoursPerWeek,
    })),
    schedules: schedules.map((sc) => ({
      id: sc.id,
      name: sc.name,
      stage: sc.stage,
      days: sc.days,
      periods: sc.periods.map((p) => ({
        periodNo: p.periodNo,
        label: p.label,
        startTime: p.startTime,
        endTime: p.endTime,
        isBreak: p.isBreak,
      })),
    })),
    classrooms,
    slots,
  };
}
