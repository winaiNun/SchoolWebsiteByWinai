"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { NUMBER_ORDERS, numberRoom, type NumberOrder } from "@/core/students/numbers";

const UUID = /^[0-9a-f-]{36}$/i;
export type NumbersState = { ok?: string; error?: string };

/** Auto-number one room (the page calls it room by room for "every room"). */
export async function autoNumberRoom(
  schoolCode: string,
  yearId: string,
  classroomId: string,
  order: NumberOrder,
  mode: "missing" | "all",
): Promise<{ total: number; changed: number } | { error: string }> {
  const { school, session } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!UUID.test(yearId) || !UUID.test(classroomId) || !(order in NUMBER_ORDERS) || !["missing", "all"].includes(mode)) return { error: "ข้อมูลไม่ถูกต้อง" };
  const r = await tenantTx(school.id, async (tx) => {
    const room = await tx.classroom.findFirst({ where: { id: classroomId, yearId }, select: { id: true } });
    if (!room) return null;
    return numberRoom(tx, classroomId, yearId, order, mode);
  });
  if (!r) return { error: "ไม่พบห้องเรียน" };
  if (r.changed > 0) {
    await tenantDb(school.id).auditLog.create({
      data: { schoolId: school.id, userId: session.user.id, action: "student.numbers.auto", detail: { classroomId, order, mode, changed: r.changed } },
    });
  }
  revalidatePath(`/${schoolCode}/manage/students`, "layout");
  return r;
}

/** Save numbers typed by hand for one room (must be 1–99 and not repeat). */
export async function saveRoomNumbers(schoolCode: string, _prev: NumbersState, form: FormData): Promise<NumbersState> {
  const { school, session } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const classroomId = String(form.get("classroomId") ?? "");
  if (!UUID.test(classroomId)) return { error: "ไม่พบห้องเรียน" };
  let items: { id: string; number: string }[];
  try {
    items = JSON.parse(String(form.get("numbers") ?? "[]"));
    if (!Array.isArray(items)) throw new Error();
  } catch {
    return { error: "ข้อมูลไม่ถูกต้อง" };
  }
  const parsed = items.map((i) => ({ id: String(i.id), number: String(i.number ?? "").trim() === "" ? null : Number(i.number) }));
  const bad = parsed.filter((p) => p.number !== null && (!Number.isInteger(p.number) || p.number < 1 || p.number > 99));
  if (bad.length) return { error: `เลขที่ต้องเป็นจำนวนเต็ม 1–99 (ผิด ${bad.length} ช่อง)` };
  const seen = new Map<number, number>();
  for (const p of parsed) if (p.number !== null) seen.set(p.number, (seen.get(p.number) ?? 0) + 1);
  const dup = [...seen].filter(([, n]) => n > 1).map(([k]) => k);
  if (dup.length) return { error: `ยังไม่บันทึก — เลขที่ซ้ำกัน: ${dup.sort((a, b) => a - b).join(", ")}` };

  const changed = await tenantTx(school.id, async (tx) => {
    const rows = await tx.studentEnrollment.findMany({ where: { classroomId }, select: { id: true, number: true } });
    const cur = new Map(rows.map((r) => [r.id, r.number]));
    let n = 0;
    for (const p of parsed) {
      if (!UUID.test(p.id) || !cur.has(p.id) || cur.get(p.id) === p.number) continue;
      await tx.studentEnrollment.update({ where: { id: p.id }, data: { number: p.number } });
      n++;
    }
    return n;
  });
  if (changed > 0) {
    await tenantDb(school.id).auditLog.create({
      data: { schoolId: school.id, userId: session.user.id, action: "student.numbers.edit", detail: { classroomId, changed } },
    });
  }
  revalidatePath(`/${schoolCode}/manage/students`, "layout");
  return { ok: changed ? `บันทึกเลขที่แล้ว ${changed} คน` : "ไม่มีเลขที่เปลี่ยน" };
}
