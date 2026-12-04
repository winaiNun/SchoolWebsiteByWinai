"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { VIEW_AS_COOKIE, VIEW_AS_MINUTES, viewAsSchoolCode } from "@/core/auth/view-as";

/** Super admin opens a school's back office read-only (logged in that school's audit log). */
export async function startViewAs(form: FormData) {
  const session = await requireSuperAdmin();
  const schoolId = String(form.get("schoolId") ?? "");
  const school = await platformDb().school.findUnique({ where: { id: schoolId }, select: { id: true, code: true } });
  if (!school) redirect("/admin/schools");
  await platformDb().auditLog.create({
    data: { schoolId: school.id, userId: session.user.id, action: "platform.view_as.start", detail: { by: session.user.name, minutes: VIEW_AS_MINUTES } },
  });
  (await cookies()).set(VIEW_AS_COOKIE, `${school.code}.${session.user.id}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: VIEW_AS_MINUTES * 60,
  });
  redirect(`/${school.code}/manage`);
}

export async function stopViewAs() {
  const session = await requireSuperAdmin();
  const code = await viewAsSchoolCode(session.user.id);
  (await cookies()).delete(VIEW_AS_COOKIE);
  const school = code ? await platformDb().school.findUnique({ where: { code }, select: { id: true } }) : null;
  if (school) {
    await platformDb().auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "platform.view_as.stop", detail: { by: session.user.name } } });
    redirect(`/admin/schools/${school.id}`);
  }
  redirect("/admin");
}
