import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { resolveModules } from "@/core/site/modules";
import { searchSchool } from "@/core/modules/search";

/** Ctrl+K search in the school back office — JSON, members only, results filtered by role. */
export async function GET(req: Request, { params }: RouteContext<"/[schoolCode]/manage/search">) {
  const { schoolCode } = await params;
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const site = await getSite(schoolCode);
  const groups = await searchSchool(
    { schoolId: school.id, code: school.code, userId: session.user.id, role: membership.role, modules: site?.modules ?? resolveModules([]) },
    q,
  );
  return Response.json({ groups }, { headers: { "Cache-Control": "private, no-store" } });
}
