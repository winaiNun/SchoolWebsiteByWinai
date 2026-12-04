import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { getSession } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import { QuotaError, saveSchoolFile } from "@/core/files";
import { mediaUrl } from "@/core/site/urls";
import { detectVideo, VIDEO_MAX_BYTES, VIDEO_MIME } from "@/core/media/video";

// Short banner videos (hero, slideshow) — school admins only.
// POST multipart "file" -> { key, url, bytes }. Real type checked from bytes; length is checked in the
// browser before upload (no server transcoding), size is enforced here.
export async function POST(req: Request, ctx: RouteContext<"/[schoolCode]/manage/upload-video">) {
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
  if (membership?.role !== "SCHOOL_ADMIN") return Response.json({ error: "เฉพาะแอดมินโรงเรียน" }, { status: 403 });

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > VIDEO_MAX_BYTES + 1024 * 1024) return Response.json({ error: "วิดีโอใหญ่เกิน 30 MB" }, { status: 413 });
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "ไม่พบไฟล์" }, { status: 400 });
  if (file.size === 0) return Response.json({ error: "ไฟล์ว่างเปล่า" }, { status: 400 });
  if (file.size > VIDEO_MAX_BYTES) return Response.json({ error: "วิดีโอใหญ่เกิน 30 MB — ตัดให้สั้นลงหรือลดความละเอียดก่อน" }, { status: 413 });

  const buf = Buffer.from(await file.arrayBuffer());
  const ext = detectVideo(buf);
  if (!ext) return Response.json({ error: "รองรับเฉพาะวิดีโอ MP4 หรือ WebM" }, { status: 400 });

  const key = `videos/${randomUUID()}.${ext}`;
  try {
    await saveSchoolFile(school.id, key, buf, VIDEO_MIME[ext], { name: file.name, uploadedById: session.user.id });
  } catch (e) {
    if (e instanceof QuotaError) return Response.json({ error: e.message }, { status: 413 });
    throw e;
  }
  return Response.json({ key, url: mediaUrl(school.code, key), bytes: buf.length });
}
