import "server-only";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { Prisma, type StudentEventKind, type StudentStatus } from "@/generated/prisma/client";
import type { DmcRow } from "./dmc-parse";
import { ENTRY_GRADES, GRADE_LEVELS, type GradeKey } from "./grades";

/**
 * Compare a parsed DMC file with the school's students (PLAN §19.3 steps 3–5).
 * classify() is pure reading — used for the preview and again (fresh) at confirm.
 */

import { MISSING_ACTIONS, ROW_KIND, type MissingAction, type RowKind } from "./dmc-import-meta";

export { MISSING_ACTIONS, ROW_KIND, type MissingAction, type RowKind };

export type Planned = { row: DmcRow; kind: RowKind; studentId?: string; personId?: string; matchedByCode?: boolean; changes: string[] };
export type Missing = { studentId: string; name: string; code: string; grade: string | null; room: number | null; year: number | null; finalGrade: boolean };
export type Classified = { planned: Planned[]; missing: Missing[]; counts: Record<RowKind, number> };

const FINAL_GRADES: GradeKey[] = ["K3", "P6", "M3", "M6"];

async function loadExisting(schoolId: string) {
  return tenantDb(schoolId).student.findMany({
    select: {
      id: true,
      studentCode: true,
      status: true,
      person: { select: { id: true, firstName: true, lastName: true, prefix: true, birthDate: true, nationalIdHash: true } },
      enrollments: { orderBy: { year: { year: "desc" } }, take: 2, select: { year: { select: { year: true } }, classroom: { select: { grade: true, room: true } } } },
    },
  });
}

export async function classify(schoolId: string, rows: DmcRow[], year: number): Promise<Classified> {
  const existing = await loadExisting(schoolId);
  const byHash = new Map(existing.filter((s) => s.person.nationalIdHash).map((s) => [s.person.nationalIdHash!, s]));
  const byCode = new Map(existing.map((s) => [s.studentCode, s]));
  const seen = new Set<string>();
  const counts = Object.fromEntries(Object.keys(ROW_KIND).map((k) => [k, 0])) as Record<RowKind, number>;

  const planned = rows.map((row): Planned => {
    let s = byHash.get(row.idHash);
    let matchedByCode = false;
    if (!s) {
      // ID changed (e.g. G-code → real ID): same student number + first name + birth date
      const c = byCode.get(row.studentCode);
      if (c && c.person.firstName === row.firstName && (!row.birthDate || c.person.birthDate?.toISOString().slice(0, 10) === row.birthDate)) {
        s = c;
        matchedByCode = true;
      }
    }
    let kind: RowKind;
    const changes: string[] = [];
    if (!s) {
      kind = existing.length === 0 ? "INITIAL" : ENTRY_GRADES.includes(row.grade) ? "NEW" : "TRANSFER_IN";
    } else {
      seen.add(s.id);
      const last = s.enrollments[0];
      // enrollment of an EARLIER year (the new-year wizard may already have placed the student in this year)
      const prior = s.enrollments.find((e) => e.year.year < year);
      if (matchedByCode) changes.push("เลขประจำตัวประชาชนเปลี่ยน");
      if (s.person.firstName !== row.firstName || s.person.lastName !== row.lastName) changes.push(`ชื่อ-สกุล: ${s.person.firstName} ${s.person.lastName} → ${row.firstName} ${row.lastName}`);
      if (s.studentCode !== row.studentCode) changes.push(`เลขประจำตัว: ${s.studentCode} → ${row.studentCode}`);
      if (s.status === "GRADUATED") kind = "CONTINUE";
      else if (s.status !== "ACTIVE") kind = "RETURNED";
      else if (prior && prior.classroom.grade === row.grade && (last.year.year < year || last.classroom.grade !== row.grade)) kind = "REPEATED";
      else {
        if (last && (last.classroom.grade !== row.grade || last.classroom.room !== row.room)) {
          changes.push(`ชั้น/ห้อง: ${GRADE_LEVELS[last.classroom.grade as GradeKey]?.label ?? last.classroom.grade}/${last.classroom.room} → ${GRADE_LEVELS[row.grade].label}/${row.room}`);
        }
        // finished a stage last year and stays here for the next one (ม.3 → ม.4)
        const nextStage = prior && FINAL_GRADES.includes(prior.classroom.grade as GradeKey) && ENTRY_GRADES.includes(row.grade);
        kind = nextStage ? "CONTINUE" : changes.length ? "CHANGED" : "UNCHANGED";
      }
    }
    counts[kind]++;
    return { row, kind, studentId: s?.id, personId: s?.person.id, matchedByCode, changes };
  });

  const missing = existing
    .filter((s) => s.status === "ACTIVE" && !seen.has(s.id))
    .map((s) => {
      const last = s.enrollments[0];
      const grade = last?.classroom.grade ?? null;
      return {
        studentId: s.id,
        name: `${s.person.prefix ?? ""}${s.person.firstName} ${s.person.lastName}`,
        code: s.studentCode,
        grade,
        room: last?.classroom.room ?? null,
        year: last?.year.year ?? null,
        // last seen in a final grade of an EARLIER year → most likely graduated
        finalGrade: Boolean(grade && FINAL_GRADES.includes(grade as GradeKey) && last && last.year.year < year),
      };
    });

  return { planned, missing, counts };
}

