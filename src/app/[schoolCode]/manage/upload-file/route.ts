import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { getSession } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import { QuotaError, saveSchoolFile } from "@/core/files";
import { mediaUrl } from "@/core/site/urls";
import { cleanFileName, detectFileType, FILE_TYPES, MAX_FILE_BYTES } from "@/core/media/files";

// Document attachments for news (and later ITA/documents): POST multipart "file"
// -> { key, url, name, size, ext }. Real type checked from bytes.
export async function POST(req: Request, ctx: RouteContext<"/[schoolCode]/manage/upload-file">) {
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
  if (file.size === 0) return Response.json({ error: "ไฟล์ว่างเปล่า" }, { status: 400 });
  if (file.size > MAX_FILE_BYTES) return Response.json({ error: "ไฟล์ใหญ่เกิน 20 MB" }, { status: 400 });

  const buf = Buffer.from(await file.arrayBuffer());
  const ext = detectFileType(buf, file.name);
  if (!ext) return Response.json({ error: "รองรับเฉพาะ PDF, Word, Excel, PowerPoint, OpenDocument, TXT, CSV" }, { status: 400 });

  const key = `files/${randomUUID()}.${ext}`;
  try {
    await saveSchoolFile(school.id, key, buf, FILE_TYPES[ext].mime, { name: cleanFileName(file.name), uploadedById: session.user.id });
  } catch (e) {
    if (e instanceof QuotaError) return Response.json({ error: e.message }, { status: 413 });
    throw e;
  }
  return Response.json({ key, url: mediaUrl(school.code, key), name: cleanFileName(file.name), size: buf.length, ext });
}
