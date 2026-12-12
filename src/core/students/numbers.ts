/**
 * เลขที่ในห้อง (StudentEnrollment.number) — automatic numbering for rooms.
 * Order "dmc" matches the DMC import (boys first, then by student code), so numbers stay
 * consistent with what the import would assign.
 */
import type { Prisma } from "@/generated/prisma/client";

export const NUMBER_ORDERS = {
  dmc: "ชายก่อนหญิง แล้วเรียงเลขประจำตัว (แบบ DMC)",
  code: "เรียงเลขประจำตัว",
  name: "เรียงชื่อ ก–ฮ (ชายก่อนหญิง)",
} as const;
export type NumberOrder = keyof typeof NUMBER_ORDERS;

type Row = { id: string; number: number | null; student: { studentCode: string; person: { firstName: string; lastName: string; gender: string | null } } };

export function sortForNumbering<T extends Row>(rows: T[], order: NumberOrder): T[] {
  const male = (r: Row) => (r.student.person.gender === "FEMALE" ? 1 : 0);
  const code = (a: Row, b: Row) => a.student.studentCode.localeCompare(b.student.studentCode, undefined, { numeric: true });
  const name = (a: Row, b: Row) =>
    a.student.person.firstName.localeCompare(b.student.person.firstName, "th") || a.student.person.lastName.localeCompare(b.student.person.lastName, "th");
  return [...rows].sort((a, b) => {
    if (order === "code") return code(a, b);
    const g = male(a) - male(b);
    if (g) return g;
    return order === "name" ? name(a, b) || code(a, b) : code(a, b);
  });
}

/**
 * Number one room. mode "missing" keeps existing numbers and gives the rest numbers after the
 * highest one; mode "all" renumbers everyone 1..n.
 */
export async function numberRoom(tx: Prisma.TransactionClient, classroomId: string, yearId: string, order: NumberOrder, mode: "missing" | "all") {
  const rows = await tx.studentEnrollment.findMany({
    where: { classroomId, yearId, student: { status: "ACTIVE" } },
    select: { id: true, number: true, student: { select: { studentCode: true, person: { select: { firstName: true, lastName: true, gender: true } } } } },
  });
  const sorted = sortForNumbering(rows, order);
  let changed = 0;
  if (mode === "all") {
    // two passes is unnecessary (no unique index on number) — write directly
    for (const [i, r] of sorted.entries()) {
      if (r.number !== i + 1) {
        await tx.studentEnrollment.update({ where: { id: r.id }, data: { number: i + 1 } });
        changed++;
      }
    }
  } else {
    let next = Math.max(0, ...rows.map((r) => r.number ?? 0));
    for (const r of sorted) {
      if (r.number !== null) continue;
      next++;
      await tx.studentEnrollment.update({ where: { id: r.id }, data: { number: next } });
      changed++;
    }
  }
  return { total: rows.length, changed };
}
