import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

export const SCHOOL_CODE_PATTERN = /^\d{10}$/;

/** schools is not RLS-protected: it holds public identity (code, name, status). */
export const getSchoolByCode = cache(async (code: string) => {
  if (!SCHOOL_CODE_PATTERN.test(code)) return null;
  return db.school.findUnique({ where: { code } });
});
