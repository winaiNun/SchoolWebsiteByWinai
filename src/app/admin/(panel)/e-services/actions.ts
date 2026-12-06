"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { isIconName } from "@/components/icons/registry";
import {
  CENTRAL_ESERVICE_ICON_KEY,
  HEX_COLOR_RE,
  normalizeEServiceUrl,
} from "@/core/e-services/meta";

export type CentralEServiceState = { ok?: string; error?: string };

export async function saveCentralEServiceAction(_prev: CentralEServiceState, form: FormData): Promise<CentralEServiceState> {
  await requireSuperAdmin();
  const db = platformDb();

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
  const iconKey = iconType === "IMAGE" && CENTRAL_ESERVICE_ICON_KEY.test(iconKeyRaw) ? iconKeyRaw : null;
  const url = normalizeEServiceUrl(String(form.get("url") ?? ""));
  const accessMode = String(form.get("accessMode")) === "AUTH_REQUIRED" ? "AUTH_REQUIRED" : "PUBLIC";
  const openNewTab = form.get("openNewTab") === "on";
  const active = form.get("active") === "on";

  if (!title) return { error: "กรุณาระบุชื่อบริการ" };
  if (!url) return { error: "ลิงก์ต้องขึ้นต้นด้วย / (ภายในเว็บโรงเรียน) หรือ https://" };
  if (iconType === "IMAGE" && !iconKey) return { error: "กรุณาอัปโหลดรูปไอคอน" };

  const data = { title, description, category, iconType, iconName, iconColor, iconKey, url, accessMode, openNewTab, active };

  if (id) {
    await db.centralEService.update({ where: { id }, data });
  } else {
    const last = await db.centralEService.aggregate({ _max: { sortOrder: true } });
    await db.centralEService.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
  }

  revalidatePath("/admin/e-services");
  return { ok: id ? "บันทึกการแก้ไขแล้ว" : "เพิ่มบริการส่วนกลางแล้ว" };
}

export async function deleteCentralEServiceAction(id: string) {
  await requireSuperAdmin();
  await platformDb().centralEService.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/e-services");
}
