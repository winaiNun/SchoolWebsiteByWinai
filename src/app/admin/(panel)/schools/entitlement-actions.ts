"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { GRACE_DAYS } from "@/core/entitlements/meta";
import { isAcademicFeatureKey } from "@/core/academic/meta";
import type { EntitlementKind, SubscriptionStatus } from "@/generated/prisma/client";

export type EntitlementState = { ok?: string; error?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const SUB_STATUSES = ["ACTIVE", "GRACE", "EXPIRED", "CANCELED"] as const;
const ENT_KINDS = ["MODULE", "MEDIA_ITEM", "MEDIA_COLLECTION"] as const;

export async function saveSchoolSubscription(_prev: EntitlementState, form: FormData): Promise<EntitlementState> {
  const session = await requireSuperAdmin();
  const schoolId = String(form.get("schoolId") ?? "");
  const planId = String(form.get("planId") ?? "");
  const status = String(form.get("status") ?? "ACTIVE");
  const startsRaw = String(form.get("startsAt") ?? "").trim();
  const endsRaw = String(form.get("endsAt") ?? "").trim();
  const note = String(form.get("note") ?? "").trim().slice(0, 500) || null;

  if (!UUID.test(schoolId)) return { error: "ไม่พบโรงเรียน" };
  if (!UUID.test(planId)) return { error: "กรุณาเลือกแพ็กเกจ" };
  if (!SUB_STATUSES.includes(status as SubscriptionStatus)) return { error: "สถานะไม่ถูกต้อง" };

  const pdb = platformDb();
  const school = await pdb.school.findUnique({ where: { id: schoolId }, select: { code: true } });
  if (!school) return { error: "ไม่พบโรงเรียน" };

  const startsAt = startsRaw ? new Date(`${startsRaw}T00:00:00+07:00`) : new Date();
  const endsAt = endsRaw ? new Date(`${endsRaw}T23:59:59+07:00`) : null;
  if (Number.isNaN(startsAt.getTime()) || (endsAt && Number.isNaN(endsAt.getTime()))) {
    return { error: "วันที่ไม่ถูกต้อง" };
  }
  const graceEndsAt = endsAt ? new Date(endsAt.getTime() + GRACE_DAYS * 86_400_000) : null;

  await pdb.schoolSubscription.upsert({
    where: { schoolId },
    create: {
      schoolId,
      planId,
      status: status as SubscriptionStatus,
      startsAt,
      endsAt,
      graceEndsAt,
      note,
      updatedByUserId: session.user.id,
    },
    update: {
      planId,
      status: status as SubscriptionStatus,
      startsAt,
      endsAt,
      graceEndsAt,
      note,
      updatedByUserId: session.user.id,
    },
  });

  revalidatePath(`/admin/schools/${schoolId}`);
  revalidatePath("/admin/plans");
  await refreshSite(school.code);
  return { ok: "บันทึกแพ็กเกจเรียบร้อย" };
}

export async function grantSchoolEntitlement(_prev: EntitlementState, form: FormData): Promise<EntitlementState> {
  const session = await requireSuperAdmin();
  const schoolId = String(form.get("schoolId") ?? "");
  const kind = String(form.get("kind") ?? "");
  const targetId = String(form.get("targetId") ?? "").trim().slice(0, 80);
  const endsRaw = String(form.get("endsAt") ?? "").trim();
  const note = String(form.get("note") ?? "").trim().slice(0, 500) || null;

  if (!UUID.test(schoolId)) return { error: "ไม่พบโรงเรียน" };
  if (!ENT_KINDS.includes(kind as EntitlementKind)) return { error: "ประเภทสิทธิ์ไม่ถูกต้อง" };
  if (!targetId) return { error: "กรุณาเลือกรายการที่ต้องการเปิดสิทธิ์" };

  const endsAt = endsRaw ? new Date(`${endsRaw}T23:59:59+07:00`) : null;
  if (endsAt && Number.isNaN(endsAt.getTime())) return { error: "วันหมดอายุไม่ถูกต้อง" };

  const pdb = platformDb();
  const school = await pdb.school.findUnique({ where: { id: schoolId }, select: { code: true } });
  if (!school) return { error: "ไม่พบโรงเรียน" };

  await pdb.schoolEntitlement.upsert({
    where: {
      schoolId_kind_targetId: {
        schoolId,
        kind: kind as EntitlementKind,
        targetId,
      },
    },
    create: {
      schoolId,
      kind: kind as EntitlementKind,
      targetId,
      endsAt,
      note,
      grantedByUserId: session.user.id,
    },
    update: {
      endsAt,
      note,
      grantedByUserId: session.user.id,
    },
  });

  revalidatePath(`/admin/schools/${schoolId}`);
  await refreshSite(school.code);
  return { ok: "เปิดสิทธิ์พิเศษเรียบร้อย" };
}

export async function revokeSchoolEntitlement(form: FormData) {
  await requireSuperAdmin();
  const id = String(form.get("id") ?? "");
  const schoolId = String(form.get("schoolId") ?? "");
  if (!UUID.test(id) || !UUID.test(schoolId)) return;
  const pdb = platformDb();
  const school = await pdb.school.findUnique({ where: { id: schoolId }, select: { code: true } });
  await pdb.schoolEntitlement.delete({ where: { id } }).catch(() => {});
  revalidatePath(`/admin/schools/${schoolId}`);
  if (school) await refreshSite(school.code);
}

export async function toggleAcademicEntitlement(form: FormData) {
  const session = await requireSuperAdmin();
  const schoolId = String(form.get("schoolId") ?? "");
  const featureKey = String(form.get("featureKey") ?? "");
  const enable = String(form.get("enable") ?? "") === "true";

  if (!UUID.test(schoolId) || !isAcademicFeatureKey(featureKey)) return;

  const pdb = platformDb();
  const school = await pdb.school.findUnique({ where: { id: schoolId }, select: { code: true } });
  if (!school) return;

  if (enable) {
    await pdb.schoolEntitlement.upsert({
      where: {
        schoolId_kind_targetId: {
          schoolId,
          kind: "MODULE",
          targetId: featureKey,
        },
      },
      create: {
        schoolId,
        kind: "MODULE",
        targetId: featureKey,
        note: "เปิดสิทธิ์ฝ่ายบริหารวิชาการโดยแอดมินกลาง",
        grantedByUserId: session.user.id,
      },
      update: {
        endsAt: null,
        grantedByUserId: session.user.id,
      },
    });
    // Also ensure the school_modules row for "academic" is enabled when turning on any academic feature
    await pdb.schoolModule.upsert({
      where: { schoolId_module: { schoolId, module: "academic" } },
      create: { schoolId, module: "academic", enabled: true },
      update: { enabled: true },
    });
  } else {
    await pdb.schoolEntitlement
      .delete({
        where: {
          schoolId_kind_targetId: {
            schoolId,
            kind: "MODULE",
            targetId: featureKey,
          },
        },
      })
      .catch(() => {});
  }

  revalidatePath(`/admin/schools/${schoolId}`);
  await refreshSite(school.code);
}
