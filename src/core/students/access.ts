import "server-only";
import { getSession } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";

/**
 * For route handlers (no redirects): the school, the signed-in staff member and their role,
 * or a ready-made error Response. Students module must be on.
 */
export async function studentRouteAccess(schoolCode: string, roles: ("SCHOOL_ADMIN" | "TEACHER")[]) {
  const school = await getSchoolByCode(schoolCode);
  const session = await getSession();
  if (!school || !session) return { error: new Response("กรุณาเข้าสู่ระบบ", { status: 401 }) } as const;
  const tdb = tenantDb(school.id);
  const [member, mod] = await Promise.all([
    tdb.membership.findUnique({ where: { userId_schoolId: { userId: session.user.id, schoolId: school.id } }, select: { role: true } }),
    tdb.schoolModule.findUnique({ where: { schoolId_module: { schoolId: school.id, module: "students" } }, select: { enabled: true } }),
  ]);
  if (!member || !roles.includes(member.role as "SCHOOL_ADMIN" | "TEACHER")) return { error: new Response("ไม่มีสิทธิ์", { status: 403 }) } as const;
  if (!mod?.enabled) return { error: new Response("ยังไม่ได้เปิดระบบนักเรียน", { status: 404 }) } as const;
  return { school, session, role: member.role, tdb } as const;
}

/** Logged-in URL of a student's photo; `v` changes with every new upload so browsers re-fetch. */
export function studentPhotoUrl(schoolCode: string, studentId: string, photoKey: string | null | undefined) {
  if (!photoKey) return null;
  const v = photoKey.split("/").pop()?.split(".")[0]?.slice(-8) ?? "1";
  return `/${schoolCode}/manage/students/${studentId}/photo?v=${v}`;
}
