"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { decideApproval, SITE_VISIBLE_APPROVALS } from "@/core/approvals";
import { refreshSite } from "@/core/tenant/cache";

export async function decide(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const { school, session, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const id = String(form.get("id") ?? "");
  const approve = form.get("decision") === "approve";
  const res = await decideApproval(school.id, id, session.user.id, membership.role, approve, String(form.get("comment") ?? ""));
  const mod = "module" in res ? res.module : undefined;
  if (approve && mod && SITE_VISIBLE_APPROVALS.has(mod)) await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage`, "layout");
}
