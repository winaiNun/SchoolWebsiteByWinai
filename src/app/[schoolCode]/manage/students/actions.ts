"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { confirmImport, MISSING_ACTIONS, roundDate, type MissingAction } from "@/core/students/dmc-import";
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
