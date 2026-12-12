import "server-only";
import { hashPassword } from "better-auth/crypto";
import { createCredentialUser, LOCAL_ID_PATTERN, schoolUsername } from "@/core/auth/users";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Student accounts (PLAN §19.4, decided 12 ธ.ค. 2569):
 *  - username = เลขประจำตัวนักเรียน (stored as "{schoolCode}_{studentCode}", see schoolUsername)
 *  - default password = วันเกิด วว ดด ปปปป พ.ศ. (8 digits, e.g. 15032555)
 *  - users.must_change_password = true → the portal asks for a new password at first sign-in
 * Students without a birth date are skipped (add it in the student's page first).
 * Later (ARCHITECTURE-EXPANSION §7.1) ThaID can link to the same user via people.national_id_hash.
 */

/** "15032555" from a @db.Date birth date (stored as UTC midnight). */
export function birthDatePassword(birthDate: Date) {
  const d = String(birthDate.getUTCDate()).padStart(2, "0");
  const m = String(birthDate.getUTCMonth() + 1).padStart(2, "0");
  return `${d}${m}${birthDate.getUTCFullYear() + 543}`;
}

export type ProvisionResult = {
  created: number;
  already: number;
  noBirthDate: { studentCode: string; name: string }[];
  conflict: { studentCode: string; name: string; reason: string }[];
};

const HASH_PARALLEL = 8;

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

/** Create accounts for the ACTIVE students of one classroom (current batch unit: one room ≤ ~60 students). */
export function provisionClassroomAccounts(school: { id: string; code: string }, yearId: string, classroomId: string): Promise<ProvisionResult> {
  return provisionStudentAccounts(school, { status: "ACTIVE", enrollments: { some: { yearId, classroomId } } });
}

/** Create the account of one student (from the student's page). */
export function provisionOneStudentAccount(school: { id: string; code: string }, studentId: string): Promise<ProvisionResult> {
  return provisionStudentAccounts(school, { id: studentId });
}

async function provisionStudentAccounts(school: { id: string; code: string }, where: Prisma.StudentWhereInput): Promise<ProvisionResult> {
  const tdb = tenantDb(school.id);
  const rows = (
    await tdb.student.findMany({
      where,
      select: { id: true, userId: true, studentCode: true, person: { select: { prefix: true, firstName: true, lastName: true, birthDate: true } } },
    })
  ).map((student) => ({ student }));

  const result: ProvisionResult = { created: 0, already: 0, noBirthDate: [], conflict: [] };
  const todo: { id: string; code: string; name: string; username: string; password: string }[] = [];
  for (const { student: s } of rows) {
    const name = `${s.person.prefix ?? ""}${s.person.firstName} ${s.person.lastName}`.trim();
    if (s.userId) {
      result.already++;
      continue;
    }
    if (!s.person.birthDate) {
      result.noBirthDate.push({ studentCode: s.studentCode, name });
      continue;
    }
    if (!LOCAL_ID_PATTERN.test(s.studentCode)) {
      result.conflict.push({ studentCode: s.studentCode, name, reason: "เลขประจำตัวมีอักขระที่ใช้เป็นชื่อผู้ใช้ไม่ได้" });
      continue;
    }
    todo.push({ id: s.id, code: s.studentCode, name, username: schoolUsername(school.code, s.studentCode), password: birthDatePassword(s.person.birthDate) });
  }
  if (!todo.length) return result;

  // usernames already taken (e.g. a teacher whose local ID equals a student code)
  const taken = new Set(
    (await tdb.user.findMany({ where: { username: { in: todo.map((t) => t.username) } }, select: { username: true } })).map((u) => u.username),
  );
  const fresh = todo.filter((t) => {
    if (!taken.has(t.username)) return true;
    result.conflict.push({ studentCode: t.code, name: t.name, reason: "มีบัญชีอื่นใช้ชื่อผู้ใช้นี้แล้ว" });
    return false;
  });

  // scrypt is slow on purpose: hash before opening the transaction
  const hashes = await mapLimit(fresh, HASH_PARALLEL, (t) => hashPassword(t.password));

  await tenantTx(school.id, async (tx) => {
    for (let i = 0; i < fresh.length; i++) {
      const t = fresh[i];
      // re-check inside the transaction: another admin may have just created it
      const s = await tx.student.findUnique({ where: { id: t.id }, select: { userId: true } });
      if (s?.userId) {
        result.already++;
        continue;
      }
      const user = await createCredentialUser(tx, { name: t.name, username: t.username, passwordHash: hashes[i], mustChangePassword: true });
      await tx.membership.create({ data: { userId: user.id, schoolId: school.id, role: "STUDENT" } });
      await tx.student.update({ where: { id: t.id }, data: { userId: user.id } });
      result.created++;
    }
  }, { timeoutMs: 60_000 });
  return result;
}

/** Put a student's password back to the birth-date default and require a change again; signs them out everywhere. */
export async function resetStudentPassword(schoolId: string, studentId: string) {
  const tdb = tenantDb(schoolId);
  const s = await tdb.student.findUnique({ where: { id: studentId }, select: { userId: true, person: { select: { birthDate: true } } } });
  if (!s?.userId) return { error: "นักเรียนคนนี้ยังไม่มีบัญชี" } as const;
  if (!s.person.birthDate) return { error: "ยังไม่มีวันเกิด — เพิ่มวันเกิดก่อนรีเซ็ต" } as const;
  const hash = await hashPassword(birthDatePassword(s.person.birthDate));
  const userId = s.userId;
  await tenantTx(schoolId, async (tx) => {
    await tx.account.updateMany({ where: { userId, providerId: "credential" }, data: { password: hash } });
    await tx.user.update({ where: { id: userId }, data: { mustChangePassword: true } });
    await tx.session.deleteMany({ where: { userId } });
  });
  return { ok: true } as const;
}

/** Admin sets a password chosen by the school (e.g. the student forgot theirs); optionally require a change at next sign-in. */
export async function setStudentPassword(schoolId: string, studentId: string, password: string, mustChange: boolean) {
  if (password.length < 8 || password.length > 128) return { error: "รหัสผ่านต้องยาว 8–128 ตัวอักษร" } as const;
  const tdb = tenantDb(schoolId);
  const s = await tdb.student.findUnique({ where: { id: studentId }, select: { userId: true } });
  if (!s?.userId) return { error: "นักเรียนคนนี้ยังไม่มีบัญชี" } as const;
  const hash = await hashPassword(password);
  const userId = s.userId;
  await tenantTx(schoolId, async (tx) => {
    await tx.account.updateMany({ where: { userId, providerId: "credential" }, data: { password: hash } });
    await tx.user.update({ where: { id: userId }, data: { mustChangePassword: mustChange } });
    await tx.session.deleteMany({ where: { userId } });
  });
  return { ok: true } as const;
}
