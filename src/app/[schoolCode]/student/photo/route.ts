import { getSession } from "@/core/auth/session";
import { photoResponse } from "@/core/students/photo";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";

// The signed-in student's OWN photo (PDPA §14): the account linked to students.user_id sees
// only their picture. A school admin previewing the portal may pass ?studentId=.

const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(req: Request, ctx: RouteContext<"/[schoolCode]/student/photo">) {
  const { schoolCode } = await ctx.params;
  const school = await getSchoolByCode(schoolCode);
  const session = await getSession();
  if (!school || !session) return new Response("กรุณาเข้าสู่ระบบ", { status: 401 });
  const tdb = tenantDb(school.id);

  const member = await tdb.membership.findUnique({
    where: { userId_schoolId: { userId: session.user.id, schoolId: school.id } },
    select: { role: true },
  });
  if (!member) return new Response("ไม่มีสิทธิ์", { status: 403 });

  const previewId = new URL(req.url).searchParams.get("studentId") ?? "";
  const where = member.role === "SCHOOL_ADMIN" && UUID.test(previewId) ? { id: previewId } : { userId: session.user.id };
  const s = await tdb.student.findFirst({ where, select: { person: { select: { photoKey: true } } } });
  if (!s?.person.photoKey) return new Response("Not found", { status: 404 });
  return photoResponse(school.id, s.person.photoKey);
}
