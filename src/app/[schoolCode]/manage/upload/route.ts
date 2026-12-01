import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { getSession } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import { processImage, putObject, schoolKeyPrefix } from "@/core/storage";
import { mediaUrl } from "@/core/site/urls";

// Image upload for the rich-text editor: POST multipart "file" -> { url }
// Only signed-in editors (admin/teacher) of the school in the URL may upload.
export async function POST(req: Request, ctx: RouteContext<"/[schoolCode]/manage/upload">) {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin || new URL(origin).host !== h.get("host")) return Response.json({ error: "forbidden" }, { status: 403 });

  const { schoolCode } = await ctx.params;
  const school = await getSchoolByCode(schoolCode);
  if (!school) return Response.json({ error: "ไม่พบโรงเรียน" }, { status: 404 });

  const session = await getSession();
  if (!session) return Response.json({ error: "กรุณาเข้าสู่ระบบใหม่" }, { status: 401 });
  const membership = await tenantDb(school.id).membership.findUnique({
    where: { userId_schoolId: { userId: session.user.id, schoolId: school.id } },
  });
  if (!membership || membership.role === "STUDENT") return Response.json({ error: "ไม่มีสิทธิ์อัปโหลด" }, { status: 403 });

  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "ไม่พบไฟล์" }, { status: 400 });

  try {
    const img = await processImage(file, { maxWidth: 1600 });
    if (!img) return Response.json({ error: "ไฟล์ว่างเปล่า" }, { status: 400 });
    const rel = `posts/inline/${randomUUID()}.${img.ext}`;
    await putObject(schoolKeyPrefix(school.id) + rel, img.body, img.contentType);
    return Response.json({ url: mediaUrl(school.code, rel) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
