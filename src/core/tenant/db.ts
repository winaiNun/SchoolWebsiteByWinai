import "server-only";
import { db } from "@/lib/db";

/**
 * Prisma client scoped to one school. Every operation runs in a transaction
 * that sets `app.school_id`, so PostgreSQL RLS only exposes that school's rows
 * and rejects writes for any other school.
 */
export function tenantDb(schoolId: string) {
  return withSetting("app.school_id", schoolId);
}

/**
 * Platform-wide access that bypasses tenant RLS. Use only for super-admin
 * features and lookups that happen before the school is known.
 */
export function platformDb() {
  return withSetting("app.bypass_rls", "on");
}

function withSetting(name: string, value: string) {
  return db.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          const [, result] = await db.$transaction([
            db.$executeRaw`SELECT set_config(${name}, ${value}, TRUE)`,
            query(args),
          ]);
          return result;
        },
      },
    },
  });
}
