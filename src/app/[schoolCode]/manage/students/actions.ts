"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { confirmImport, MISSING_ACTIONS, roundDate, undoImport, type MissingAction } from "@/core/students/dmc-import";
import { applyNewYear, undoNewYear } from "@/core/years/new-year";
import type { DmcRow } from "@/core/students/dmc-parse";
import { MANUAL_EVENTS, STATUS_AFTER, isFieldGroup, isSelfEditField } from "@/core/students/meta";
import { parseBangkokLocal } from "@/core/thai-date";
import { Prisma, type StudentEventKind } from "@/generated/prisma/client";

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

  const missingFinal = String(form.get("missingFinal") ?? "KEEP");
  const missingOther = String(form.get("missingOther") ?? "KEEP");
  if (!isMissingAction(missingFinal) || !isMissingAction(missingOther)) return { error: "เลือกการจัดการนักเรียนที่ไม่มีชื่อในไฟล์" };

  try {
    await confirmImport({
      schoolId: school.id,
      importId: id,
      userId: session.user.id,
      year: imp.year,
      round: imp.round,
      dataDate: imp.dataDate,
      rows: imp.rows as unknown as DmcRow[],
      missingFinal,
      missingOther,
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
