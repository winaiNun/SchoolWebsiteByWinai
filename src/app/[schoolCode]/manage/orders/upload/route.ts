import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { canManageModule, getSession } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import { QuotaError, saveSchoolFile } from "@/core/files";
import { mediaUrl } from "@/core/site/urls";

const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB

/** POST multipart: `file` (PDF) -> { key, url, fileName, bytes } */
export async function POST(req: Request, ctx: RouteContext<"/[schoolCode]/manage/orders/upload">) {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin || new URL(origin).host !== h.get("host")) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const { schoolCode } = await ctx.params;
  const school = await getSchoolByCode(schoolCode);
  if (!school) return Response.json({ error: "ไม่พบโรงเรียน" }, { status: 404 });

  const session = await getSession();
  if (!session) return Response.json({ error: "กรุณาเข้าสู่ระบบใหม่" }, { status: 401 });

  const membership = await tenantDb(school.id).membership.findUnique({
    where: { userId_schoolId: { userId: session.user.id, schoolId: school.id } },
  });
  if (!membership || !canManageModule(membership, "orders")) {
    return Response.json({ error: "ไม่มีสิทธิ์อัปโหลดไฟล์คำสั่ง" }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "ไม่พบไฟล์" }, { status: 400 });
  if (file.size === 0) return Response.json({ error: "ไฟล์ว่างเปล่า" }, { status: 400 });
  if (file.size > MAX_PDF_BYTES) return Response.json({ error: "ไฟล์ PDF ต้องมีขนาดไม่เกิน 20 MB" }, { status: 400 });

  const buf = Buffer.from(await file.arrayBuffer());
  const isPdfMagic = buf.subarray(0, 5).toString("ascii") === "%PDF-";
  if (!isPdfMagic) return Response.json({ error: "รองรับเฉพาะไฟล์ PDF เท่านั้น" }, { status: 400 });

  try {
    const key = `orders/${randomUUID()}.pdf`;
    await saveSchoolFile(school.id, key, buf, "application/pdf", { name: file.name, uploadedById: session.user.id });
    return Response.json({
      key,
      url: mediaUrl(school.code, key),
      fileName: file.name.slice(0, 180),
      bytes: buf.length,
    });
  } catch (e) {
    const message = e instanceof QuotaError ? e.message : "อัปโหลดไฟล์ไม่สำเร็จ";
    return Response.json({ error: message }, { status: 400 });
  }
}
