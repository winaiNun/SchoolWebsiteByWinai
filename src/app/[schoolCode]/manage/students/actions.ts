"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { confirmImport, MISSING_ACTIONS, roundDate, undoImport, type MissingAction } from "@/core/students/dmc-import";
import { applyNewYear, undoNewYear } from "@/core/years/new-year";
import { defaultTerms } from "@/core/years/terms";
import type { DmcRow } from "@/core/students/dmc-parse";
import { MANUAL_EVENTS, STATUS_AFTER, isFieldGroup, isSelfEditField } from "@/core/students/meta";
import { parseBangkokLocal } from "@/core/thai-date";
import { validateNationalId } from "@/core/thai-id";
import { encryptId, idHash } from "@/core/students/pii";
import { Prisma, type ContactRole, type StudentEventKind } from "@/generated/prisma/client";

export type StudentsState = { ok?: string; error?: string };
const UUID = /^[0-9a-f-]{36}$/i;
const admin = (code: string) => requireSchoolMember(code, ["SCHOOL_ADMIN"]);
const isMissingAction = (v: string): v is MissingAction => v in MISSING_ACTIONS;

/** Change the year/round of a draft (when the file name didn't say). */
export async function updateDraftMeta(schoolCode: string, form: FormData) {
  const { school } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  const year = Number(form.get("year"));
  const round = Number(form.get("round"));
  if (!UUID.test(id) || !Number.isInteger(year) || year < 2550 || year > 2650 || ![1, 2, 3].includes(round)) return;
  const tdb = tenantDb(school.id);
  const imp = await tdb.dmcImport.findFirst({ where: { id, status: "DRAFT" }, select: { summary: true } });
  if (!imp) return;
  const reportDate = (imp.summary as { reportDate?: string } | null)?.reportDate ?? null;
  await tdb.dmcImport.update({ where: { id }, data: { year, round, dataDate: roundDate(year, round, reportDate) } });
  revalidatePath(`/${schoolCode}/manage/students/import/${id}`);
}

export async function cancelImport(schoolCode: string, form: FormData) {
  const { school } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  await tenantDb(school.id).dmcImport.updateMany({ where: { id, status: "DRAFT" }, data: { status: "CANCELLED", rows: Prisma.DbNull } });
  redirect(`/${schoolCode}/manage/students/import`);
}

export async function confirmDmcImport(schoolCode: string, _prev: StudentsState, form: FormData): Promise<StudentsState> {
  const { school, session } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return { error: "ไม่พบการนำเข้า" };
  const tdb = tenantDb(school.id);
  const imp = await tdb.dmcImport.findFirst({ where: { id, status: "DRAFT" } });
  if (!imp?.rows) return { error: "การนำเข้านี้ถูกยืนยันหรือยกเลิกไปแล้ว" };
  if (imp.year < 2550) return { error: "กรุณาระบุปีการศึกษาก่อน" };

  const fileSchoolCode = (imp.summary as { fileSchoolCode?: string | null } | null)?.fileSchoolCode ?? null;
  const dmcCode = (await tdb.school.findUnique({ where: { id: school.id }, select: { dmcCode: true } }))?.dmcCode ?? null;
  if (dmcCode && fileSchoolCode && dmcCode !== fileSchoolCode) return { error: `รหัสโรงเรียนในไฟล์ (${fileSchoolCode}) ไม่ตรงกับโรงเรียนนี้ (${dmcCode})` };
  if (!dmcCode && form.get("confirmSchool") !== "on") return { error: "กรุณายืนยันว่าไฟล์นี้เป็นของโรงเรียนนี้" };

  const modeRaw = String(form.get("mode") ?? "sync");
  const mode: "sync" | "stats-only" = modeRaw === "stats-only" ? "stats-only" : "sync";
  const missingFinal = String(form.get("missingFinal") ?? "KEEP");
  const missingOther = String(form.get("missingOther") ?? "KEEP");
  if (mode === "sync" && (!isMissingAction(missingFinal) || !isMissingAction(missingOther))) {
    return { error: "เลือกการจัดการนักเรียนที่ไม่มีชื่อในไฟล์" };
  }

  try {
    await confirmImport({
      schoolId: school.id,
      importId: id,
      userId: session.user.id,
      year: imp.year,
      round: imp.round,
      dataDate: imp.dataDate,
      rows: imp.rows as unknown as DmcRow[],
      mode,
      missingFinal: isMissingAction(missingFinal) ? missingFinal : "KEEP",
      missingOther: isMissingAction(missingOther) ? missingOther : "KEEP",
      fileSchoolCode,
    });
  } catch (e) {
    console.error("dmc confirm", e);
    return { error: "บันทึกไม่สำเร็จ ไม่มีข้อมูลใดถูกเปลี่ยน — ลองใหม่อีกครั้ง" };
  }
  await refreshSite(schoolCode); // public "สารสนเทศนักเรียน"
  revalidatePath(`/${schoolCode}/manage/students`, "layout");
  redirect(`/${schoolCode}/manage/students?imported=${id}`);
}

