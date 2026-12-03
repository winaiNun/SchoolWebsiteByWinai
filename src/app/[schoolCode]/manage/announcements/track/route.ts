import { headers } from "next/headers";
import { getSession } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";

const KINDS = ["VIEW", "CLICK", "DISMISS"] as const;

// Dashboard announcement stats: POST { id, kind } — one row per (announcement, user, kind)
export async function POST(req: Request, ctx: RouteContext<"/[schoolCode]/manage/announcements/track">) {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin || new URL(origin).host !== h.get("host")) return new Response(null, { status: 403 });

  const school = await getSchoolByCode((await ctx.params).schoolCode);
  const session = await getSession();
  if (!school || !session) return new Response(null, { status: 401 });

  const body = (await req.json().catch(() => null)) as { id?: unknown; kind?: unknown } | null;
  const id = typeof body?.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : null;
  const kind = KINDS.find((k) => k === body?.kind);
  if (!id || !kind) return new Response(null, { status: 400 });

  const tdb = tenantDb(school.id);
  const [member, a] = await Promise.all([
    tdb.membership.findUnique({ where: { userId_schoolId: { userId: session.user.id, schoolId: school.id } }, select: { role: true } }),
    platformDb().announcement.findUnique({ where: { id }, select: { published: true, dismissible: true } }),
  ]);
  if (!member || !a?.published) return new Response(null, { status: 404 });
  if (kind === "DISMISS" && !a.dismissible) return new Response(null, { status: 400 });

  await tdb.announcementEvent.createMany({
    data: [{ schoolId: school.id, announcementId: id, userId: session.user.id, kind }],
    skipDuplicates: true,
  });
  return new Response(null, { status: 204 });
}
