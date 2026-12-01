import { getObject, schoolKeyPrefix } from "@/core/storage";
import { getSchoolByCode } from "@/core/tenant/school";
import { cleanFileName } from "@/core/media/files";

// Public files of one school: /{code}/media/{relative key}[?dl=<file name>]
// Images and PDFs display inline; other documents (and any ?dl= request) download.
export async function GET(req: Request, ctx: RouteContext<"/[schoolCode]/media/[...key]">) {
  const { schoolCode, key } = await ctx.params;
  const rel = key.join("/");
  if (!/^[a-zA-Z0-9/_.-]+$/.test(rel) || rel.includes("..")) return new Response("Bad request", { status: 400 });

  const school = await getSchoolByCode(schoolCode);
  if (!school) return new Response("Not found", { status: 404 });

  try {
    const obj = await getObject(schoolKeyPrefix(school.id) + rel);
    const dl = new URL(req.url).searchParams.get("dl");
    const inlineOk = /^image\/(webp|png|jpeg|gif|avif)$/.test(obj.contentType) || obj.contentType === "application/pdf";
    const headers: Record<string, string> = {
      "Content-Type": obj.contentType,
      // Keys are unique per upload, so files never change
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    };
    if (dl || !inlineOk) {
      const name = cleanFileName(dl || rel.split("/").pop() || "file");
      const ascii = name.replace(/[^\x20-\x7e]/g, "_");
      headers["Content-Disposition"] = `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
    }
    return new Response(new Uint8Array(obj.body), { headers });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
