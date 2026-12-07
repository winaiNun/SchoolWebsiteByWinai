import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { getSession } from "@/core/auth/session";
import { PLATFORM_KEY_PREFIX, putObject } from "@/core/storage";
import { platformMediaUrl } from "@/core/announcements/meta";
import { ImageError, parseCrop, processImage } from "@/core/media/images";
import { IMAGE_PRESETS } from "@/core/media/presets";

// Super admin image upload (platform storage). Same pipeline as schools; only the "announcement" preset.
export async function POST(req: Request) {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin || new URL(origin).host !== h.get("host")) return Response.json({ error: "forbidden" }, { status: 403 });

  const session = await getSession();
  if (!session || session.user.platformRole !== "superadmin") return Response.json({ error: "เฉพาะแอดมินใหญ่" }, { status: 403 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "ไม่พบไฟล์" }, { status: 400 });
  const presetRaw = String(form?.get("preset") ?? "");
  if (
    presetRaw !== "announcement" &&
    presetRaw !== "centralMediaCover" &&
    presetRaw !== "centralEServiceIcon" &&
    presetRaw !== "centralBlockImage" &&
    presetRaw !== "centralSlide" &&
    presetRaw !== "centralSlideMobile" &&
    presetRaw !== "centralNewsCover"
  ) {
    return Response.json({ error: "ประเภทรูปไม่ถูกต้อง" }, { status: 400 });
  }
  const preset = presetRaw;

  try {
    const img = await processImage(Buffer.from(await file.arrayBuffer()), preset, parseCrop(form?.get("crop")));
    const key = `${IMAGE_PRESETS[preset].prefix}${randomUUID()}.${img.ext}`;
    await putObject(PLATFORM_KEY_PREFIX + key, img.body, img.contentType);
    return Response.json({
      url: platformMediaUrl(key),
      key,
      width: img.width,
      height: img.height,
      bytes: img.bytes,
      animated: img.animated,
      originalBytes: file.size,
      sourceFormat: img.sourceFormat,
    });
  } catch (e) {
    return Response.json({ error: e instanceof ImageError ? e.message : "ประมวลผลรูปไม่สำเร็จ" }, { status: 400 });
  }
}
