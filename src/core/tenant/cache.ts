import "server-only";
import { cacheLife, cacheTag, revalidatePath, updateTag } from "next/cache";
import { getSchoolByCode } from "./school";

/**
 * Per-school cache (PLAN §18.3 / §18.4). Every cached read of school data carries the tag
 * `school:<id>` — so one school's save clears only that school, and a cache entry can never
 * mix schools (the school id is also an argument, hence part of the cache key).
 */
export const schoolTag = (schoolId: string) => `school:${schoolId}`;
export const schoolCodeTag = (code: string) => `school-code:${code}`;

/**
 * Call first thing inside a `"use cache"` function that reads one school's data.
 * "minutes" for anything with a schedule (scheduled posts, timed slides) — it re-checks every
 * minute; "hours" for data that only changes when an admin saves (those saves clear it at once).
 */
export function cacheForSchool(schoolId: string, life: "minutes" | "hours" = "hours") {
  cacheTag(schoolTag(schoolId));
  if (life === "minutes") cacheLife("minutes");
  else cacheLife("hours");
}

/**
 * After an admin changes anything visitors can see (Server Actions only).
 * The admin sees the change immediately; other schools' caches are untouched.
 */
export async function refreshSite(schoolCode: string) {
  const school = await getSchoolByCode(schoolCode);
  if (school) {
    updateTag(schoolTag(school.id));
    updateTag(schoolCodeTag(school.code));
    revalidatePath(`/${school.code}`, "layout");
    if (school.slug) {
      updateTag(schoolCodeTag(school.slug));
      revalidatePath(`/${school.slug}`, "layout");
    }
  } else {
    updateTag(schoolCodeTag(schoolCode));
    revalidatePath(`/${schoolCode}`, "layout");
  }
}