/** Admin records a status change by hand (ย้ายออก, ลาออก, กลับเข้าเรียน, …). */
export async function recordStudentEvent(schoolCode: string, _prev: StudentsState, form: FormData): Promise<StudentsState> {
  const { school, session } = await admin(schoolCode);
  const studentId = String(form.get("studentId") ?? "");
  const kind = String(form.get("kind") ?? "") as StudentEventKind;
  const dateStr = String(form.get("date") ?? "").slice(0, 10);
  // @db.Date column: store the calendar day itself (UTC midnight), not Bangkok midnight (= previous day in UTC)
  const date = parseBangkokLocal(dateStr) ? new Date(`${dateStr}T00:00:00Z`) : null;
  if (!UUID.test(studentId)) return { error: "ไม่พบนักเรียน" };
  if (!MANUAL_EVENTS.includes(kind)) return { error: "เลือกเหตุการณ์" };
  if (!date) return { error: "เลือกวันที่" };
  const note = String(form.get("note") ?? "").trim().slice(0, 300) || null;
  const reference = String(form.get("reference") ?? "").trim().slice(0, 100) || null;

  const done = await tenantTx(school.id, async (tx) => {
    const s = await tx.student.findUnique({ where: { id: studentId }, select: { id: true, status: true } });
    if (!s) return false;
    await tx.studentEvent.create({ data: { schoolId: school.id, studentId, kind, date, note, reference, createdById: session.user.id } });
    const status = STATUS_AFTER[kind];
    if (status) await tx.student.update({ where: { id: studentId }, data: { status } });
    await tx.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "student.event", detail: { studentId, kind, from: s.status, to: status ?? s.status } } });
    return true;
  });
  if (!done) return { error: "ไม่พบนักเรียน" };
  revalidatePath(`/${schoolCode}/manage/students`, "layout");
  return { ok: "บันทึกแล้ว" };
}

/** Which field groups teachers may export (PLAN §19.6). */
export async function saveExportPolicy(schoolCode: string, _prev: StudentsState, form: FormData): Promise<StudentsState> {
  const { school, session } = await admin(schoolCode);
  const groups = ["general", ...form.getAll("groups").map(String).filter((g) => isFieldGroup(g) && g !== "general")];
  await tenantTx(school.id, async (tx) => {
    await tx.schoolSettings.upsert({ where: { schoolId: school.id }, create: { schoolId: school.id, studentExportGroups: groups }, update: { studentExportGroups: groups } });
    await tx.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "student.exportPolicy", detail: { groups } } });
  });
  revalidatePath(`/${schoolCode}/manage/students`);
  return { ok: "บันทึกแล้ว" };
}

/** Which parts students may edit themselves (used once student accounts exist, PLAN §19.6). */
export async function saveSelfEditPolicy(schoolCode: string, _prev: StudentsState, form: FormData): Promise<StudentsState> {
  const { school, session } = await admin(schoolCode);
  const fields = [...new Set(form.getAll("fields").map(String).filter(isSelfEditField))];
  const approval = form.get("approval") === "on";
  await tenantTx(school.id, async (tx) => {
    await tx.schoolSettings.upsert({
      where: { schoolId: school.id },
      create: { schoolId: school.id, studentEditFields: fields, studentEditApproval: approval },
      update: { studentEditFields: fields, studentEditApproval: approval },
    });
    await tx.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "student.selfEditPolicy", detail: { fields, approval } } });
  });
  revalidatePath(`/${schoolCode}/manage/students`);
  return { ok: "บันทึกแล้ว" };
}