/** "ข้อมูล ณ วันที่" for a year/round (round 3 = end of the school year). */
export function roundDate(year: number, round: number, reportDate?: string | null) {
  const ce = year - 543;
  if (round === 1) return new Date(Date.UTC(ce, 5, 10));
  if (round === 2) return new Date(Date.UTC(ce, 10, 10));
  return reportDate ? new Date(`${reportDate}T00:00:00Z`) : new Date(Date.UTC(ce + 1, 2, 31));
}

const EVENT_FOR: Partial<Record<RowKind, StudentEventKind>> = {
  NEW: "ENROLLED",
  TRANSFER_IN: "TRANSFERRED_IN",
  RETURNED: "RETURNED",
  CONTINUE: "ENROLLED",
  REPEATED: "REPEATED",
};

type ConfirmInput = {
  schoolId: string;
  importId: string;
  userId: string;
  year: number;
  round: number;
  dataDate: Date;
  rows: DmcRow[];
  /** "sync" = update registry + snapshot; "stats-only" = record official DMC snapshot/totals only without touching classrooms or enrollments */
  mode?: "sync" | "stats-only";
  /** action for missing students who finished a final grade last year, and for everyone else */
  missingFinal: MissingAction;
  missingOther: MissingAction;
  fileSchoolCode: string | null;
};

