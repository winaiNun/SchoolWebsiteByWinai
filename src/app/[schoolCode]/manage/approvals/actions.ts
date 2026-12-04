"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { decideApproval } from "@/core/approvals";

export async function decide(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const { school, session, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const id = String(form.get("id") ?? "");
  const approve = form.get("decision") === "approve";
  await decideApproval(school.id, id, session.user.id, membership.role, approve, String(form.get("comment") ?? ""));
  revalidatePath(`/${schoolCode}/manage/approvals`);
}
