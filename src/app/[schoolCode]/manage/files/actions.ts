"use server";

import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { rescanStorage } from "@/core/files";

export async function rescan(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const r = await rescanStorage(school.id);
  redirect(`/${schoolCode}/manage/files?scanned=${r.total}&added=${r.added}&removed=${r.removed}`);
}
