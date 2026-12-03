import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import type { SchoolRole } from "@/generated/prisma/client";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** Super admin only. Redirects to /admin/login otherwise. */
export async function requireSuperAdmin() {
  const session = await getSession();
  if (!session || session.user.platformRole !== "superadmin") redirect("/admin/login");
  return session;
}

/**
 * Signed-in member of the school in the URL. The URL decides the school;
 * a session from another school is treated as not signed in here.
 */
export async function requireSchoolMember(schoolCode: string, roles?: SchoolRole[]) {
  const school = await getSchoolByCode(schoolCode);
  if (!school) notFound();

  const session = await getSession();
  if (!session) redirect(`/${schoolCode}/login`);

  const membership = await tenantDb(school.id).membership.findUnique({
    where: { userId_schoolId: { userId: session.user.id, schoolId: school.id } },
  });
  if (!membership) {
    // self-registered staff waiting for approval (PLAN §20.1)
    const pending = await tenantDb(school.id).staff.findFirst({ where: { userId: session.user.id, status: "PENDING" }, select: { id: true } });
    redirect(`/${schoolCode}/login?error=${pending ? "pending" : "wrong-school"}`);
  }
  if (roles && !roles.includes(membership.role)) redirect(`/${schoolCode}/manage?error=forbidden`);

  return { session, school, membership };
}
