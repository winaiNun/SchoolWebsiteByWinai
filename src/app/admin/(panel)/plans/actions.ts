"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { isModuleKey } from "@/core/site/modules";

export type PlanActionState = { ok?: string; error?: string };

const CODE_RE = /^[a-z0-9][a-z0-9_-]{1,29}$/;

export async function savePlan(_prev: PlanActionState, form: FormData): Promise<PlanActionState> {
  await requireSuperAdmin();
  const id = String(form.get("id") ?? "").trim();
  const code = String(form.get("code") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  const description = String(form.get("description") ?? "").trim().slice(0, 300) || null;
  const rank = Number(form.get("rank") ?? 0);
  const storageQuotaMb = Number(form.get("storageQuotaMb") ?? 1024);
  const includedModules = form.getAll("includedModules").map(String).filter(isModuleKey);
  const active = form.get("active") !== "off";

  if (!id && !CODE_RE.test(code)) return { error: "รหัสแพ็กเกจใช้ได้เฉพาะ a-z 0-9 _ - (2–30 ตัว)" };
  if (!name) return { error: "กรุณากรอกชื่อแพ็กเกจ" };
  if (!Number.isFinite(rank) || rank < 0 || rank > 999) return { error: "ระดับสิทธิ์ (Rank) ต้องเป็นตัวเลข 0–999" };
  if (!Number.isFinite(storageQuotaMb) || storageQuotaMb < 100) return { error: "โควตาพื้นที่ต้องอย่างน้อย 100 MB" };

  const pdb = platformDb();
  if (id) {
    await pdb.plan.update({
      where: { id },
      data: { name, description, rank: Math.round(rank), storageQuotaMb: Math.round(storageQuotaMb), includedModules, active },
    });
    revalidatePath("/admin/plans");
    return { ok: `บันทึกแพ็กเกจ "${name}" แล้ว` };
  }

  if (await pdb.plan.findUnique({ where: { code } })) return { error: `มีรหัสแพ็กเกจ "${code}" อยู่แล้ว` };
  await pdb.plan.create({
    data: { code, name, description, rank: Math.round(rank), storageQuotaMb: Math.round(storageQuotaMb), includedModules, active: true },
  });
  revalidatePath("/admin/plans");
  return { ok: `เพิ่มแพ็กเกจ "${name}" แล้ว` };
}

export async function togglePlanActive(form: FormData) {
  await requireSuperAdmin();
  const id = String(form.get("id") ?? "");
  const active = form.get("active") === "true";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  await platformDb().plan.update({ where: { id }, data: { active } });
  revalidatePath("/admin/plans");
}
