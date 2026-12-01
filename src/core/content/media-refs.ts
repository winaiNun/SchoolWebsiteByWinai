import "server-only";
import { db } from "@/lib/db";
import { deleteObject, schoolKeyPrefix } from "@/core/storage";

/**
 * Deletes inline images (relative keys like "posts/inline/x.webp") that no post of this
 * school references any more. Runs inside the school's RLS context. Best effort: a failed
 * storage delete only leaves an orphan for `npm run storage:cleanup` to pick up later.
 */
export async function deleteUnreferencedInline(schoolId: string, keys: string[]) {
  if (keys.length === 0) return;
  const unique = [...new Set(keys)];
  const stillUsed = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, TRUE)`;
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
