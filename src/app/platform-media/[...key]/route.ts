import { getObject, MEDIA_KEY, PLATFORM_KEY_PREFIX } from "@/core/storage";

// Platform images (super admin announcements & central media covers): /platform-media/<prefix>/<uuid>.webp
export async function GET(_req: Request, ctx: RouteContext<"/platform-media/[...key]">) {
  const rel = (await ctx.params).key.join("/");
  if (
    !MEDIA_KEY.test(rel) ||
    (!rel.startsWith("announcements/") &&
      !rel.startsWith("medialib/") &&
      !rel.startsWith("eservices/") &&
      !rel.startsWith("central-blocks/") &&
      !rel.startsWith("central-slides/") &&
      !rel.startsWith("central-news/"))
  ) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const obj = await getObject(PLATFORM_KEY_PREFIX + rel);
    return new Response(new Uint8Array(obj.body), {
      headers: {
        "Content-Type": obj.contentType,
        "Cache-Control": "public, max-age=31536000, immutable", // keys are unique per upload
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
