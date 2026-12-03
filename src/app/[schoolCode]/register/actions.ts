"use server";

import { timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { getSite } from "@/core/site/data";
import { label } from "@/core/site/label";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { createCredentialUser, LOCAL_ID_PATTERN, schoolUsername } from "@/core/auth/users";
import { rateLimit } from "@/lib/rate-limit";

export type RegisterState = { ok?: string; error?: string; values?: Record<string, string> };

const KEEP = ["prefix", "firstName", "lastName", "position", "localId", "phone", "email"] as const;

function sameCode(a: string, b: string) {
  const x = Buffer.from(a.trim().toUpperCase());
  const y = Buffer.from(b.trim().toUpperCase());
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Staff self-registration (PLAN §20.1): needs the school's join code. Bots are slowed by a honeypot
 * field and a per-IP limit. Creates the account + person + staff row; without approval there is
 * no membership yet, so the account cannot open the back office until an admin approves it.
 */
export async function registerStaff(_prev: RegisterState, form: FormData): Promise<RegisterState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const site = await getSite(schoolCode);
  if (!site || !site.modules.staff) return { error: "not found" };
  const school = site.school;
  const v = Object.fromEntries(KEEP.map((k) => [k, String(form.get(k) ?? "").trim().slice(0, 120)])) as Record<(typeof KEEP)[number], string>;
  const values = { ...v };

  // honeypot: humans never see this field
  if (String(form.get("website") ?? "") !== "") return { ok: label(site, "staff.register.done", { username: v.localId }) };

  const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const limit = rateLimit(`register:${school.id}:${ip}`, 5, 15 * 60_000);
  if (!limit.ok) return { error: label(site, "staff.register.errorRate", { minutes: Math.ceil(limit.retryAfterSec / 60) }), values };

  const settings = await tenantDb(school.id).schoolSettings.findUnique({ where: { schoolId: school.id }, select: { staffJoinCode: true, staffJoinApproval: true } });
  if (!settings?.staffJoinCode) return { error: label(site, "staff.register.closed") };
  if (!sameCode(String(form.get("code") ?? ""), settings.staffJoinCode)) return { error: label(site, "staff.register.errorCode"), values };

  const password = String(form.get("password") ?? "");
  const okInput =
    v.firstName && v.lastName && v.position && LOCAL_ID_PATTERN.test(v.localId) && password.length >= 8 && password.length <= 128 && form.get("consent") === "on" && (!v.email || /^\S+@\S+\.\S+$/.test(v.email));
  if (!okInput) return { error: label(site, "staff.register.errorInput"), values };

  const username = schoolUsername(school.code, v.localId);
  const autoApprove = !settings.staffJoinApproval;
  const taken = await tenantTx(school.id, async (tx) => {
    if (await tx.user.findUnique({ where: { username } })) return true;
    const user = await createCredentialUser(tx, { name: `${v.prefix}${v.firstName} ${v.lastName}`.trim(), username, password });
    const person = await tx.person.create({ data: { schoolId: school.id, prefix: v.prefix || null, firstName: v.firstName, lastName: v.lastName } });
    await tx.staff.create({
      data: {
        schoolId: school.id,
        personId: person.id,
        userId: user.id,
        position: v.position.slice(0, 80),
        phone: v.phone.slice(0, 30) || null,
        email: v.email.slice(0, 120) || null,
        status: autoApprove ? "ACTIVE" : "PENDING",
        registeredAt: new Date(),
      },
    });
    if (autoApprove) await tx.membership.create({ data: { userId: user.id, schoolId: school.id, role: "TEACHER" } });
    await tx.auditLog.create({ data: { schoolId: school.id, userId: user.id, action: "staff.register", detail: { autoApprove } } });
    return false;
  });
  if (taken) return { error: label(site, "staff.register.errorTaken"), values };

  if (autoApprove) await refreshSite(school.code);
  return { ok: autoApprove ? label(site, "staff.register.doneActive", { username: v.localId }) : label(site, "staff.register.done", { username: v.localId }) };
}
