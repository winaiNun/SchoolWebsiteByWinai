import "server-only";
import { tenantTx } from "@/core/tenant/db";
import { deleteObject, schoolKeyPrefix } from "@/core/storage";

/**
 * Deletes inline images (relative keys like "posts/inline/x.webp") that no post of this
 * school references any more. Runs inside the school's RLS context. Best effort: a failed
 * storage delete only leaves an orphan for `npm run storage:cleanup` to pick up later.
 */
export async function deleteUnreferencedInline(schoolId: string, keys: string[]) {
  if (keys.length === 0) return;
  const unique = [...new Set(keys)];
  const stillUsed = await tenantTx(schoolId, async (tx) => {
    const used = new Set<string>();
    for (const key of unique) {
      const rows = await tx.$queryRaw<{ n: bigint }[]>`
        SELECT count(*)::bigint AS n FROM posts
        WHERE school_id = ${schoolId}::uuid AND content::text LIKE ${"%" + key + "%"}`;
      if (Number(rows[0]?.n ?? 0) > 0) used.add(key);
    }
    return used;
  });
  await Promise.all(
    unique.filter((k) => !stillUsed.has(k)).map((k) => deleteObject(schoolKeyPrefix(schoolId) + k).catch(() => {})),
  );
}
