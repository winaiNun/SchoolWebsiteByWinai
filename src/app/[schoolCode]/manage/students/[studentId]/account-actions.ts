"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { provisionOneStudentAccount, resetStudentPassword, setStudentPassword } from "@/core/students/accounts";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";

export type StudentFormState = { ok?: string; error?: string };

const UUID = /^[0-9a-f-]{36}$/i;

async function guard(schoolCode: string, studentId: string) {
  const { school, session } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!UUID.test(studentId)) throw new Error("bad id");
  return { school, session, tdb: tenantDb(school.id) };
}

function done(schoolCode: string, studentId: string) {
  revalidatePath(`/${schoolCode}/manage/students/${studentId}`);
  revalidatePath(`/${schoolCode}/manage/students/accounts`);
}

export async function createStudentAccountAction(schoolCode: string, studentId: string): Promise<StudentFormState> {
  const { school, session, tdb } = await guard(schoolCode, studentId);
  const r = await provisionOneStudentAccount(school, studentId);
  if (r.noBirthDate.length) return { error: "ยังไม่มีวันเกิด — เพิ่มวันเกิดในข้อมูลพื้นฐานก่อน (ใช้เป็นรหัสผ่านเริ่มต้น)" };
  if (r.conflict.length) return { error: r.conflict[0].reason };
  if (r.already) return { error: "นักเรียนคนนี้มีบัญชีอยู่แล้ว" };
  await tdb.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "student.accounts.create", detail: { studentId, created: r.created } } });
  done(schoolCode, studentId);
  return { ok: "สร้างบัญชีแล้ว — รหัสผ่านเริ่มต้นคือวันเกิด (วว ดด ปปปป พ.ศ.)" };
}

export async function resetToBirthDateAction(schoolCode: string, studentId: string): Promise<StudentFormState> {
  const { school, session, tdb } = await guard(schoolCode, studentId);
  const r = await resetStudentPassword(school.id, studentId);
  if ("error" in r) return { error: r.error };
  await tdb.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "student.accounts.reset", detail: { studentId } } });
  done(schoolCode, studentId);
  return { ok: "รีเซ็ตรหัสผ่านเป็นวันเกิดแล้ว — นักเรียนต้องตั้งรหัสใหม่เมื่อเข้าระบบ" };
}

/** Admin types a new password for the student (e.g. forgot it, no birth date on file). */
export async function setStudentPasswordAction(schoolCode: string, studentId: string, _prev: StudentFormState, form: FormData): Promise<StudentFormState> {
  const { school, session, tdb } = await guard(schoolCode, studentId);
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const mustChange = form.get("mustChange") === "on";
  if (password !== confirm) return { error: "ยืนยันรหัสผ่านไม่ตรงกัน" };
  const r = await setStudentPassword(school.id, studentId, password, mustChange);
  if ("error" in r) return { error: r.error };
  await tdb.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "student.accounts.setPassword", detail: { studentId, mustChange } } });
  done(schoolCode, studentId);
  return { ok: mustChange ? "ตั้งรหัสผ่านใหม่แล้ว — นักเรียนต้องเปลี่ยนเองเมื่อเข้าระบบครั้งถัดไป" : "ตั้งรหัสผ่านใหม่แล้ว" };
}

const GENDERS = ["MALE", "FEMALE"] as const;
const BLOOD = ["A", "B", "AB", "O"];

/** Edit the DMC basic info. The next DMC import overwrites these fields — the page says so. */
export async function updateStudentBasicInfo(schoolCode: string, studentId: string, _prev: StudentFormState, form: FormData): Promise<StudentFormState> {
  const { school, session } = await guard(schoolCode, studentId);
  const t = (k: string, max = 100) => {
    const v = String(form.get(k) ?? "").trim();
    return v ? v.slice(0, max) : null;
  };
  const firstName = t("firstName");
  const lastName = t("lastName");
  if (!firstName || !lastName) return { error: "กรุณากรอกชื่อและนามสกุล" };
  const genderRaw = t("gender");
  const gender = GENDERS.find((g) => g === genderRaw) ?? null;
  const blood = t("bloodGroup", 3)?.toUpperCase() ?? null;
  if (blood && !BLOOD.includes(blood)) return { error: "กลุ่มเลือดไม่ถูกต้อง" };

  const birthRaw = t("birthDate", 10);
  let birthDate: Date | null = null;
  if (birthRaw) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthRaw)) return { error: "วันเกิดไม่ถูกต้อง" };
    birthDate = new Date(`${birthRaw}T00:00:00Z`);
    const y = birthDate.getUTCFullYear();
    if (Number.isNaN(birthDate.getTime()) || y < 1950 || birthDate > new Date()) return { error: "วันเกิดไม่ถูกต้อง" };
  }

  const data = {
    prefix: t("prefix", 30),
    firstName,
    lastName,
    gender,
    birthDate,
    nationality: t("nationality", 50),
    ethnicity: t("ethnicity", 50),
    religion: t("religion", 50),
    bloodGroup: blood,
    houseNo: t("houseNo", 50),
    moo: t("moo", 20),
    road: t("road"),
    subdistrict: t("subdistrict"),
    district: t("district"),
    province: t("province"),
  };

  const changed = await tenantTx(school.id, async (tx) => {
    const s = await tx.student.findUnique({ where: { id: studentId }, select: { userId: true, person: true } });
    if (!s) return null;
    const before = s.person as unknown as Record<string, unknown>;
    const fields = Object.keys(data).filter((k) => {
      const a = before[k];
      const b = (data as Record<string, unknown>)[k];
      return (a instanceof Date ? a.toISOString() : a ?? null) !== (b instanceof Date ? b.toISOString() : b ?? null);
    });
    if (!fields.length) return [];
    await tx.person.update({ where: { id: s.person.id }, data });
    // keep the login display name in step with the register
    if (s.userId && (fields.includes("prefix") || fields.includes("firstName") || fields.includes("lastName"))) {
      await tx.user.update({ where: { id: s.userId }, data: { name: `${data.prefix ?? ""}${firstName} ${lastName}`.trim() } });
    }
    // field names only — never the personal values themselves
    await tx.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "student.basicInfo", detail: { studentId, fields } } });
    return fields;
  });
  if (changed === null) return { error: "ไม่พบนักเรียน" };
  if (!changed.length) return { ok: "ไม่มีข้อมูลที่เปลี่ยนแปลง" };
  done(schoolCode, studentId);
  // names/gender feed the public student-stats box
  await refreshSite(schoolCode);
  return { ok: `บันทึกแล้ว (${changed.length} ช่อง)` };
}