/** Apply a draft import in one transaction. Returns the counts that were written. */
export async function confirmImport(input: ConfirmInput) {
  const { schoolId, importId, userId, year, dataDate, rows } = input;
  const mode = input.mode ?? "sync";
  const { planned, missing, counts } = await classify(schoolId, rows, year);

  return tenantTx(
    schoolId,
    async (tx) => {
      // what this confirm changes, so the latest import can be undone (undoImport)
      const prevYear = await tx.academicYear.findUnique({ where: { schoolId_year: { schoolId, year } }, select: { id: true } });
      const prevCurrent = await tx.academicYear.findFirst({ where: { isCurrent: true }, select: { id: true } });

      // Stats-only mode: record official DMC census snapshot (10 มิ.ย. / 10 พ.ย.) without modifying classrooms, enrollments, or verified profiles
      if (mode === "stats-only") {
        const ay = await tx.academicYear.upsert({ where: { schoolId_year: { schoolId, year } }, create: { schoolId, year, isCurrent: !prevCurrent }, update: {}, select: { id: true } });
        const matched = planned.filter((p) => p.studentId);
        if (matched.length > 0) {
          await tx.studentSnapshot.createMany({
            data: matched.map((p) => ({
              schoolId,
              importId,
              studentId: p.studentId!,
              grade: p.row.grade,
              room: p.row.room,
              gender: p.row.gender,
              ageYears: p.row.age,
              weightKg: p.row.weight,
              heightCm: p.row.height,
              disadvantaged: p.row.disadvantages.length > 0,
              subdistrict: p.row.subdistrict,
              district: p.row.district,
            })),
            skipDuplicates: true,
          });
        }
        const byGrade: Record<string, { total: number; male: number; female: number }> = {};
        for (const r of rows) {
          const g = (byGrade[r.grade] ??= { total: 0, male: 0, female: 0 });
          g.total++;
          if (r.gender === "MALE") g.male++;
          else if (r.gender === "FEMALE") g.female++;
        }
        const summary = {
          ...counts,
          mode: "stats-only",
          total: rows.length,
          snapshotted: matched.length,
          missing: missing.length,
          missingClosed: 0,
          byGrade,
        };
        const dmcCodeSet = input.fileSchoolCode ? (await tx.school.updateMany({ where: { id: schoolId, dmcCode: null }, data: { dmcCode: input.fileSchoolCode } })).count > 0 : false;
        const undo: UndoData = {
          yearCreated: prevYear ? null : ay.id,
          prevCurrentId: prevCurrent?.id ?? null,
          roomsCreated: [],
          peopleCreated: [],
          before: { people: [], students: [], contacts: [] },
          enrollCreated: [],
          enrollUpdated: [],
          closed: [],
          dmcCodeSet,
        };
        await tx.dmcImport.updateMany({ where: { id: { not: importId }, undo: { not: Prisma.DbNull } }, data: { undo: Prisma.DbNull } });
        await tx.dmcImport.update({ where: { id: importId }, data: { status: "CONFIRMED", rows: Prisma.DbNull, yearId: ay.id, confirmedAt: new Date(), summary, undo: undo as unknown as Prisma.InputJsonValue } });
        await tx.auditLog.create({ data: { schoolId, userId, action: "dmc.import.confirm", detail: { importId, year, round: input.round, mode: "stats-only", rows: rows.length, snapshotted: matched.length } } });
        return summary;
      }

      const roomsBefore = new Set((await tx.classroom.findMany({ where: { year: { year } }, select: { id: true } })).map((c) => c.id));

      // 1. year (newest = current) + classrooms
      const ay = await tx.academicYear.upsert({ where: { schoolId_year: { schoolId, year } }, create: { schoolId, year }, update: {}, select: { id: true } });
      const newest = await tx.academicYear.findFirst({ orderBy: { year: "desc" }, select: { id: true } });
      await tx.academicYear.updateMany({ data: { isCurrent: false } });
      await tx.academicYear.update({ where: { id: newest!.id }, data: { isCurrent: true } });

      const roomKeys = [...new Set(rows.map((r) => `${r.grade}|${r.room}`))];
      await tx.classroom.createMany({
        data: roomKeys.map((k) => ({ schoolId, yearId: ay.id, grade: k.split("|")[0], room: Number(k.split("|")[1]) })),
        skipDuplicates: true,
      });
      const classrooms = await tx.classroom.findMany({ where: { yearId: ay.id }, select: { id: true, grade: true, room: true } });
      const classroomId = (g: string, r: number) => classrooms.find((c) => c.grade === g && c.room === r)!.id;

      // 2. people + students
      const personData = (r: DmcRow) => ({
        prefix: r.prefix,
        firstName: r.firstName,
        lastName: r.lastName,
        gender: r.gender,
        birthDate: r.birthDate ? new Date(`${r.birthDate}T00:00:00Z`) : null,
        nationality: r.nationality,
        ethnicity: r.ethnicity,
        religion: r.religion,
        bloodGroup: r.bloodGroup,
        nationalIdEnc: r.idEnc,
        nationalIdHash: r.idHash,
        nationalIdLast4: r.idLast4,
        houseNo: r.houseNo,
        moo: r.moo,
        road: r.road,
        subdistrict: r.subdistrict,
        district: r.district,
        province: r.province,
      });

      const oldIds = planned.filter((p) => p.studentId).map((p) => p.studentId!);
      const before = {
        people: await tx.person.findMany({ where: { student: { id: { in: oldIds } } } }),
        students: await tx.student.findMany({ where: { id: { in: oldIds } }, select: { id: true, studentCode: true, disadvantages: true, status: true } }),
        contacts: await tx.studentContact.findMany({ where: { studentId: { in: oldIds } } }),
      };
      const fresh = planned.filter((p) => !p.studentId);
      if (fresh.length) {
        const people = await tx.person.createManyAndReturn({ data: fresh.map((p) => ({ schoolId, ...personData(p.row) })), select: { id: true, nationalIdHash: true } });
        const pid = new Map(people.map((x) => [x.nationalIdHash, x.id]));
        const students = await tx.student.createManyAndReturn({
          data: fresh.map((p) => ({ schoolId, personId: pid.get(p.row.idHash)!, studentCode: p.row.studentCode, disadvantages: p.row.disadvantages })),
          select: { id: true, personId: true },
        });
        const sid = new Map(students.map((x) => [x.personId, x.id]));
        for (const p of fresh) {
          p.personId = pid.get(p.row.idHash)!;
          p.studentId = sid.get(p.personId)!;
        }
      }
      const freshSet = new Set(fresh);
      for (const p of planned.filter((x) => !freshSet.has(x))) {
        await tx.person.update({ where: { id: p.personId! }, data: personData(p.row) });
        await tx.student.update({
          where: { id: p.studentId! },
          data: { studentCode: p.row.studentCode, disadvantages: p.row.disadvantages, ...(p.kind === "RETURNED" || p.kind === "CONTINUE" ? { status: "ACTIVE" as StudentStatus } : {}) },
        });
      }

      // 3. contacts: merge with file's version while PRESERVING school-verified GPAX fields (parent 13-digit IDs, phone, prefix)
      const prevContactMap = new Map(before.contacts.map((c) => [`${c.studentId}|${c.role}`, c]));
      const ids = planned.map((p) => p.studentId!);
      await tx.studentContact.deleteMany({ where: { studentId: { in: ids } } });
      const contacts: Prisma.StudentContactCreateManyInput[] = [];
      for (const p of planned) {
        const { guardian: g, father: f, mother: m } = p.row;
        const mergeRole = (
          role: "GUARDIAN" | "FATHER" | "MOTHER",
          incoming: { firstName: string | null; lastName: string | null; occupation: string | null; relation?: string | null },
        ) => {
          const prev = prevContactMap.get(`${p.studentId!}|${role}`);
          const firstName = incoming.firstName || prev?.firstName || null;
          const lastName = incoming.lastName || prev?.lastName || null;
          if (!firstName && !lastName && !prev?.nationalIdEnc) return;
          contacts.push({
            schoolId,
            studentId: p.studentId!,
            role,
            prefix: prev?.prefix ?? null,
            firstName,
            lastName,
            occupation: incoming.occupation || prev?.occupation || null,
            relation: incoming.relation ?? prev?.relation ?? null,
            phone: prev?.phone ?? null,
            nationalIdEnc: prev?.nationalIdEnc ?? null,
            nationalIdHash: prev?.nationalIdHash ?? null,
            nationalIdLast4: prev?.nationalIdLast4 ?? null,
          });
        };
        mergeRole("GUARDIAN", g);
        mergeRole("FATHER", f);
        mergeRole("MOTHER", m);
      }
      if (contacts.length) await tx.studentContact.createMany({ data: contacts });

      // 4. enrollments for this year (keep เลขที่ when the room is unchanged; new numbers after the last one)
      const current = await tx.studentEnrollment.findMany({ where: { yearId: ay.id }, select: { id: true, studentId: true, classroomId: true, number: true } });
      const cur = new Map(current.map((e) => [e.studentId, e]));
      const nextNo = new Map<string, number>();
      for (const e of current) nextNo.set(e.classroomId, Math.max(nextNo.get(e.classroomId) ?? 0, e.number ?? 0));
      const ordered = [...planned].sort(
        (a, b) => (a.row.gender === b.row.gender ? 0 : a.row.gender === "MALE" ? -1 : 1) || a.row.studentCode.localeCompare(b.row.studentCode, undefined, { numeric: true }),
      );
      const creates: Prisma.StudentEnrollmentCreateManyInput[] = [];
      const enrollUpdated: { id: string; classroomId: string; number: number | null }[] = [];
      for (const p of ordered) {
        const cid = classroomId(p.row.grade, p.row.room);
        const e = cur.get(p.studentId!);
        if (e && e.classroomId === cid) continue;
        const no = (nextNo.get(cid) ?? 0) + 1;
        nextNo.set(cid, no);
        if (e) {
          enrollUpdated.push({ id: e.id, classroomId: e.classroomId, number: e.number });
          await tx.studentEnrollment.update({ where: { id: e.id }, data: { classroomId: cid, number: no } });
        }
        else creates.push({ schoolId, studentId: p.studentId!, yearId: ay.id, classroomId: cid, number: no });
      }
      const enrollCreated = creates.length ? (await tx.studentEnrollment.createManyAndReturn({ data: creates, select: { id: true } })).map((e) => e.id) : [];

      // 5. events (the file's facts) + missing students
      const events: Prisma.StudentEventCreateManyInput[] = [];
      for (const p of planned) {
        const kind = EVENT_FOR[p.kind];
        if (kind) events.push({ schoolId, studentId: p.studentId!, kind, date: dataDate, importId, createdById: userId });
        if (p.changes.some((c) => c.startsWith("ชื่อ-สกุล"))) events.push({ schoolId, studentId: p.studentId!, kind: "NAME_CHANGED", date: dataDate, importId, createdById: userId, note: p.changes.find((c) => c.startsWith("ชื่อ-สกุล")) });
      }
      const left: Record<string, string[]> = {};
      for (const m of missing) {
        const action = m.finalGrade ? input.missingFinal : input.missingOther;
        if (action === "KEEP") continue;
        (left[action] ??= []).push(m.studentId);
        events.push({ schoolId, studentId: m.studentId, kind: action, date: dataDate, importId, createdById: userId, note: "ไม่มีชื่อในไฟล์ DMC" });
      }
      for (const [status, sids] of Object.entries(left)) await tx.student.updateMany({ where: { id: { in: sids } }, data: { status: status as StudentStatus } });
      if (events.length) await tx.studentEvent.createMany({ data: events });

      // 6. frozen snapshot for statistics "ณ วันที่"
      await tx.studentSnapshot.createMany({
        data: planned.map((p) => ({
          schoolId,
          importId,
          studentId: p.studentId!,
          grade: p.row.grade,
          room: p.row.room,
          gender: p.row.gender,
          ageYears: p.row.age,
          weightKg: p.row.weight,
          heightCm: p.row.height,
          disadvantaged: p.row.disadvantages.length > 0,
          subdistrict: p.row.subdistrict,
          district: p.row.district,
        })),
      });

      const left_ = Object.values(left).reduce((n, a) => n + a.length, 0);
      const summary = { ...counts, missing: missing.length, missingClosed: left_ };
      const dmcCodeSet = input.fileSchoolCode ? (await tx.school.updateMany({ where: { id: schoolId, dmcCode: null }, data: { dmcCode: input.fileSchoolCode } })).count > 0 : false;
      const undo: UndoData = {
        yearCreated: prevYear ? null : ay.id,
        prevCurrentId: prevCurrent?.id ?? null,
        roomsCreated: classrooms.filter((c) => !roomsBefore.has(c.id)).map((c) => c.id),
        peopleCreated: fresh.map((p) => p.personId!),
        before,
        enrollCreated,
        enrollUpdated,
        closed: Object.values(left).flat(),
        dmcCodeSet,
      };
      // only the latest import can be undone: older undo data is dropped
      await tx.dmcImport.updateMany({ where: { id: { not: importId }, undo: { not: Prisma.DbNull } }, data: { undo: Prisma.DbNull } });
      await tx.dmcImport.update({ where: { id: importId }, data: { status: "CONFIRMED", rows: Prisma.DbNull, yearId: ay.id, confirmedAt: new Date(), summary, undo: undo as unknown as Prisma.InputJsonValue } });
      await tx.auditLog.create({ data: { schoolId, userId, action: "dmc.import.confirm", detail: { importId, year, round: input.round, rows: rows.length, ...summary } } });
      return summary;
    },
    { timeoutMs: 120_000 },
  );
}

