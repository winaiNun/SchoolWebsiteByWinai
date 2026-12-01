import { getObject, schoolKeyPrefix } from "@/core/storage";
import { getSchoolByCode } from "@/core/tenant/school";

// Public files of one school: /{code}/media/{relative key}
export async function GET(_req: Request, ctx: RouteContext<"/[schoolCode]/media/[...key]">) {
  const { schoolCode, key } = await ctx.params;
  const rel = key.join("/");
  if (!/^[a-zA-Z0-9/_.-]+$/.test(rel) || rel.includes("..")) return new Response("Bad request", { status: 400 });

  const school = await getSchoolByCode(schoolCode);
  if (!school) return new Response("Not found", { status: 404 });

  try {
    const obj = await getObject(schoolKeyPrefix(school.id) + rel);
    return new Response(new Uint8Array(obj.body), {
      headers: {
        "Content-Type": obj.contentType,
        // Keys are unique per upload, so files never change
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
