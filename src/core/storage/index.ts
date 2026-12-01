import "server-only";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { createS3Client } from "@/lib/s3";

// Phase 2: platform S3 bucket only. Phase 3 turns this into the multi-provider
// Storage Adapter (local / R2 / school R2 / Google Drive) — see docs/PLAN.md §8.
const s3 = createS3Client();
const Bucket = process.env.S3_BUCKET!;

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export function schoolKeyPrefix(schoolId: string) {
  return `schools/${schoolId}/`;
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  await s3.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
  return key;
}

export async function getObject(key: string) {
  const res = await s3.send(new GetObjectCommand({ Bucket, Key: key }));
  return { body: Buffer.from(await res.Body!.transformToByteArray()), contentType: res.ContentType ?? "application/octet-stream" };
}

export async function deleteObject(key: string) {
  await s3.send(new DeleteObjectCommand({ Bucket, Key: key }));
}

/** Validates and re-encodes an uploaded image. Returns null if not an image. */
export async function processImage(file: File, opts: { maxWidth: number; square?: boolean }) {
  if (file.size === 0) return null;
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("ไฟล์ใหญ่เกิน 8 MB");
  const input = Buffer.from(await file.arrayBuffer());
  try {
    let img = sharp(input).rotate();
    img = opts.square
      ? img.resize(opts.maxWidth, opts.maxWidth, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png()
      : img.resize({ width: opts.maxWidth, withoutEnlargement: true }).webp({ quality: 82 });
    return { body: await img.toBuffer(), contentType: opts.square ? "image/png" : "image/webp", ext: opts.square ? "png" : "webp" };
  } catch {
    throw new Error("ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ");
  }
}
