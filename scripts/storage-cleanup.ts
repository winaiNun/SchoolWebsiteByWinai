// Finds uploaded images that nothing references any more (uploaded in the editor or an
// image field, then never saved) and deletes them.
// Covered areas: news + content pages (inline images, covers, attached files), school logos, gallery photos. A new module that stores
// images must add its prefix to MANAGED_PREFIXES and its references to referencedKeys().
//   npm run storage:cleanup            -> dry run, only lists what would be deleted
//   npm run storage:cleanup -- --apply -> delete
// Files younger than 24 hours are kept: someone may still be writing that post
// (override with --min-age-hours=N).
import "dotenv/config";
import { DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { Client } from "pg";
import { createS3Client } from "../src/lib/s3";

const APPLY = process.argv.includes("--apply");
const MANAGED_PREFIXES = ["posts/", "branding/", "logo-", "files/", "gallery/", "labels/", "slides/", "videos/", "sections/"];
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
    const root = `schools/${school.id}/`;
    const keys: { Key: string; LastModified?: Date }[] = [];
    for (const prefix of MANAGED_PREFIXES) {
      let token: string | undefined;
      do {
        const page = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: root + prefix, ContinuationToken: token }));
        for (const o of page.Contents ?? []) if (o.Key) keys.push({ Key: o.Key, LastModified: o.LastModified });
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
    }
    if (keys.length === 0) continue;

    const { exact, contentText } = await referencedKeys(pg, school.id);
    const orphans = keys.filter((k) => {
      const rel = k.Key.slice(root.length);
      const oldEnough = !k.LastModified || Date.now() - k.LastModified.getTime() > MIN_AGE_MS;
      return oldEnough && !exact.has(rel) && !contentText.includes(rel);
    });
    if (orphans.length === 0) continue;

    found += orphans.length;
    console.log(`${school.code}: ${orphans.length} unused file(s)`);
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

/** Every storage key a school still uses. */
async function referencedKeys(pg: Client, schoolId: string) {
  const posts = await pg.query<{ cover_key: string | null; content: string | null }>(
    "SELECT cover_key, content::text AS content FROM posts WHERE school_id = $1",
    [schoolId],
  );
  const settings = await pg.query<{
    logo_key: string | null;
    hero_image_key: string | null;
    hero_video_key: string | null;
    header_image_key: string | null;
    header_image_dark_key: string | null;
    labels: string | null;
    nav_menu: string | null;
    sections: string | null;
  }>(
    "SELECT logo_key, hero_image_key, hero_video_key, header_image_key, header_image_dark_key, labels::text AS labels, nav_menu::text AS nav_menu, coalesce(page_sections::text, '') || coalesce(layout::text, '') AS sections FROM school_settings WHERE school_id = $1",
    [schoolId],
  );
  const photos = await pg.query<{ key: string }>("SELECT key FROM album_photos WHERE school_id = $1", [schoolId]);
  const slides = await pg.query<{ image_key: string; mobile_image_key: string | null; video_key: string | null }>(
    "SELECT image_key, mobile_image_key, video_key FROM slides WHERE school_id = $1",
    [schoolId],
  );
  const albums = await pg.query<{ cover_key: string | null }>("SELECT cover_key FROM albums WHERE school_id = $1", [schoolId]);
  // content pages (PLAN §21): working copy + published snapshot + copy sent for approval + revisions
  const pages = await pg.query<{ cover_key: string | null; text: string }>(
    "SELECT cover_key, content::text || coalesce(published::text, '') || coalesce(submitted::text, '') AS text FROM pages WHERE school_id = $1",
    [schoolId],
  );
  const revisions = await pg.query<{ text: string }>("SELECT snapshot::text AS text FROM page_revisions WHERE school_id = $1", [schoolId]);
  const exact = new Set<string>();
  for (const r of posts.rows) if (r.cover_key) exact.add(r.cover_key);
  for (const r of photos.rows) exact.add(r.key);
  for (const r of slides.rows) {
    exact.add(r.image_key);
    if (r.mobile_image_key) exact.add(r.mobile_image_key);
    if (r.video_key) exact.add(r.video_key);
  }
  for (const r of albums.rows) if (r.cover_key) exact.add(r.cover_key);
  for (const r of pages.rows) if (r.cover_key) exact.add(r.cover_key);
  for (const r of settings.rows) {
    if (r.logo_key) exact.add(r.logo_key);
    if (r.hero_image_key) exact.add(r.hero_image_key);
    if (r.hero_video_key) exact.add(r.hero_video_key);
    if (r.header_image_key) exact.add(r.header_image_key);
    if (r.header_image_dark_key) exact.add(r.header_image_dark_key);
  }
  // heading pictures/banners are stored inside the labels JSON
  const contentText = [
    ...posts.rows.map((r) => r.content ?? ""),
    ...settings.rows.map((r) => (r.labels ?? "") + (r.nav_menu ?? "") + (r.sections ?? "")), // + section / menu bar / mega background pictures
    ...pages.rows.map((r) => r.text),
    ...revisions.rows.map((r) => r.text),
  ].join("\n");
  return { exact, contentText };
}

main();
