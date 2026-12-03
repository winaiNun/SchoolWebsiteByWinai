import { connection } from "next/server";
import { HeadBucketCommand } from "@aws-sdk/client-s3";
import { platformDb } from "@/core/tenant/db";
import { createS3Client } from "@/lib/s3";

// Dev/ops health check: GET /api/health
export async function GET() {
  await connection();

  const result: Record<string, string> = {};

  try {
    const schools = await platformDb().school.count();
    result.database = `ok (${schools} schools)`;
  } catch (e) {
    result.database = `error: ${(e as Error).message}`;
  }

  try {
    await createS3Client().send(new HeadBucketCommand({ Bucket: process.env.S3_BUCKET }));
    result.storage = "ok";
  } catch (e) {
    result.storage = `error: ${(e as Error).name}`;
  }

  const healthy = Object.values(result).every((v) => v.startsWith("ok"));
  return Response.json({ status: healthy ? "ok" : "degraded", ...result }, { status: healthy ? 200 : 503 });
}
