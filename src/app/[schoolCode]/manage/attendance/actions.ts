"use server";

import { revalidatePath } from "next/cache";
import { refreshSite } from "@/core/tenant/cache";
import { normalizePageSections } from "@/core/site/sections";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { canManageAcademic } from "@/core/academic/access";
import { advisorClassroomIds, getDailySettings, saveRoomDay, type DayEntry } from "@/core/attendance/daily";
import { addDays, bangkokToday, isDailyCode, isHHMM, isIsoDate } from "@/core/attendance/daily-codes";

const UUID = /^[0-9a-f-]{36}$/i;
export type DailyState = { ok?: string; error?: string; savedAt?: number };

/** Homeroom check for one room and one day (sent as JSON: [{s: studentId, c: code, n?: note}]). */
export async function saveDailyCheck(schoolCode: string, _prev: DailyState, form: FormData): Promise<DailyState> {
  const { school, session, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const tdb = tenantDb(school.id);
  const classroomId = String(form.get("classroomId") ?? "");
  const iso = String(form.get("date") ?? "");
  if (!UUID.test(classroomId) || !isIsoDate(iso)) return { error: "ข้อมูลไม่ถูกต้อง" };

  const isAll = membership.role === "SCHOOL_ADMIN" || canManageAcademic(membership);
  if (!isAll) {
    const mine = await advisorClassroomIds(tdb, session.user.id);
    if (!mine.includes(classroomId)) return { error: "คุณไม่ได้เป็นครูที่ปรึกษาของห้องนี้" };
  }
  const today = bangkokToday();
  if (iso > today) return { error: "เช็คชื่อล่วงหน้าไม่ได้" };
  if (!isAll) {
    const settings = await getDailySettings(tdb);
    if (iso < addDays(today, -settings.editDays)) return { error: `ครูแก้ย้อนหลังได้ไม่เกิน ${settings.editDays} วัน — ติดต่อผู้ดูแลระบบ` };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("payload") ?? "[]"));
  } catch {
    return { error: "ข้อมูลไม่ถูกต้อง" };
  }
  if (!Array.isArray(raw)) return { error: "ข้อมูลไม่ถูกต้อง" };

  const room = await tdb.classroom.findUnique({ where: { id: classroomId }, select: { id: true, yearId: true } });
  if (!room) return { error: "ไม่พบห้องเรียน" };
  const enrolled = await tdb.studentEnrollment.findMany({
    where: { classroomId, yearId: room.yearId, student: { status: "ACTIVE" } },
    select: { studentId: true },
  });
  const allowed = new Set(enrolled.map((e) => e.studentId));
  const entries: DayEntry[] = [];
  for (const r of raw as { s?: unknown; c?: unknown; n?: unknown }[]) {
    const s = String(r?.s ?? "");
    const c = String(r?.c ?? "");
    if (!allowed.has(s) || !isDailyCode(c)) continue;
    entries.push({ studentId: s, code: c, note: typeof r.n === "string" ? r.n : undefined });
  }
  if (entries.length === 0) return { error: "ยังไม่ได้เลือกสถานะของนักเรียน" };
  const missing = allowed.size - entries.length;

  const c = await tenantTx(school.id, (tx) => saveRoomDay(tx, { schoolId: school.id, classroomId, iso, entries, userId: session.user.id }));
  revalidatePath(`/${schoolCode}/manage/attendance`, "layout");
  const atSchool = c.present + c.late + c.activity;
  return {
    ok: `บันทึกแล้ว · มา ${atSchool}/${c.total} คน${c.absent ? ` · ขาด ${c.absent}` : ""}${c.leave + c.sick ? ` · ลา/ป่วย ${c.leave + c.sick}` : ""}${missing > 0 ? ` · ยังไม่ได้เลือก ${missing} คน` : ""}`,
    savedAt: Date.now(),
  };
}

