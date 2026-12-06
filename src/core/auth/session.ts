import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import type { Membership, SchoolRole } from "@/generated/prisma/client";
import { isServerAction, ReadOnlyError, viewAsMatches } from "@/core/auth/view-as";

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
  if (!membership && session.user.platformRole === "superadmin" && (await viewAsMatches(school.code, session.user.id))) {
    // super admin viewing this school read-only (view-as.ts): acts like a school admin for reading only
    if (await isServerAction()) throw new ReadOnlyError();
    const viewer: Membership = {
      id: "view-as",
      userId: session.user.id,
      schoolId: school.id,
      role: "SCHOOL_ADMIN",
      delegatedModules: [],
      createdAt: new Date(0),
    } as Membership;
    return { session, school, membership: viewer, viewAs: true as const };
  }
  if (!membership) {
    // self-registered staff waiting for approval (PLAN §20.1)
    const pending = await tenantDb(school.id).staff.findFirst({ where: { userId: session.user.id, status: "PENDING" }, select: { id: true } });
    redirect(`/${schoolCode}/login?error=${pending ? "pending" : "wrong-school"}`);
  }
  if (roles && !roles.includes(membership.role)) redirect(`/${schoolCode}/manage?error=forbidden`);

  return { session, school, membership, viewAs: false as const };
}

/** True when the member is SCHOOL_ADMIN or a TEACHER explicitly delegated for this module. */
export function canManageModule(membership: Pick<Membership, "role" | "delegatedModules">, moduleKey: string): boolean {
  if (membership.role === "SCHOOL_ADMIN") return true;
  if (membership.role === "TEACHER" && Array.isArray(membership.delegatedModules)) {
    return membership.delegatedModules.includes(moduleKey);
  }
  return false;
}
