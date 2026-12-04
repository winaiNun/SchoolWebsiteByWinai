import "server-only";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { GRADE_LEVELS, GRADE_KEYS, type GradeKey } from "@/core/students/grades";
import { defaultTerms } from "./terms";

/** Last grade of a stage: these students finish (จบช่วงชั้น) instead of moving up. */
export const STAGE_END: GradeKey[] = ["K3", "P6", "M3", "M6"];
const nextGrade = (g: GradeKey): GradeKey | null => GRADE_KEYS.find((k) => GRADE_LEVELS[k].order === GRADE_LEVELS[g].order + 1) ?? null;

export type NewYearPlan = {
  from: number;
  to: number;
  rows: { grade: GradeKey; next: GradeKey | null; rooms: number; students: number }[];
  promote: number;
  finish: number;
  exists: boolean;
};

/** Preview of moving every ACTIVE student of the current year up one grade (PLAN §19.3 ตัวช่วยขึ้นปีใหม่). */
export async function planNewYear(schoolId: string): Promise<NewYearPlan | null> {
  const tdb = tenantDb(schoolId);
  const cur = await tdb.academicYear.findFirst({ where: { isCurrent: true }, select: { id: true, year: true } });
  if (!cur) return null;
  const [rooms, enr, exists] = await Promise.all([
    tdb.classroom.findMany({ where: { yearId: cur.id }, select: { grade: true, room: true } }),
    tdb.studentEnrollment.findMany({ where: { yearId: cur.id, student: { status: "ACTIVE" } }, select: { classroom: { select: { grade: true } } } }),
    tdb.academicYear.findFirst({ where: { year: cur.year + 1 }, select: { id: true } }),
  ]);
  const grades = [...new Set(rooms.map((r) => r.grade))].filter((g): g is GradeKey => g in GRADE_LEVELS).sort((a, b) => GRADE_LEVELS[a].order - GRADE_LEVELS[b].order);
  const rows = grades.map((g) => ({
    grade: g,
    next: STAGE_END.includes(g) ? null : nextGrade(g),
    rooms: rooms.filter((r) => r.grade === g).length,
    students: enr.filter((e) => e.classroom.grade === g).length,
  }));
  return {
    from: cur.year,
    to: cur.year + 1,
    rows,
    promote: rows.filter((r) => r.next).reduce((n, r) => n + r.students, 0),
    finish: rows.filter((r) => !r.next).reduce((n, r) => n + r.students, 0),
    exists: Boolean(exists),
  };
}

/**
 * Create next year + terms, move students up (same room number, same เลขที่ order), optionally mark
 * stage-end students as graduated. The year becomes current; the first DMC import of the new year
 * then corrects rooms/new students. Undo is possible until that import (see undoNewYear).
 */