/** Undo the latest confirmed DMC import (within 7 days). */
export async function undoLastImport(schoolCode: string, form: FormData) {
  const { school, session } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  await undoImport(school.id, id, session.user.id);
  await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage/students`, "layout");
}

/* ---------- academic years, terms, new-year wizard ---------- */

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function saveTerms(schoolCode: string, _prev: StudentsState, form: FormData): Promise<StudentsState> {
  const { school } = await admin(schoolCode);
  const yearId = String(form.get("yearId") ?? "");
  if (!UUID.test(yearId)) return { error: "ไม่พบปีการศึกษา" };
  const terms: { number: number; start: string; end: string }[] = [];
  for (const n of [1, 2, 3]) {
    const start = String(form.get(`start${n}`) ?? "");
    const end = String(form.get(`end${n}`) ?? "");
    if (!start && !end) continue;
    if (!DATE.test(start) || !DATE.test(end) || start > end) return { error: `วันที่ภาคเรียนที่ ${n} ไม่ถูกต้อง` };
    terms.push({ number: n, start, end });
  }
  await tenantTx(school.id, async (tx) => {
    if (!(await tx.academicYear.findUnique({ where: { id: yearId } }))) return;
    await tx.term.deleteMany({ where: { yearId, number: { notIn: terms.map((t) => t.number) } } });
    for (const t of terms) {
      const data = { startDate: new Date(`${t.start}T00:00:00Z`), endDate: new Date(`${t.end}T00:00:00Z`) };
      await tx.term.upsert({ where: { yearId_number: { yearId, number: t.number } }, create: { schoolId: school.id, yearId, number: t.number, ...data }, update: data });
    }
  });
  revalidatePath(`/${schoolCode}/manage/students/years`);
  return { ok: "บันทึกภาคเรียนแล้ว" };
}

export async function setCurrentYear(schoolCode: string, form: FormData) {
  const { school } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  await tenantTx(school.id, async (tx) => {
    if (!(await tx.academicYear.findUnique({ where: { id } }))) return;
    await tx.academicYear.updateMany({ data: { isCurrent: false } });
    await tx.academicYear.update({ where: { id }, data: { isCurrent: true } });
  });
  revalidatePath(`/${schoolCode}/manage/students`, "layout");
}

export async function runNewYear(schoolCode: string, _prev: StudentsState, form: FormData): Promise<StudentsState> {
  const { school, session } = await admin(schoolCode);
  const terms = [1, 2]
    .map((n) => ({ number: n, start: String(form.get(`start${n}`) ?? ""), end: String(form.get(`end${n}`) ?? "") }))
    .filter((t) => DATE.test(t.start) && DATE.test(t.end) && t.start <= t.end);
  try {
    const r = await applyNewYear(school.id, session.user.id, { graduate: form.get("graduate") === "on", terms });
    await refreshSite(schoolCode);
    revalidatePath(`/${schoolCode}/manage/students`, "layout");
    return { ok: `ขึ้นปีการศึกษา ${r.year} แล้ว: เลื่อนชั้น ${r.promoted} คน${r.graduated ? ` · บันทึกจบช่วงชั้น ${r.graduated} คน` : ""}` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "ขึ้นปีใหม่ไม่สำเร็จ" };
  }
}

export async function cancelNewYear(schoolCode: string, form: FormData) {
  const { school, session } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  await undoNewYear(school.id, session.user.id, id);
  await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage/students`, "layout");
}