/* ---------- undo the latest import (PLAN §19.3: 7 days) ---------- */

export const UNDO_DAYS = 7;

type UndoData = {
  yearCreated: string | null;
  prevCurrentId: string | null;
  roomsCreated: string[];
  peopleCreated: string[];
  before: {
    people: Record<string, unknown>[];
    students: { id: string; studentCode: string; disadvantages: string[]; status: StudentStatus }[];
    contacts: Record<string, unknown>[];
  };
  enrollCreated: string[];
  enrollUpdated: { id: string; classroomId: string; number: number | null }[];
  closed: string[];
  dmcCodeSet: boolean;
};

/** Can this import still be undone? (latest confirmed, has undo data, within 7 days) */
export async function undoableImportId(schoolId: string): Promise<string | null> {
  // undo data holds personal data: drop it once the 7 days are over
  await tenantDb(schoolId).dmcImport.updateMany({ where: { undo: { not: Prisma.DbNull }, confirmedAt: { lt: new Date(Date.now() - UNDO_DAYS * 864e5) } }, data: { undo: Prisma.DbNull } });
  const last = await tenantDb(schoolId).dmcImport.findFirst({ where: { status: "CONFIRMED" }, orderBy: { confirmedAt: "desc" }, select: { id: true, confirmedAt: true, undo: true } });
  if (!last?.undo || !last.confirmedAt || Date.now() - last.confirmedAt.getTime() > UNDO_DAYS * 864e5) return null;
  return last.id;
}

