import "server-only";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { canManageAcademic } from "@/core/academic/access";
import { advisorClassroomIds, getDailySettings } from "@/core/attendance/daily";

/**
 * Daily attendance (เช็คชื่อรายวัน) access: module on, current year, settings, and which rooms
 * this person may check. Admins and academic staff may check / see every room; other teachers
 * only the rooms they are homeroom advisor of.
 */
export async function dailyAccess(schoolCode: string, opts: { adminOnly?: boolean } = {}) {
  const ctx = await requireSchoolMember(schoolCode, opts.adminOnly ? ["SCHOOL_ADMIN"] : ["SCHOOL_ADMIN", "TEACHER"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.dailyAttendance) notFound();
  const tdb = tenantDb(ctx.school.id);
  const [years, settings, myRooms] = await Promise.all([
    tdb.academicYear.findMany({ orderBy: { year: "desc" }, select: { id: true, year: true, isCurrent: true } }),
    getDailySettings(tdb),
    advisorClassroomIds(tdb, ctx.session.user.id),
  ]);
  const year = years.find((y) => y.isCurrent) ?? years[0] ?? null;
  const allRooms = ctx.membership.role === "SCHOOL_ADMIN" || canManageAcademic(ctx.membership);
  return { ...ctx, tdb, year, settings, myRoomIds: new Set(myRooms), allRooms };
}
