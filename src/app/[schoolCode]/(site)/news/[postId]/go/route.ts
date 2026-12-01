import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import { publicPostWhere } from "@/core/site/posts";

// External-link news: count the click, then send the visitor to the stored URL.
// Only ever redirects to the externalUrl saved on a published post (no open redirect).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|monitor/i;

export async function GET(req: Request, ctx: RouteContext<"/[schoolCode]/news/[postId]/go">) {
  const { schoolCode, postId } = await ctx.params;
  const school = UUID.test(postId) ? await getSchoolByCode(schoolCode) : null;
  if (!school) return new Response("Not found", { status: 404 });

  const tdb = tenantDb(school.id);
  const post = await tdb.post.findFirst({ where: { id: postId, ...publicPostWhere() }, select: { id: true, externalUrl: true } });
  if (!post) return new Response("Not found", { status: 404 });
  if (!post.externalUrl || !/^https?:\/\//i.test(post.externalUrl)) {
    return Response.redirect(new URL(`/${schoolCode}/news/${post.id}`, req.url), 302);
  }

  // Count real clicks only (link previews and crawlers excluded)
  if (!BOT.test(req.headers.get("user-agent") ?? "")) {
    await tdb.post.update({ where: { id: post.id }, data: { viewCount: { increment: 1 } } });
  }
  return new Response(null, {
    status: 302,
    headers: { Location: post.externalUrl, "Cache-Control": "no-store", "Referrer-Policy": "strict-origin-when-cross-origin" },
  });
}