/** Safely delete an empty AcademicYear (no students, no DMC imports, no timetable slots, no course enrollments). */
export async function deleteAcademicYear(schoolCode: string, form: FormData) {
  const { school, session } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;

  await tenantTx(school.id, async (tx) => {
    const y = await tx.academicYear.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            enrollments: true,
            imports: { where: { status: "CONFIRMED" } },
            timetableSlots: true,
            courseEnrollments: true,
          },
        },
      },
    });
    if (!y) return;
    if (y._count.enrollments > 0 || y._count.imports > 0 || y._count.timetableSlots > 0 || y._count.courseEnrollments > 0) {
      return;
    }

    const wasCurrent = y.isCurrent;
    await tx.academicYear.delete({ where: { id } });

    if (wasCurrent) {
      const latest = await tx.academicYear.findFirst({ orderBy: { year: "desc" }, select: { id: true } });
      if (latest) {
        await tx.academicYear.update({ where: { id: latest.id }, data: { isCurrent: true } });
      }
    }

    await tx.auditLog.create({
      data: { schoolId: school.id, userId: session.user.id, action: "academic_year.delete", detail: { year: y.year } },
    });
  });

  await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage/students`, "layout");
  revalidatePath(`/${schoolCode}/manage/academic`, "layout");
}

/** Create an empty AcademicYear manually (with default Terms 1 & 2 and optional classroom structure copy) for early timetable/curriculum planning. */
export async function createManualAcademicYear(schoolCode: string, _prev: StudentsState, form: FormData): Promise<StudentsState> {
  const { school } = await admin(schoolCode);
  const year = Number(form.get("year"));
  if (!Number.isInteger(year) || year < 2540 || year > 2650) {
    return { error: "กรุณาระบุปีการศึกษา พ.ศ. 4 หลัก (เช่น 2570)" };
  }
  const makeCurrent = form.get("makeCurrent") === "on";
  const copyClassrooms = form.get("copyClassrooms") === "on";

  const res = await tenantTx(school.id, async (tx) => {
    const existing = await tx.academicYear.findUnique({ where: { schoolId_year: { schoolId: school.id, year } } });
    if (existing) return { error: `มีปีการศึกษา ${year} อยู่ในระบบแล้ว` };

    const currentYear = await tx.academicYear.findFirst({ where: { isCurrent: true }, include: { classrooms: true } });
    const shouldBeCurrent = makeCurrent || !currentYear;
    if (shouldBeCurrent) {
      await tx.academicYear.updateMany({ data: { isCurrent: false } });
    }

    const created = await tx.academicYear.create({
      data: {
        schoolId: school.id,
        year,
        isCurrent: shouldBeCurrent,
        terms: {
          create: defaultTerms(year).map((t) => ({
            schoolId: school.id,
            number: t.number,
            startDate: new Date(`${t.start}T00:00:00Z`),
            endDate: new Date(`${t.end}T00:00:00Z`),
          })),
        },
      },
    });

    let copiedRooms = 0;
    if (copyClassrooms && currentYear && currentYear.classrooms.length > 0) {
      await tx.classroom.createMany({
        data: currentYear.classrooms.map((c) => ({
          schoolId: school.id,
          yearId: created.id,
          grade: c.grade,
          room: c.room,
        })),
        skipDuplicates: true,
      });
      copiedRooms = currentYear.classrooms.length;
    }
    return { ok: `สร้างปีการศึกษา ${year} พร้อมภาคเรียนที่ 1–2 แล้ว${copiedRooms ? ` (คัดลอกโครงสร้าง ${copiedRooms} ห้องเรียน)` : ""}` };
  });

  if (res.error) return res;
  await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage/students`, "layout");
  revalidatePath(`/${schoolCode}/manage/academic`, "layout");
  return res;
}

