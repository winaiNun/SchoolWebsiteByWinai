/**
 * PLAN §18.4 — catalog check, run on every change: npm run rls:check-tables
 *
 * 1. Every table with a `school_id` column must have RLS enabled + FORCE, school_id NOT NULL,
 *    and a policy `tenant_isolation` using app_tenant_allowed(school_id) for reads AND writes.
 * 2. Every other table must be listed below as a platform table — so a new table is always a
 *    conscious decision (forgot school_id? or really platform-wide?).
 * 3. Reference tables must be read-only for app_user.
 */
import "dotenv/config";
import { Client } from "pg";

/** Tables without school_id, on purpose. Add here only after deciding it is platform-wide. */
const PLATFORM_TABLES: Record<string, string> = {
  _prisma_migrations: "Prisma migration history",
  schools: "the tenants themselves (looked up before a school context exists)",
  users: "accounts; school access goes through memberships (RLS)",
  sessions: "auth sessions (Better Auth)",
  accounts: "auth credentials (Better Auth)",
  verifications: "auth tokens (Better Auth)",
  provinces: "Thai geography reference (read-only)",
  districts: "Thai geography reference (read-only)",
  subdistricts: "Thai geography reference (read-only)",
  education_areas: "education service areas, managed by the super admin",
  announcements: "super admin announcements to many schools (per-school events are in announcement_events, RLS)",
  plans: "platform subscription plan catalog managed by super admin (per-school assignments are in school_subscriptions, RLS)",
  central_media_collections: "platform-wide curated media collections managed by super admin",
  central_media_items: "platform-wide learning media catalog managed by super admin (per-school picks are in school_central_media_picks, RLS)",
  central_media_likes: "anonymous visitor likes on platform-wide central media items (school media likes are in school_media_likes, RLS)",
  central_e_services: "platform-wide curated E-Service app catalog managed by super admin (per-school items/picks are in school_e_services, RLS)",
  central_content_blocks: "platform-wide curated luxury section block templates managed by super admin (per-school blocks are in school_content_blocks, RLS)",
  central_slideshows: "platform-wide curated banner slideshow templates managed by super admin (per-school slideshows are in slideshows, RLS)",
  central_slides: "slides belonging to platform-wide central_slideshows managed by super admin",
  central_posts: "platform-wide central news posts managed by super admin (per-school picks are in school_central_post_picks, RLS)",
};

/** Reference data: app_user may SELECT but never change it. */
const READ_ONLY_FOR_APP = ["provinces", "districts", "subdistricts"];

type Row = {
  name: string;
  rls: boolean;
  force: boolean;
  school_col: boolean;
  school_notnull: boolean;
  policies: { name: string; cmd: string; qual: string | null; with_check: string | null }[] | null;
};

async function main() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await c.connect();
  } catch (e) {
    // exit code 3 = database not reachable (the git hook only warns; CI always has a database)
    console.error(`! rls:check-tables — ต่อฐานข้อมูลไม่ได้ (${(e as Error).message}) — เปิด Docker แล้วรัน npm run db:up`);
    process.exit(3);
  }
  const { rows } = await c.query<Row>(`
    SELECT c.relname AS name, c.relrowsecurity AS rls, c.relforcerowsecurity AS force,
      a.attname IS NOT NULL AS school_col, coalesce(a.attnotnull, false) AS school_notnull,
      (SELECT json_agg(json_build_object('name', p.policyname, 'cmd', p.cmd, 'qual', p.qual, 'with_check', p.with_check))
         FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS policies
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
    LEFT JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'school_id' AND NOT a.attisdropped
    WHERE c.relkind IN ('r', 'p')
    ORDER BY c.relname`);

  const problems: string[] = [];
  let tenantTables = 0;
  for (const t of rows) {
    if (t.school_col) {
      tenantTables++;
      if (!t.rls) problems.push(`${t.name}: RLS ไม่ได้เปิด (ALTER TABLE … ENABLE ROW LEVEL SECURITY)`);
      if (!t.force) problems.push(`${t.name}: ไม่ได้ FORCE RLS (เจ้าของตารางจะข้าม RLS ได้)`);
      if (!t.school_notnull) problems.push(`${t.name}: school_id ต้องเป็น NOT NULL`);
      const p = t.policies?.find((x) => x.name === "tenant_isolation");
      const uses = (s: string | null) => (s ?? "").includes("app_tenant_allowed(school_id)");
      if (!p) problems.push(`${t.name}: ไม่มี policy tenant_isolation`);
      else if (p.cmd !== "ALL" || !uses(p.qual) || !uses(p.with_check))
        problems.push(`${t.name}: policy tenant_isolation ต้องเป็น FOR ALL และใช้ app_tenant_allowed(school_id) ทั้ง USING และ WITH CHECK`);
      const extra = (t.policies ?? []).filter((x) => x.name !== "tenant_isolation");
      if (extra.length) problems.push(`${t.name}: มี policy อื่นเพิ่ม (${extra.map((x) => x.name).join(", ")}) — policy แบบ permissive จะเปิดสิทธิ์เพิ่ม ตรวจให้แน่ใจ`);
    } else if (!(t.name in PLATFORM_TABLES)) {
      problems.push(`${t.name}: ไม่มี school_id และไม่อยู่ในรายการตารางระดับแพลตฟอร์ม — ลืม school_id หรือเพิ่มชื่อใน PLATFORM_TABLES (scripts/rls-check-tables.ts) พร้อมเหตุผล`);
    }
  }
  for (const name of Object.keys(PLATFORM_TABLES)) {
    if (!rows.some((r) => r.name === name)) problems.push(`PLATFORM_TABLES มี "${name}" แต่ไม่พบตารางนี้ — ลบออกจากรายการ`);
  }
  for (const name of READ_ONLY_FOR_APP) {
    const { rows: [priv] } = await c.query(
      `SELECT has_table_privilege('app_user', $1, 'INSERT') OR has_table_privilege('app_user', $1, 'UPDATE')
              OR has_table_privilege('app_user', $1, 'DELETE') AS writable`,
      [`public.${name}`],
    );
    if (priv?.writable) problems.push(`${name}: app_user ต้องอ่านได้อย่างเดียว (REVOKE INSERT, UPDATE, DELETE)`);
  }
  await c.end();

  if (problems.length) {
    console.error(`✗ rls:check-tables — พบ ${problems.length} ปัญหา`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log(`✓ rls:check-tables — ${tenantTables} school tables protected, ${Object.keys(PLATFORM_TABLES).length} platform tables listed`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
