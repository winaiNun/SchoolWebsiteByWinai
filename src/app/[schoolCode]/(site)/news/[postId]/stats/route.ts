import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import { publicPostWhere } from "@/core/site/posts";

// Public view/like counters for one published post: /{code}/news/{id}/stats
// Visitors are anonymous; one random id per browser (httpOnly cookie) limits likes to one each.

const VISITOR_COOKIE = "vid";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = RouteContext<"/[schoolCode]/news/[postId]/stats">;

async function findPost(ctx: Ctx) {
  const { schoolCode, postId } = await ctx.params;
  if (!UUID.test(postId)) return null;
  const school = await getSchoolByCode(schoolCode);
  if (!school) return null;
  const post = await tenantDb(school.id).post.findFirst({
    where: { id: postId, ...publicPostWhere() },
    select: { id: true, viewCount: true, likeCount: true },
  });
  return post ? { school, post } : null;
}

async function visitorId() {
  const v = (await cookies()).get(VISITOR_COOKIE)?.value;
  return v && UUID.test(v) ? v : null;
}

export async function GET(_req: Request, ctx: Ctx) {
  const found = await findPost(ctx);
  if (!found) return Response.json({ error: "not found" }, { status: 404 });
  const vid = await visitorId();
  const liked = vid
    ? !!(await tenantDb(found.school.id).postLike.findUnique({ where: { postId_visitorId: { postId: found.post.id, visitorId: vid } } }))
    : false;
  return Response.json({ views: found.post.viewCount, likes: found.post.likeCount, liked }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request, ctx: Ctx) {
  // Same-origin only: stops other sites from inflating counters through visitors' browsers
  const h = await headers();
  const origin = h.get("origin");
  if (!origin || new URL(origin).host !== h.get("host")) return Response.json({ error: "forbidden" }, { status: 403 });

  const found = await findPost(ctx);
  if (!found) return Response.json({ error: "not found" }, { status: 404 });
  const { school, post } = found;
  const { action } = (await req.json().catch(() => ({}))) as { action?: string };

  if (action === "view") {
    const updated = await tenantDb(school.id).post.update({
      where: { id: post.id },
      data: { viewCount: { increment: 1 } },
      select: { viewCount: true, likeCount: true },
    });
    return Response.json({ views: updated.viewCount, likes: updated.likeCount });
  }

  if (action !== "like") return Response.json({ error: "bad action" }, { status: 400 });

  const jar = await cookies();
  let vid = await visitorId();
  if (!vid) {
    vid = randomUUID();
    jar.set(VISITOR_COOKIE, vid, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
  const visitor = vid;

  // Toggle atomically inside this school's RLS context
  const result = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${school.id}, TRUE)`;
    const key = { postId_visitorId: { postId: post.id, visitorId: visitor } };
    const existing = await tx.postLike.findUnique({ where: key });
    if (existing) {
      await tx.postLike.delete({ where: key });
    } else {
      await tx.postLike.create({ data: { postId: post.id, visitorId: visitor, schoolId: school.id } });
    }
    const updated = await tx.post.update({
      where: { id: post.id },
      data: { likeCount: { increment: existing ? -1 : 1 } },
      select: { viewCount: true, likeCount: true },
    });
    return { liked: !existing, views: updated.viewCount, likes: Math.max(0, updated.likeCount) };
  });
  return Response.json(result);
}
