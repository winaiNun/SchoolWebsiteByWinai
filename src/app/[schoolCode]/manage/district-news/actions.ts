"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { reviewDistrictSharedPost, tenantPathSegment } from "@/core/district";
import { refreshSite } from "@/core/tenant/cache";

export async function reviewDistrictNewsAction(schoolCode: string, postId: string, decision: "APPROVED" | "REJECTED") {
  const { session, school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (school.siteType !== "EDUCATION_AREA") return { ok: false, error: "เฉพาะเว็บไซต์เขตพื้นที่การศึกษาเท่านั้น" };

  const res = await reviewDistrictSharedPost(school.id, postId, decision, session.user.id);
  if (!res.ok) return res;

  const seg = tenantPathSegment(school);
  await refreshSite(school.code);
  if (school.slug) await refreshSite(school.slug);
  if (res.schoolCode) await refreshSite(res.schoolCode);
  revalidatePath(`/${seg}/manage/district-news`);
  revalidatePath(`/${seg}`);
  return { ok: true };
}
