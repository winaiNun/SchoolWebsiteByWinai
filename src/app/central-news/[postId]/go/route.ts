import { platformDb } from "@/core/tenant/db";

const UUID = /^[0-9a-f-]{36}$/i;
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|monitor/i;

// External-link / PDF central news: count click and 302 redirect straight to externalUrl.
export async function GET(req: Request, ctx: RouteContext<"/central-news/[postId]/go">) {
  const { postId } = await ctx.params;
  if (!UUID.test(postId)) return new Response("Not found", { status: 404 });

  const db = platformDb();
  const post = await db.centralPost.findFirst({
    where: { id: postId, published: true },
    select: { id: true, externalUrl: true },
  });
  if (!post) return new Response("Not found", { status: 404 });
  if (!post.externalUrl || !/^https?:\/\//i.test(post.externalUrl)) {
    return Response.redirect(new URL(`/central-news/${post.id}`, req.url), 302);
  }

  if (!BOT.test(req.headers.get("user-agent") ?? "")) {
    await db.centralPost.update({ where: { id: post.id }, data: { viewCount: { increment: 1 } } });
  }
  return new Response(null, {
    status: 302,
    headers: { Location: post.externalUrl, "Cache-Control": "no-store", "Referrer-Policy": "strict-origin-when-cross-origin" },
  });
}
