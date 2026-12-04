import "server-only";
import { DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { createS3Client } from "@/lib/s3";

// Phase 2: platform S3 bucket only. Phase 3 turns this into the multi-provider
// Storage Adapter (local / R2 / school R2 / Google Drive) — see docs/PLAN.md §8.
const s3 = createS3Client();
const Bucket = process.env.S3_BUCKET!;

export function schoolKeyPrefix(schoolId: string) {
  return `schools/${schoolId}/`;
}

/** Files that belong to the platform itself (e.g. super admin announcement pictures). */
export const PLATFORM_KEY_PREFIX = "platform/";
/** Keys under this prefix (inside a school's folder) are never served publicly. */
export const PRIVATE_PREFIX = "private/";

export async function putObject(key: string, body: Buffer, contentType: string) {
  await s3.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
  return key;
}

export async function getObject(key: string) {
  const res = await s3.send(new GetObjectCommand({ Bucket, Key: key }));
  return { body: Buffer.from(await res.Body!.transformToByteArray()), contentType: res.ContentType ?? "application/octet-stream" };
}

/** Part of an object (HTTP Range "bytes=a-b"), for video streaming. */
export async function getObjectRange(key: string, range: string) {
  const res = await s3.send(new GetObjectCommand({ Bucket, Key: key, Range: range }));
  return {
    body: Buffer.from(await res.Body!.transformToByteArray()),
    contentType: res.ContentType ?? "application/octet-stream",
    contentRange: res.ContentRange ?? null,
  };
}

export async function deleteObject(key: string) {
  await s3.send(new DeleteObjectCommand({ Bucket, Key: key }));
}

/** Every object under a prefix (key + size), page by page. */
export async function* listObjects(prefix: string) {
  let ContinuationToken: string | undefined;
  do {
    const res = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken }));
    for (const o of res.Contents ?? []) if (o.Key) yield { key: o.Key, size: o.Size ?? 0 };
    ContinuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (ContinuationToken);
}

/** Can we reach the bucket? (system status page) */
export async function storageReachable() {
  try {
    await s3.send(new HeadBucketCommand({ Bucket }));
    return true;
  } catch {
    return false;
  }
}

export async function objectExists(key: string) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

/** Relative media key produced by the upload pipeline (no path tricks). */
export const MEDIA_KEY = /^[a-z]+\/(?:[a-z]+\/)?[0-9a-f-]{36}\.(?:webp|png)$/;
