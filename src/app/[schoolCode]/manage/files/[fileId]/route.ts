import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getObject, schoolKeyPrefix } from "@/core/storage";

// Download a school's private file (PLAN §8 / §14): school admins only, never cached publicly.
export async function GET(_req: Request, ctx: RouteContext<"/[schoolCode]/manage/files/[fileId]">) {
  const { schoolCode, fileId } = await ctx.params;
  const { school, session, viewAs } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  // super admin read-only view: no downloads of school files (PDPA data minimisation)
  if (viewAs) return new Response("ไม่อนุญาตในโหมดดูอย่างเดียว", { status: 403 });
  if (!/^[0-9a-f-]{36}$/.test(fileId)) return new Response("not found", { status: 404 });
  const tdb = tenantDb(school.id);
  const f = await tdb.storedFile.findFirst({ where: { id: fileId, schoolId: school.id } });
  if (!f) return new Response("not found", { status: 404 });
  const obj = await getObject(schoolKeyPrefix(school.id) + f.key).catch(() => null);
  if (!obj) return new Response("not found", { status: 404 });
  if (f.visibility === "PRIVATE") await tdb.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "file.download", detail: { key: f.key } } });
  return new Response(new Uint8Array(obj.body), {
    headers: {
      "Content-Type": obj.contentType,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
