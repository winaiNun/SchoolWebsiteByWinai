import "server-only";
import sharp, { type Metadata, type OutputInfo } from "sharp";
import { aspectValue, IMAGE_PRESETS, MAX_IMAGE_BYTES, type CropFractions, type ImagePreset } from "./presets";

/**
 * One image pipeline for every module:
 *  - detects the real format from the bytes (never trusts name/MIME)
 *  - reads JPEG, PNG, WebP, AVIF, GIF, TIFF, and iPhone HEIC (via heic-decode fallback)
 *  - applies EXIF rotation, optional crop, resize for the preset
 *  - keeps animation (GIF / animated WebP -> animated WebP)
 *  - strips metadata (GPS location etc.) — sharp drops it unless asked to keep it
 *  - outputs WebP (logos: PNG) at a quality that stays sharp but small
 */

export type ProcessedImage = {
  body: Buffer;
  contentType: string;
  ext: string;
  width: number;
  height: number;
  bytes: number;
  animated: boolean;
  sourceFormat: string;
};

export class ImageError extends Error {}

const MAX_ANIMATED_OUTPUT = 8 * 1024 * 1024;
const MAX_PIXELS = 120_000_000; // ~ 12000 x 10000; protects the server from decompression bombs

function isHeic(buf: Buffer) {
  if (buf.length < 12 || buf.toString("latin1", 4, 8) !== "ftyp") return false;
  return ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"].includes(buf.toString("latin1", 8, 12));
}

/** Decode iPhone HEIC (HEVC) which the prebuilt sharp cannot read. */
async function heicToSharpInput(buf: Buffer) {
  const decode = (await import("heic-decode")).default;
  const img = await decode({ buffer: buf });
  if (img.width * img.height > MAX_PIXELS) throw new ImageError("ภาพมีขนาดใหญ่เกินไป");
  return sharp(Buffer.from(img.data.buffer), { raw: { width: img.width, height: img.height, channels: 4 } }).png().toBuffer();
}

/**
 * `autoCover`: when no crop is given, fill the preset's first aspect (e.g. 3:4) by cropping
 * around the most interesting area (sharp "attention" — usually the face). Used by bulk uploads
 * where nobody crops each picture by hand.
 */
export async function processImage(
  input: Buffer,
  preset: ImagePreset,
  crop?: CropFractions | null,
  opts: { autoCover?: boolean } = {},
): Promise<ProcessedImage> {
  if (input.length === 0) throw new ImageError("ไฟล์ว่างเปล่า");
  if (input.length > MAX_IMAGE_BYTES) throw new ImageError("ไฟล์ใหญ่เกิน 20 MB");
  const p = IMAGE_PRESETS[preset];

  // 1. Detect the real format
  let source = input;
  let meta: Metadata | null = null;
  try {
    meta = await sharp(source, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    meta = null;
  }
  // sharp may read the HEIF container but not decode HEVC pixels; try a real decode
  if (isHeic(input) && (!meta || meta.format === "heif")) {
    const decodable = meta ? await sharp(source).raw().toBuffer().then(() => true).catch(() => false) : false;
    if (!decodable) {
      try {
        source = await heicToSharpInput(input);
        meta = await sharp(source).metadata();
      } catch (e) {
        throw e instanceof ImageError ? e : new ImageError("เปิดไฟล์ HEIC นี้ไม่ได้");
      }
    }
  }
  if (!meta?.format || !["jpeg", "png", "webp", "gif", "tiff", "heif", "avif"].includes(meta.format)) {
    throw new ImageError("ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ (JPG, PNG, WebP, GIF, HEIC, AVIF)");
  }
  const sourceFormat = isHeic(input) ? "heic" : meta.format;
  const animated = (meta.pages ?? 1) > 1 && (meta.format === "gif" || meta.format === "webp");

  // 2. Build the pipeline
  let img = sharp(source, { animated, limitInputPixels: MAX_PIXELS }).rotate();

  if (crop && !animated) {
    // Crop fractions refer to the upright (EXIF-rotated) image
    const swap = (meta.orientation ?? 1) >= 5;
    const W = swap ? meta.height! : meta.width!;
    const H = swap ? meta.width! : meta.height!;
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    const left = Math.round(clamp(crop.x) * W);
    const top = Math.round(clamp(crop.y) * H);
    const width = Math.max(1, Math.min(W - left, Math.round(clamp(crop.w) * W)));
    const height = Math.max(1, Math.min(H - top, Math.round(clamp(crop.h) * H)));
    // Materialise the rotation first so extract works on upright pixels
    img = sharp(await img.toBuffer(), { limitInputPixels: MAX_PIXELS }).extract({ left, top, width, height });
  }

  const coverAspect = opts.autoCover && !crop && !animated ? aspectValue(p.aspects[0]) : null;
  if (coverAspect) {
    const w = coverAspect >= 1 ? p.maxSide : Math.round(p.maxSide * coverAspect);
    const h = coverAspect >= 1 ? Math.round(p.maxSide / coverAspect) : p.maxSide;
    img = img.resize(w, h, { fit: "cover", position: sharp.strategy.attention });
  } else if ("square" in p && p.square) {
    img = img.resize(p.maxSide, p.maxSide, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 }, withoutEnlargement: false });
  } else {
    img = img.resize({ width: p.maxSide, height: p.maxSide, fit: "inside", withoutEnlargement: true });
  }

  // 3. Encode
  let out: { data: Buffer; info: OutputInfo };
  let contentType = "image/webp";
  let ext = "webp";
  if ("png" in p && p.png) {
    out = await img.png({ compressionLevel: 9, palette: false }).toBuffer({ resolveWithObject: true });
    contentType = "image/png";
    ext = "png";
  } else if (animated) {
    out = await img.webp({ quality: 72, effort: 4, loop: 0 }).toBuffer({ resolveWithObject: true });
    if (out.data.length > MAX_ANIMATED_OUTPUT) throw new ImageError("ภาพเคลื่อนไหวใหญ่เกินไป (หลังแปลงเกิน 8 MB) — ลองลดความยาวหรือขนาดภาพ");
  } else {
    out = await img.webp({ quality: 80, effort: 4, smartSubsample: true }).toBuffer({ resolveWithObject: true });
  }

  return {
    body: out.data,
    contentType,
    ext,
    width: out.info.width,
    height: animated ? (out.info.pageHeight ?? out.info.height) : out.info.height,
    bytes: out.data.length,
    animated,
    sourceFormat,
  };
}

/** Parse and validate crop fractions sent by the picker. */
export function parseCrop(v: unknown): CropFractions | null {
  if (typeof v !== "string" || !v) return null;
  try {
    const c = JSON.parse(v) as Partial<CropFractions>;
    const ok = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;
    if (!ok(c.x) || !ok(c.y) || !ok(c.w) || !ok(c.h) || c.w! <= 0 || c.h! <= 0) return null;
    return { x: c.x!, y: c.y!, w: c.w!, h: c.h! };
  } catch {
    return null;
  }
}
