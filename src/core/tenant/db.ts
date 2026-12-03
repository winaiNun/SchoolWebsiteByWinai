import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

export type Tx = Prisma.TransactionClient;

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

/**
 * Several queries/writes in ONE transaction inside one school's RLS context —
 * atomic, and one round trip for the context instead of one per query.
 * The only sanctioned way to run interactive transactions on school data.
 */
export function tenantTx<T>(schoolId: string, fn: (tx: Tx) => Promise<T>, opts?: { timeoutMs?: number }): Promise<T> {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, TRUE)`;
      return fn(tx);
    },
    opts?.timeoutMs ? { timeout: opts.timeoutMs, maxWait: 10_000 } : undefined,
  );
}

/** Interactive transaction that bypasses tenant RLS (super-admin work, e.g. creating a school). */
export function platformTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.bypass_rls', 'on', TRUE)`;
    return fn(tx);
  });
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
