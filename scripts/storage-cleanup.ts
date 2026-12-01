// Finds inline news images that no post references (e.g. uploaded in the editor,
// then the post was never saved) and deletes them.
//   npm run storage:cleanup            -> dry run, only lists what would be deleted
//   npm run storage:cleanup -- --apply -> delete
// Files younger than 24 hours are kept: someone may still be writing that post
// (override with --min-age-hours=N).
import "dotenv/config";
import { DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { Client } from "pg";
import { createS3Client } from "../src/lib/s3";

const APPLY = process.argv.includes("--apply");
const ageArg = process.argv.find((a) => a.startsWith("--min-age-hours="));
const MIN_AGE_MS = (ageArg ? Number(ageArg.split("=")[1]) : 24) * 60 * 60 * 1000;

async function main() {
  const s3 = createS3Client();
  const Bucket = process.env.S3_BUCKET!;
  // Owner connection: reads every school's posts (bypasses RLS) — run by the platform owner only
  const pg = new Client({ connectionString: process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL });
  await pg.connect();

  const { rows: schools } = await pg.query<{ id: string; code: string }>("SELECT id, code FROM schools ORDER BY code");
  let found = 0;
  let removed = 0;

  for (const school of schools) {
    const prefix = `schools/${school.id}/posts/inline/`;
    const keys: { Key: string; LastModified?: Date }[] = [];
    let token: string | undefined;
    do {
      const page = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken: token }));
      for (const o of page.Contents ?? []) if (o.Key) keys.push({ Key: o.Key, LastModified: o.LastModified });
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
    if (keys.length === 0) continue;

    const { rows } = await pg.query<{ content: string }>("SELECT content::text AS content FROM posts WHERE school_id = $1 AND content IS NOT NULL", [school.id]);
    const allContent = rows.map((r) => r.content).join("\n");

    const orphans = keys.filter((k) => {
      const rel = k.Key.slice(`schools/${school.id}/`.length);
      const oldEnough = !k.LastModified || Date.now() - k.LastModified.getTime() > MIN_AGE_MS;
      return oldEnough && !allContent.includes(rel);
    });
    if (orphans.length === 0) continue;

    found += orphans.length;
    console.log(`${school.code}: ${orphans.length} unused image(s)`);
    for (const o of orphans) console.log(`  ${o.Key}`);
    if (APPLY) {
      for (let i = 0; i < orphans.length; i += 1000) {
        await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: orphans.slice(i, i + 1000).map((o) => ({ Key: o.Key })) } }));
      }
      removed += orphans.length;
    }
  }

  await pg.end();
  console.log(APPLY ? `deleted ${removed} file(s)` : `found ${found} unused file(s) — run with --apply to delete`);
}

main();
