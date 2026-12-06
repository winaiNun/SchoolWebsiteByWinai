import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { platformDb, platformTx, tenantDb, tenantTx } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";

// Public view/like counters for both school-owned and central media library items:
//   GET  /{code}/resources/stats → visitor's liked keys + latest counts
//   POST /{code}/resources/stats → { source: "school" | "central", id: uuid, action: "view" | "like" }

const VISITOR_COOKIE = "vid";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = RouteContext<"/[schoolCode]/resources/stats">;

async function visitorId() {
  const v = (await cookies()).get(VISITOR_COOKIE)?.value;
  return v && UUID.test(v) ? v : null;
}

export async function GET(_req: Request, ctx: Ctx) {
  const { schoolCode } = await ctx.params;
  const school = await getSchoolByCode(schoolCode);
  if (!school) return Response.json({ error: "not found" }, { status: 404 });

  const vid = await visitorId();
  const tdb = tenantDb(school.id);
  const [schoolItems, picks, schoolLikes, centralLikes] = await Promise.all([
    tdb.schoolMediaItem.findMany({
      where: { published: true, visibility: "PUBLIC" },
      select: { id: true, viewCount: true, likeCount: true },
    }),
    tdb.schoolCentralMediaPick.findMany({
      where: { enabled: true },
      select: { centralMedia: { select: { id: true, published: true, viewCount: true, likeCount: true } } },
    }),
    vid ? tdb.schoolMediaLike.findMany({ where: { visitorId: vid }, select: { mediaId: true } }) : Promise.resolve([]),
    vid ? platformDb().centralMediaLike.findMany({ where: { visitorId: vid }, select: { mediaId: true } }) : Promise.resolve([]),
  ]);

  const counts: Record<string, { views: number; likes: number }> = {};
  for (const s of schoolItems) counts[`school:${s.id}`] = { views: s.viewCount, likes: s.likeCount };
  for (const p of picks) {
    if (p.centralMedia.published) {
      counts[`central:${p.centralMedia.id}`] = { views: p.centralMedia.viewCount, likes: p.centralMedia.likeCount };
    }
  }
  const liked = [
    ...schoolLikes.map((l) => `school:${l.mediaId}`),
    ...centralLikes.map((l) => `central:${l.mediaId}`),
  ];

  return Response.json({ counts, liked }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request, ctx: Ctx) {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin || new URL(origin).host !== h.get("host")) return Response.json({ error: "forbidden" }, { status: 403 });

  const { schoolCode } = await ctx.params;
  const school = await getSchoolByCode(schoolCode);
  if (!school) return Response.json({ error: "not found" }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as { source?: string; id?: string; action?: string };
  const { source, id, action } = body;
  if ((source !== "school" && source !== "central") || !id || !UUID.test(id)) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  if (action !== "view" && action !== "like") {
    return Response.json({ error: "bad action" }, { status: 400 });
  }

  // Ensure visitor cookie for likes
  let visitor = await visitorId();
  if (action === "like" && !visitor) {
    visitor = randomUUID();
    (await cookies()).set(VISITOR_COOKIE, visitor, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }

  if (source === "school") {
    const tdb = tenantDb(school.id);
    const exists = await tdb.schoolMediaItem.findFirst({
      where: { id, published: true, visibility: "PUBLIC" },
      select: { id: true },
    });
    if (!exists) return Response.json({ error: "not found" }, { status: 404 });

    if (action === "view") {
      const updated = await tdb.schoolMediaItem.update({
        where: { id },
        data: { viewCount: { increment: 1 } },
        select: { viewCount: true, likeCount: true },
      });
      return Response.json({ views: updated.viewCount, likes: updated.likeCount });
    }

    const vid = visitor!;
    const result = await tenantTx(school.id, async (tx) => {
      const key = { mediaId_visitorId: { mediaId: id, visitorId: vid } };
      const existing = await tx.schoolMediaLike.findUnique({ where: key });
      if (existing) await tx.schoolMediaLike.delete({ where: key });
      else await tx.schoolMediaLike.create({ data: { mediaId: id, visitorId: vid, schoolId: school.id } });
      const updated = await tx.schoolMediaItem.update({
        where: { id },
        data: { likeCount: { increment: existing ? -1 : 1 } },
        select: { viewCount: true, likeCount: true },
      });
      return { liked: !existing, views: updated.viewCount, likes: Math.max(0, updated.likeCount) };
    });
    return Response.json(result);
  }

  // Central media item (must be published and picked by this school)
  const pick = await tenantDb(school.id).schoolCentralMediaPick.findFirst({
    where: { centralMediaId: id, enabled: true },
    select: { id: true },
  });
  if (!pick) return Response.json({ error: "not found" }, { status: 404 });

  const pdb = platformDb();
  const central = await pdb.centralMediaItem.findFirst({ where: { id, published: true }, select: { id: true } });
  if (!central) return Response.json({ error: "not found" }, { status: 404 });

  if (action === "view") {
    const updated = await pdb.centralMediaItem.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
      select: { viewCount: true, likeCount: true },
    });
    return Response.json({ views: updated.viewCount, likes: updated.likeCount });
  }

  const vid = visitor!;
  const result = await platformTx(async (tx) => {
    const key = { mediaId_visitorId: { mediaId: id, visitorId: vid } };
    const existing = await tx.centralMediaLike.findUnique({ where: key });
    if (existing) await tx.centralMediaLike.delete({ where: key });
    else await tx.centralMediaLike.create({ data: { mediaId: id, visitorId: vid } });
    const updated = await tx.centralMediaItem.update({
      where: { id },
      data: { likeCount: { increment: existing ? -1 : 1 } },
      select: { viewCount: true, likeCount: true },
    });
    return { liked: !existing, views: updated.viewCount, likes: Math.max(0, updated.likeCount) };
  });
  return Response.json(result);
}
