import "server-only";
import { tenantTx } from "@/core/tenant/db";
import { deleteSchoolFile } from "@/core/files";

/**
 * Deletes media (relative keys like "posts/inline/x.webp") that nothing of this school references
 * any more — news posts (content, cover) and content pages (working copy, published snapshot,
 * copy sent for approval, cover, revisions, PLAN §21). Runs inside the school's RLS context. Best effort: a failed
 * storage delete only leaves an orphan for `npm run storage:cleanup` to pick up later.
 */
export async function deleteUnreferencedInline(schoolId: string, keys: string[]) {
  if (keys.length === 0) return;
  const unique = [...new Set(keys)];
  const stillUsed = await tenantTx(schoolId, async (tx) => {
    const used = new Set<string>();
    for (const key of unique) {
      const like = "%" + key + "%";
      const rows = await tx.$queryRaw<{ n: bigint }[]>`
        SELECT (SELECT count(*) FROM posts WHERE school_id = ${schoolId}::uuid AND (content::text LIKE ${like} OR cover_key = ${key}))
             + (SELECT count(*) FROM pages WHERE school_id = ${schoolId}::uuid AND (content::text LIKE ${like} OR published::text LIKE ${like} OR submitted::text LIKE ${like} OR cover_key = ${key}))
             + (SELECT count(*) FROM page_revisions WHERE school_id = ${schoolId}::uuid AND snapshot::text LIKE ${like}) AS n`;
      if (Number(rows[0]?.n ?? 0) > 0) used.add(key);
    }
    return used;
  });
  await Promise.all(
    unique.filter((k) => !stillUsed.has(k)).map((k) => deleteSchoolFile(schoolId, k)),
  );
}