/** Times / school days (admin). */
export async function saveDailySettings(schoolCode: string, _prev: DailyState, form: FormData): Promise<DailyState> {
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const lineUpTime = String(form.get("lineUpTime") ?? "");
  const lateAfter = String(form.get("lateAfter") ?? "");
  const remindAfter = String(form.get("remindAfter") ?? "");
  const editDays = Number(form.get("editDays"));
  const schoolDays = [1, 2, 3, 4, 5, 6, 7].filter((d) => form.get(`day${d}`) === "on");
  if (![lineUpTime, lateAfter, remindAfter].every(isHHMM)) return { error: "รูปแบบเวลาไม่ถูกต้อง (ชั่วโมง:นาที)" };
  if (!(lineUpTime <= lateAfter && lateAfter <= remindAfter)) return { error: "เวลาต้องเรียง: เข้าแถว ≤ เริ่มนับสาย ≤ เตือนห้องที่ยังไม่เช็ค" };
  if (!Number.isInteger(editDays) || editDays < 0 || editDays > 60) return { error: "จำนวนวันที่ครูแก้ย้อนหลังได้ต้องอยู่ระหว่าง 0–60" };
  if (schoolDays.length === 0) return { error: "เลือกวันเรียนอย่างน้อย 1 วัน" };
  const data = { lineUpTime, lateAfter, remindAfter, editDays, schoolDays };
  await tenantDb(school.id).dailyAttendanceSettings.upsert({ where: { schoolId: school.id }, create: { schoolId: school.id, ...data }, update: data });
  revalidatePath(`/${schoolCode}/manage/attendance`, "layout");
  return { ok: "บันทึกการตั้งค่าแล้ว", savedAt: Date.now() };
}

/** Homeroom advisors for every room of a year at once (fields a1:<roomId>, a2:<roomId> = staff id). */
export async function saveAdvisors(schoolCode: string, _prev: DailyState, form: FormData): Promise<DailyState> {
  const { school, session } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const yearId = String(form.get("yearId") ?? "");
  if (!UUID.test(yearId)) return { error: "ข้อมูลไม่ถูกต้อง" };
  const tdb = tenantDb(school.id);
  const [rooms, staff] = await Promise.all([
    tdb.classroom.findMany({ where: { yearId }, select: { id: true } }),
    tdb.staff.findMany({ where: { status: "ACTIVE" }, select: { id: true } }),
  ]);
  const staffIds = new Set(staff.map((s) => s.id));
  const plan: { classroomId: string; staffId: string; slot: number }[] = [];
  for (const r of rooms) {
    const a1 = String(form.get(`a1:${r.id}`) ?? "");
    const a2 = String(form.get(`a2:${r.id}`) ?? "");
    if (a1 && staffIds.has(a1)) plan.push({ classroomId: r.id, staffId: a1, slot: 1 });
    if (a2 && staffIds.has(a2) && a2 !== a1) plan.push({ classroomId: r.id, staffId: a2, slot: a1 && staffIds.has(a1) ? 2 : 1 });
  }
  const roomIds = rooms.map((r) => r.id);
  await tenantTx(school.id, async (tx) => {
    await tx.classroomAdvisor.deleteMany({ where: { classroomId: { in: roomIds } } });
    if (plan.length) await tx.classroomAdvisor.createMany({ data: plan.map((p) => ({ schoolId: school.id, ...p })) });
  });
  await tdb.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "attendance.advisors.save", detail: { yearId, assigned: plan.length } } });
  revalidatePath(`/${schoolCode}/manage/attendance`, "layout");
  const filled = new Set(plan.map((p) => p.classroomId)).size;
  return { ok: `บันทึกครูที่ปรึกษาแล้ว ${filled}/${rooms.length} ห้อง`, savedAt: Date.now() };
}

/** Show / hide the "การมาเรียนวันนี้" section on the school home page (same switch as ตั้งค่าเว็บไซต์ → เซกชัน). */
export async function setHomeSectionVisible(schoolCode: string, visible: boolean): Promise<DailyState> {
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const tdb = tenantDb(school.id);
  const current = await tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { pageSections: true, homeSections: true } });
  const ps = normalizePageSections(current?.pageSections, current?.homeSections);
  ps.home = ps.home.map((s) => (s.type === "dailyAttendance" ? { ...s, enabled: visible } : s));
  await tdb.schoolSettings.upsert({ where: { schoolId: school.id }, create: { schoolId: school.id, pageSections: ps }, update: { pageSections: ps } });
  await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage/attendance`, "layout");
  return { ok: visible ? "แสดงบนหน้าแรกแล้ว" : "ซ่อนจากหน้าแรกแล้ว", savedAt: Date.now() };
}
