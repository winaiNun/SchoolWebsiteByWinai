import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { getLinkTargets } from "@/core/site/link-targets";

/**
 * For the content editor's link dialog: published places inside this school's site, plus the
 * school colour (so "school colour" text previews correctly in the back office). Members only.
 */
export async function GET(_req: Request, { params }: RouteContext<"/[schoolCode]/manage/link-targets">) {
  const { schoolCode } = await params;
  await requireSchoolMember(schoolCode);
  const site = await getSite(schoolCode);
  if (!site) return Response.json({ groups: [], brand: null }, { status: 404 });
  const groups = await getLinkTargets(site);
  return Response.json({ groups, brand: site.settings.primaryColor }, { headers: { "Cache-Control": "private, no-store" } });
}