export async function applyNewYear(schoolId: string, userId: string, opts: { graduate: boolean; terms: { number: number; start: string; end: string }[] }) {
  return tenantTx(
    schoolId,
    async (tx) => {
      const cur = await tx.academicYear.findFirst({ where: { isCurrent: true }, select: { id: true, year: true } });
      if (!cur) throw new Error("ยังไม่มีปีการศึกษาปัจจุบัน");
      if (await tx.academicYear.findFirst({ where: { year: cur.year + 1 } })) throw new Error(`มีปีการศึกษา ${cur.year + 1} แล้ว`);

      const ny = await tx.academicYear.create({ data: { schoolId, year: cur.year + 1 } });
      await tx.term.createMany({ data: (opts.terms.length ? opts.terms : defaultTerms(ny.year)).map((t) => ({ schoolId, yearId: ny.id, number: t.number, startDate: new Date(`${t.start}T00:00:00Z`), endDate: new Date(`${t.end}T00:00:00Z`) })) });

      const enr = await tx.studentEnrollment.findMany({
        where: { yearId: cur.id, student: { status: "ACTIVE" } },
        orderBy: [{ number: "asc" }],
        select: { studentId: true, number: true, classroom: { select: { grade: true, room: true } } },
      });
      const moves = enr.map((e) => ({ ...e, next: STAGE_END.includes(e.classroom.grade as GradeKey) ? null : nextGrade(e.classroom.grade as GradeKey) }));
      const roomKeys = [...new Set(moves.filter((m) => m.next).map((m) => `${m.next}|${m.classroom.room}`))];
      await tx.classroom.createMany({ data: roomKeys.map((k) => ({ schoolId, yearId: ny.id, grade: k.split("|")[0], room: Number(k.split("|")[1]) })) });
      const rooms = await tx.classroom.findMany({ where: { yearId: ny.id }, select: { id: true, grade: true, room: true } });
      const roomId = (g: string, r: number) => rooms.find((x) => x.grade === g && x.room === r)!.id;
      const promoted = moves.filter((m) => m.next);
      await tx.studentEnrollment.createMany({ data: promoted.map((m) => ({ schoolId, studentId: m.studentId, yearId: ny.id, classroomId: roomId(m.next!, m.classroom.room), number: m.number })) });

      const finishing = moves.filter((m) => !m.next).map((m) => m.studentId);
      if (opts.graduate && finishing.length) {
        const date = new Date(Date.UTC(cur.year - 543 + 1, 2, 31)); // 31 มี.ค. ของปีการศึกษาเดิม
        await tx.student.updateMany({ where: { id: { in: finishing } }, data: { status: "GRADUATED" } });
        await tx.studentEvent.createMany({ data: finishing.map((studentId) => ({ schoolId, studentId, kind: "GRADUATED" as const, date, createdById: userId, note: `จบช่วงชั้น (ตัวช่วยขึ้นปีการศึกษา ${ny.year})` })) });
      }
      await tx.academicYear.updateMany({ data: { isCurrent: false } });
      await tx.academicYear.update({
        where: { id: ny.id },
        data: { isCurrent: true, setup: { prevCurrentId: cur.id, graduated: opts.graduate ? finishing : [], promoted: promoted.length, at: new Date().toISOString() } },
      });
      await tx.auditLog.create({ data: { schoolId, userId, action: "year.new", detail: { year: ny.year, promoted: promoted.length, graduated: opts.graduate ? finishing.length : 0 } } });
      return { year: ny.year, promoted: promoted.length, graduated: opts.graduate ? finishing.length : 0 };
    },
    { timeoutMs: 120_000 },
  );
}

/** Remove a wizard-made year (only while no DMC import used it) and restore graduates + current year. */
export async function undoNewYear(schoolId: string, userId: string, yearId: string) {
  return tenantTx(schoolId, async (tx) => {
    const y = await tx.academicYear.findUnique({ where: { id: yearId }, select: { id: true, year: true, setup: true, _count: { select: { imports: { where: { status: "CONFIRMED" } } } } } });
    const setup = y?.setup as { prevCurrentId?: string; graduated?: string[] } | null;
    if (!y || !setup?.prevCurrentId) throw new Error("ปีนี้ไม่ได้สร้างจากตัวช่วยขึ้นปีใหม่");
    if (y._count.imports > 0) throw new Error("ปีนี้มีการนำเข้า DMC แล้ว ย้อนไม่ได้");
    const grads = setup.graduated ?? [];
    if (grads.length) {
      await tx.studentEvent.deleteMany({ where: { studentId: { in: grads }, kind: "GRADUATED", importId: null, note: { contains: `ตัวช่วยขึ้นปีการศึกษา ${y.year}` } } });
      await tx.student.updateMany({ where: { id: { in: grads }, status: "GRADUATED" }, data: { status: "ACTIVE" } });
    }
    await tx.academicYear.delete({ where: { id: y.id } }); // cascades terms, classrooms, enrollments
    await tx.academicYear.updateMany({ where: { id: setup.prevCurrentId }, data: { isCurrent: true } });
    await tx.auditLog.create({ data: { schoolId, userId, action: "year.undo", detail: { year: y.year } } });
    return y.year;
  });
}
