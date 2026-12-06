import "server-only";
import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { isValidTenantSlug } from "./site-types";

export const SCHOOL_CODE_PATTERN = /^\d{10}$/;

/**
 * schools is not RLS-protected: these fields are its public identity.
 * Supports both 10-digit Ministry school codes (e.g. /1000000001) and multi-site slugs (e.g. /spt-bkk1, /kru-winai).
 * Cached across requests (tags: school-code:<key>, school:<id>) — cleared by refreshSite / school edits.
 */
async function loadSchool(identifier: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`school-code:${identifier}`);
  const isCode = SCHOOL_CODE_PATTERN.test(identifier);
  const school = await db.school.findUnique({
    where: isCode ? { code: identifier } : { slug: identifier },
    select: { id: true, code: true, slug: true, siteType: true, parentSiteId: true, name: true, status: true },
  });
  if (school) {
    cacheTag(`school:${school.id}`);
    if (school.code !== identifier) cacheTag(`school-code:${school.code}`);
    if (school.slug && school.slug !== identifier) cacheTag(`school-code:${school.slug}`);
  }
  return school;
}

export const getSchoolByCode = cache(async (codeOrSlug: string) => {
  // School pages render per request (dates, visitor ids, sessions); only the DATA is cached.
  await connection();
  const key = codeOrSlug.toLowerCase();
  if (!SCHOOL_CODE_PATTERN.test(key) && !isValidTenantSlug(key)) return null;
  return loadSchool(key);
});