/** Update student GPAX/ปพ.1 profile + Father/Mother/Guardian 13-digit National IDs with Mod-11 checksum & duplicate guard. */
export async function saveStudentGpaxProfile(
  schoolCode: string,
  _prev: StudentsState,
  form: FormData,
): Promise<StudentsState> {
  const { school, session } = await admin(schoolCode);
  const studentId = String(form.get("studentId") ?? "");
  if (!UUID.test(studentId)) return { error: "ไม่พบนักเรียน" };

  const trim = (k: string, max = 120) => {
    const v = String(form.get(k) ?? "").trim();
    return v ? v.slice(0, max) : null;
  };

  // Validate Student National ID (if entered)
  const studentIdRaw = String(form.get("studentNationalId") ?? "").trim();
  const studentIdCheck = validateNationalId(studentIdRaw, { allowGCode: true, required: false });
  if (!studentIdCheck.ok) return { error: `เลขบัตรนักเรียน: ${studentIdCheck.error}` };

  // Validate Parent/Guardian National IDs (if entered)
  const roles: { key: ContactRole; prefix: string; label: string }[] = [
    { key: "FATHER", prefix: "father", label: "บิดา" },
    { key: "MOTHER", prefix: "mother", label: "มารดา" },
    { key: "GUARDIAN", prefix: "guardian", label: "ผู้ปกครอง" },
  ];

  const parsedContacts: {
    role: ContactRole;
    prefix: string | null;
    firstName: string | null;
    lastName: string | null;
    occupation: string | null;
    relation: string | null;
    phone: string | null;
    nationalId: string;
  }[] = [];

  // "บิดา/มารดาเป็นผู้ปกครอง": the guardian is copied from that parent after saving (ID card included,
  // which the form cannot send back because it only holds the last 4 digits)
  const guardianFromRaw = String(form.get("guardianFrom") ?? "");
  const guardianFrom: "FATHER" | "MOTHER" | null = guardianFromRaw === "FATHER" || guardianFromRaw === "MOTHER" ? guardianFromRaw : null;

  for (const r of roles) {
    if (r.key === "GUARDIAN" && guardianFrom) continue;
    const nidRaw = String(form.get(`${r.prefix}NationalId`) ?? "").trim();
    const nidCheck = validateNationalId(nidRaw, { allowGCode: false, required: false });
    if (!nidCheck.ok) return { error: `เลขบัตร${r.label}: ${nidCheck.error}` };
    if (nidCheck.normalized && studentIdCheck.normalized && nidCheck.normalized === studentIdCheck.normalized) {
      return { error: `เลขบัตร${r.label}ต้องไม่ซ้ำกับเลขบัตรของนักเรียน` };
    }
    parsedContacts.push({
      role: r.key,
      prefix: trim(`${r.prefix}Prefix`, 30),
      firstName: trim(`${r.prefix}FirstName`, 100),
      lastName: trim(`${r.prefix}LastName`, 100),
      occupation: trim(`${r.prefix}Occupation`, 100),
      relation: r.key === "GUARDIAN" ? trim("guardianRelation", 60) : null,
      phone: trim(`${r.prefix}Phone`, 40),
      nationalId: nidCheck.normalized,
    });
  }

  // Father & Mother cannot share the exact same 13-digit national ID
  const fatherNid = parsedContacts.find((c) => c.role === "FATHER")?.nationalId;
  const motherNid = parsedContacts.find((c) => c.role === "MOTHER")?.nationalId;
  if (fatherNid && motherNid && fatherNid === motherNid) {
    return { error: "เลขประจำตัวประชาชนของบิดาและมารดาต้องไม่ซ้ำกัน" };
  }

  if (guardianFrom) {
    const src = parsedContacts.find((c) => c.role === guardianFrom);
    if (!src?.firstName) return { error: `กรอกชื่อ${guardianFrom === "FATHER" ? "บิดา" : "มารดา"}ก่อน จึงจะใช้เป็นผู้ปกครองได้` };
  }

  const verifyChecked = form.get("markVerified") === "on";

  const result = await tenantTx(school.id, async (tx) => {
    const student = await tx.student.findUnique({
      where: { id: studentId },
      include: { person: true, contacts: true },
    });
    if (!student) return { error: "ไม่พบข้อมูลนักเรียน" };

    // Duplicate check for student's National ID across the school
    let studentIdUpdate: { nationalIdEnc?: string; nationalIdHash?: string; nationalIdLast4?: string } = {};
    if (studentIdCheck.normalized) {
      const hash = idHash(studentIdCheck.normalized);
      const dup = await tx.person.findFirst({
        where: { nationalIdHash: hash, id: { not: student.personId } },
        select: { firstName: true, lastName: true },
      });
      if (dup) {
        return { error: `เลขประจำตัวประชาชนนี้ซ้ำกับบุคคลในระบบแล้ว (${dup.firstName} ${dup.lastName})` };
      }
      studentIdUpdate = {
        nationalIdEnc: encryptId(studentIdCheck.normalized),
        nationalIdHash: hash,
        nationalIdLast4: studentIdCheck.normalized.slice(-4),
      };
    }

    // Check against student's existing nationalIdHash for parent IDs
    const effectiveStudentHash = studentIdUpdate.nationalIdHash ?? student.person.nationalIdHash;
    for (const c of parsedContacts) {
      if (c.nationalId && effectiveStudentHash && idHash(c.nationalId) === effectiveStudentHash) {
        return { error: `เลขบัตรผู้ปกครอง (${c.role}) ต้องไม่ซ้ำกับเลขบัตรของนักเรียน` };
      }
    }

    await tx.person.update({
      where: { id: student.personId },
      data: {
        firstNameEn: trim("firstNameEn", 100),
        lastNameEn: trim("lastNameEn", 100),
        phone: trim("studentPhone", 40),
        email: trim("studentEmail", 120),
        ...studentIdUpdate,
      },
    });

    await tx.student.update({
      where: { id: student.id },
      data: {
        previousSchool: trim("previousSchool", 160),
        profileVerifiedAt: verifyChecked ? new Date() : student.profileVerifiedAt,
      },
    });

    for (const c of parsedContacts) {
      const existing = student.contacts.find((x) => x.role === c.role);
      const hasAnyValue = Boolean(c.prefix || c.firstName || c.lastName || c.occupation || c.phone || c.relation || c.nationalId || existing?.nationalIdEnc);
      if (!hasAnyValue) continue;
      const nidFields = c.nationalId
        ? {
            nationalIdEnc: encryptId(c.nationalId),
            nationalIdHash: idHash(c.nationalId),
            nationalIdLast4: c.nationalId.slice(-4),
          }
        : {};
      await tx.studentContact.upsert({
        where: { studentId_role: { studentId: student.id, role: c.role } },
        create: {
          schoolId: school.id,
          studentId: student.id,
          role: c.role,
          prefix: c.prefix,
          firstName: c.firstName,
          lastName: c.lastName,
          occupation: c.occupation,
          relation: c.relation,
          phone: c.phone,
          ...nidFields,
        },
        update: {
          prefix: c.prefix,
          firstName: c.firstName,
          lastName: c.lastName,
          occupation: c.occupation,
          relation: c.relation,
          phone: c.phone,
          ...nidFields,
        },
      });
    }

    if (guardianFrom) {
      const src = await tx.studentContact.findUnique({ where: { studentId_role: { studentId: student.id, role: guardianFrom } } });
      if (src) {
        const copy = {
          prefix: src.prefix,
          firstName: src.firstName,
          lastName: src.lastName,
          occupation: src.occupation,
          phone: src.phone,
          relation: guardianFrom === "FATHER" ? "บิดา" : "มารดา",
          nationalIdEnc: src.nationalIdEnc,
          nationalIdHash: src.nationalIdHash,
          nationalIdLast4: src.nationalIdLast4,
        };
        await tx.studentContact.upsert({
          where: { studentId_role: { studentId: student.id, role: "GUARDIAN" } },
          create: { schoolId: school.id, studentId: student.id, role: "GUARDIAN", ...copy },
          update: copy,
        });
      }
    }

    await tx.auditLog.create({
      data: {
        schoolId: school.id,
        userId: session.user.id,
        action: "student.gpax_profile.update",
        detail: { studentId: student.id, verified: verifyChecked, guardianFrom },
      },
    });
    return { ok: "บันทึกข้อมูลประวัติ GPAX และเลขบัตรผู้ปกครองเรียบร้อยแล้ว" };
  });

  if (result.error) return result;
  revalidatePath(`/${schoolCode}/manage/students/${studentId}`);
  revalidatePath(`/${schoolCode}/manage/students`);
  return result;
}
