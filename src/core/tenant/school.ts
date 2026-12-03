import "server-only";
import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { db } from "@/lib/db";

export const SCHOOL_CODE_PATTERN = /^\d{10}$/;

/**
 * schools is not RLS-protected: these fields are its public identity.
 * Cached across requests (tags: school-code:<code>, school:<id>) — cleared by refreshSite /
 * school edits. Only plain fields here, so the result is serializable for the cache.
 */
async function loadSchool(code: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`school-code:${code}`);
  const school = await db.school.findUnique({ where: { code }, select: { id: true, code: true, name: true, status: true } });
  if (school) cacheTag(`school:${school.id}`);
  return school;
}

export const getSchoolByCode = cache(async (code: string) => {
  // School pages render per request (dates, visitor ids, sessions); only the DATA is cached.
  await connection();
  if (!SCHOOL_CODE_PATTERN.test(code)) return null;
  return loadSchool(code);
});
