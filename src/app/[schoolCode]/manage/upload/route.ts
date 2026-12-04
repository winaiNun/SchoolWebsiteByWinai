import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { getSession } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import { QuotaError, saveSchoolFile } from "@/core/files";
import { mediaUrl } from "@/core/site/urls";
import { ImageError, parseCrop, processImage } from "@/core/media/images";
import { IMAGE_PRESETS, isPreset } from "@/core/media/presets";

// Shared image upload for every module.
// POST multipart: file, preset (content|cover|gallery|logo|avatar), crop? (JSON fractions)
// -> { url, key, width, height, bytes, animated, originalBytes }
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

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const presetRaw = String(form?.get("preset") ?? "content");
  if (!(file instanceof File)) return Response.json({ error: "ไม่พบไฟล์" }, { status: 400 });
  if (!isPreset(presetRaw) || presetRaw === "announcement" || presetRaw === "studentPhoto") return Response.json({ error: "ประเภทรูปไม่ถูกต้อง" }, { status: 400 });
  const adminOnly = presetRaw === "logo" || presetRaw === "headerBrand" || presetRaw === "hero" || presetRaw === "slide" || presetRaw === "slideMobile" || presetRaw === "headingIcon" || presetRaw === "headingBanner" || presetRaw === "sectionBg";
  if (adminOnly && membership.role !== "SCHOOL_ADMIN") return Response.json({ error: "เฉพาะแอดมินโรงเรียน" }, { status: 403 });

  try {
    const img = await processImage(Buffer.from(await file.arrayBuffer()), presetRaw, parseCrop(form?.get("crop")));
    const key = `${IMAGE_PRESETS[presetRaw].prefix}${randomUUID()}.${img.ext}`;
    await saveSchoolFile(school.id, key, img.body, img.contentType, { name: file.name, uploadedById: session.user.id });
    return Response.json({
      url: mediaUrl(school.code, key),
      key,
      width: img.width,
      height: img.height,
      bytes: img.bytes,
      animated: img.animated,
      originalBytes: file.size,
      sourceFormat: img.sourceFormat,
    });
  } catch (e) {
    const message = e instanceof ImageError || e instanceof QuotaError ? e.message : "ประมวลผลรูปไม่สำเร็จ";
    return Response.json({ error: message }, { status: 400 });
  }
}
