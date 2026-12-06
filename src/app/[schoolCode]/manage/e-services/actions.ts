"use server";

import { revalidatePath } from "next/cache";
import { canManageModule, requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { objectExists, schoolKeyPrefix } from "@/core/storage";
import { deleteSchoolFile } from "@/core/files";
import { isIconName } from "@/components/icons/registry";
import {
  CENTRAL_ESERVICE_ICON_KEY,
  ESERVICE_ICON_KEY,
  HEX_COLOR_RE,
  isEServiceHomeMode,
  isEServiceStyle,
  normalizeEServiceUrl,
} from "@/core/e-services/meta";

export type SchoolEServiceState = { ok?: string; error?: string };

async function requireManager(schoolCode: string) {
  const ctx = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  if (!canManageModule(ctx.membership, "eServices")) throw new Error("forbidden");
  return { ...ctx, db: tenantDb(ctx.school.id), prefix: schoolKeyPrefix(ctx.school.id) };
}

async function refreshEServices(schoolCode: string) {
  await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage/e-services`);
}

export async function saveSchoolEServiceAction(_prev: SchoolEServiceState, form: FormData): Promise<SchoolEServiceState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  let ctx: Awaited<ReturnType<typeof requireManager>>;
  try {
    ctx = await requireManager(schoolCode);
  } catch {
    return { error: "คุณไม่ได้รับสิทธิ์จัดการบริการ E-Service" };
  }
  const { school, db, prefix } = ctx;

  const id = String(form.get("id") ?? "").trim() || null;
  const title = String(form.get("title") ?? "").trim().slice(0, 80);
  const description = String(form.get("description") ?? "").trim().slice(0, 200) || null;
  const category = String(form.get("category") ?? "").trim().slice(0, 60) || "บริการสาธารณะ";
  const iconType = String(form.get("iconType")) === "IMAGE" ? "IMAGE" : "ICON";
  const iconNameRaw = String(form.get("iconName") ?? "globe");
  const iconName = isIconName(iconNameRaw) ? iconNameRaw : "globe";
  const iconColorRaw = String(form.get("iconColor") ?? "#2563eb");
  const iconColor = HEX_COLOR_RE.test(iconColorRaw) ? iconColorRaw : "#2563eb";
  const iconKeyRaw = String(form.get("iconKey") ?? "").trim();
  const url = normalizeEServiceUrl(String(form.get("url") ?? ""));
  const accessMode = String(form.get("accessMode")) === "AUTH_REQUIRED" ? "AUTH_REQUIRED" : "PUBLIC";
  const openNewTab = form.get("openNewTab") === "on";
  const showOnHome = form.get("showOnHome") === "on";
  const showInPopup = form.get("showInPopup") === "on";
  const enabled = form.get("enabled") === "on";

  if (!title) return { error: "กรุณาระบุชื่อบริการ" };
  if (!url) return { error: "ลิงก์ต้องขึ้นต้นด้วย / (หน้าในเว็บนี้) หรือ https://" };

  const existing = id ? await db.schoolEService.findFirst({ where: { id } }) : null;
  if (id && !existing) return { error: "ไม่พบบริการที่ต้องการแก้ไข" };

  let iconKey: string | null = null;
  let iconIsPlatform = false;
  if (iconType === "IMAGE") {
    if (ESERVICE_ICON_KEY.test(iconKeyRaw)) {
      if (iconKeyRaw !== existing?.iconKey && !(await objectExists(prefix + iconKeyRaw))) {
        return { error: "ไม่พบไฟล์ไอคอนที่อัปโหลด กรุณาอัปโหลดใหม่" };
      }
      iconKey = iconKeyRaw;
      iconIsPlatform = false;
    } else if (existing?.iconIsPlatform && existing.iconKey === iconKeyRaw && CENTRAL_ESERVICE_ICON_KEY.test(iconKeyRaw)) {
      iconKey = iconKeyRaw;
      iconIsPlatform = true;
    } else {
      return { error: "กรุณาอัปโหลดรูปไอคอน (1:1)" };
    }
  }

  const data = {
    title,
    description,
    category,
    iconType,
    iconName,
    iconColor,
    iconKey,
    iconIsPlatform,
    url,
    accessMode,
    openNewTab,
    showOnHome,
    showInPopup,
    enabled,
  };

  if (existing) {
    await db.schoolEService.update({ where: { id: existing.id }, data });
    if (existing.iconKey && !existing.iconIsPlatform && existing.iconKey !== iconKey) {
      await deleteSchoolFile(school.id, existing.iconKey);
    }
  } else {
    const last = await db.schoolEService.aggregate({ _max: { sortOrder: true } });
    await db.schoolEService.create({
      data: { ...data, schoolId: school.id, sortOrder: (last._max.sortOrder ?? -1) + 1 },
    });
  }

  await refreshEServices(schoolCode);
  return { ok: existing ? "บันทึกการแก้ไขแล้ว" : "เพิ่มบริการ E-Service แล้ว" };
}

export async function pickCentralEServiceAction(schoolCode: string, centralId: string) {
  const { school, db } = await requireManager(schoolCode);
  const central = await platformDb().centralEService.findFirst({ where: { id: centralId, active: true } });
  if (!central) return;
  const dup = await db.schoolEService.findFirst({ where: { centralServiceId: central.id }, select: { id: true } });
  if (dup) return;

  const last = await db.schoolEService.aggregate({ _max: { sortOrder: true } });
  await db.schoolEService.create({
    data: {
      schoolId: school.id,
      centralServiceId: central.id,
      title: central.title,
      description: central.description,
      category: central.category,
      iconType: central.iconType,
      iconName: central.iconName,
      iconColor: central.iconColor,
      iconKey: central.iconKey,
      iconIsPlatform: Boolean(central.iconKey),
      url: central.url,
      accessMode: central.accessMode,
      openNewTab: central.openNewTab,
      showOnHome: true,
      showInPopup: true,
      sortOrder: (last._max.sortOrder ?? -1) + 1,
      enabled: true,
    },
  });
  await refreshEServices(schoolCode);
}

export async function reorderSchoolEServicesAction(schoolCode: string, ids: string[]) {
  const { db } = await requireManager(schoolCode);
  const own = await db.schoolEService.findMany({ select: { id: true } });
  const known = new Set(own.map((x) => x.id));
  if (ids.length !== known.size || !ids.every((id) => known.has(id))) return;
  for (const [i, id] of ids.entries()) {
    await db.schoolEService.update({ where: { id }, data: { sortOrder: i } });
  }
  await refreshEServices(schoolCode);
}

export async function toggleSchoolEServiceAction(
  schoolCode: string,
  id: string,
  field: "enabled" | "showOnHome" | "showInPopup",
  value: boolean,
) {
  const { db } = await requireManager(schoolCode);
  await db.schoolEService.updateMany({ where: { id }, data: { [field]: value } });
  await refreshEServices(schoolCode);
}

export async function deleteSchoolEServiceAction(schoolCode: string, id: string) {
  const { school, db } = await requireManager(schoolCode);
  const existing = await db.schoolEService.findFirst({ where: { id } });
  if (!existing) return;
  await db.schoolEService.delete({ where: { id: existing.id } });
  if (existing.iconKey && !existing.iconIsPlatform) {
    await deleteSchoolFile(school.id, existing.iconKey);
  }
  await refreshEServices(schoolCode);
}

export async function saveEServiceStyleAction(schoolCode: string, style: string) {
  const { school, db } = await requireManager(schoolCode);
  const valid = isEServiceStyle(style) ? style : "glass";
  await db.schoolSettings.upsert({
    where: { schoolId: school.id },
    update: { eServiceStyle: valid },
    create: { schoolId: school.id, eServiceStyle: valid },
  });
  await refreshEServices(schoolCode);
}

export async function saveEServiceHomeModeAction(schoolCode: string, mode: string) {
  const { school, db } = await requireManager(schoolCode);
  const valid = isEServiceHomeMode(mode) ? mode : "compact";
  await db.schoolSettings.upsert({
    where: { schoolId: school.id },
    update: { eServiceHomeMode: valid },
    create: { schoolId: school.id, eServiceHomeMode: valid },
  });
  await refreshEServices(schoolCode);
}

export async function toggleEServiceDelegationAction(schoolCode: string, membershipId: string, enabled: boolean) {
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const db = tenantDb(school.id);
  const member = await db.membership.findFirst({ where: { id: membershipId, role: "TEACHER" } });
  if (!member) return;
  const set = new Set(member.delegatedModules);
  if (enabled) set.add("eServices");
  else set.delete("eServices");
  await db.membership.update({ where: { id: member.id }, data: { delegatedModules: [...set] } });
  revalidatePath(`/${schoolCode}/manage/e-services`);
  revalidatePath(`/${schoolCode}/manage/users`);
}