const DATE_FIELDS = ["birthDate", "createdAt", "updatedAt"];
const revive = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, DATE_FIELDS.includes(k) && typeof v === "string" ? new Date(v) : v]));

/** Put everything back as it was before the latest confirm. */
export async function undoImport(schoolId: string, importId: string, userId: string) {
  if ((await undoableImportId(schoolId)) !== importId) throw new Error("ย้อนได้เฉพาะการนำเข้าครั้งล่าสุด ภายใน 7 วัน");
  return tenantTx(
    schoolId,
    async (tx) => {
      const imp = await tx.dmcImport.findUniqueOrThrow({ where: { id: importId }, select: { undo: true, year: true, round: true } });
      const u = imp.undo as unknown as UndoData;
      await tx.studentEvent.deleteMany({ where: { importId } });
      await tx.studentSnapshot.deleteMany({ where: { importId } });
      if (u.enrollCreated.length) await tx.studentEnrollment.deleteMany({ where: { id: { in: u.enrollCreated } } });
      for (const e of u.enrollUpdated) await tx.studentEnrollment.update({ where: { id: e.id }, data: { classroomId: e.classroomId, number: e.number } });
      const oldIds = u.before.students.map((x) => x.id);
      await tx.studentContact.deleteMany({ where: { studentId: { in: oldIds } } });
      if (u.before.contacts.length) await tx.studentContact.createMany({ data: u.before.contacts.map(revive) as Prisma.StudentContactCreateManyInput[] });
      for (const p of u.before.people) {
        const { id, ...data } = revive(p) as { id: string } & Record<string, unknown>;
        await tx.person.update({ where: { id }, data: data as Prisma.PersonUpdateInput });
      }
      for (const st of u.before.students) await tx.student.update({ where: { id: st.id }, data: { studentCode: st.studentCode, disadvantages: st.disadvantages, status: st.status } });
      if (u.closed.length) await tx.student.updateMany({ where: { id: { in: u.closed } }, data: { status: "ACTIVE" } });
      if (u.peopleCreated.length) await tx.person.deleteMany({ where: { id: { in: u.peopleCreated } } }); // cascades students, enrollments, contacts
      if (u.roomsCreated.length) await tx.classroom.deleteMany({ where: { id: { in: u.roomsCreated }, enrollments: { none: {} } } });
      await tx.dmcImport.update({ where: { id: importId }, data: { status: "UNDONE", undo: Prisma.DbNull, undoneAt: new Date(), yearId: null } });
      if (u.yearCreated && (await tx.dmcImport.count({ where: { yearId: u.yearCreated, status: "CONFIRMED" } })) === 0) {
        await tx.academicYear.deleteMany({ where: { id: u.yearCreated, setup: { equals: Prisma.DbNull } } });
      }
      if (u.prevCurrentId && (await tx.academicYear.findUnique({ where: { id: u.prevCurrentId } }))) {
        await tx.academicYear.updateMany({ data: { isCurrent: false } });
        await tx.academicYear.update({ where: { id: u.prevCurrentId }, data: { isCurrent: true } });
      }
      if (u.dmcCodeSet && (await tx.dmcImport.count({ where: { status: "CONFIRMED" } })) === 0) await tx.school.updateMany({ where: { id: schoolId }, data: { dmcCode: null } });
      await tx.auditLog.create({ data: { schoolId, userId, action: "dmc.import.undo", detail: { importId, year: imp.year, round: imp.round } } });
      return { year: imp.year, round: imp.round };
    },
    { timeoutMs: 120_000 },
  );
}
