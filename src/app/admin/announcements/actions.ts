"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { deleteObject, MEDIA_KEY, objectExists, PLATFORM_KEY_PREFIX } from "@/core/storage";
import { ANNOUNCEMENT_LIMITS as L, isManageTarget } from "@/core/announcements/meta";
import { MODULES } from "@/core/site/modules";
import { isAffiliation } from "@/core/school-info/meta";
import { parseBangkokLocal } from "@/core/thai-date";
import type { SchoolAffiliation } from "@/generated/prisma/client";

export type AnnouncementState = { ok?: string; error?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const str = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max);

/** Create (no id) or update an announcement. */
export async function saveAnnouncement(_prev: AnnouncementState, form: FormData): Promise<AnnouncementState> {
  await requireSuperAdmin();
  const pdb = platformDb();
  const id = String(form.get("id") ?? "");
  if (id && !UUID.test(id)) return { error: "ไม่พบประกาศ" };
  const existing = id ? await pdb.announcement.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: "ไม่พบประกาศ" };

  const title = str(form, "title", L.title);
  const body = str(form, "body", L.body);
  if (!title) return { error: "กรอกหัวข้อ" };
  if (!body) return { error: "กรอกข้อความ" };

  // Button: a page inside the school's back office, or an external https link
  const linkKind = String(form.get("linkKind") ?? "none");
  let link: string | null = null;
  if (linkKind === "manage") {
    const t = String(form.get("manageTarget") ?? "");
    if (!isManageTarget(t)) return { error: "เลือกหน้าปลายทางของปุ่ม" };
    link = `manage:${t}`;
  } else if (linkKind === "external") {
    const u = str(form, "externalUrl", L.link);
    if (!/^https:\/\/[^\s]+$/.test(u)) return { error: "ลิงก์ภายนอกต้องขึ้นต้นด้วย https://" };
    link = u;
  }
  const buttonText = link ? str(form, "buttonText", L.button) || null : null;

  const imageKey = String(form.get("imageKey") ?? "") || null;
  if (imageKey && imageKey !== existing?.imageKey) {
    if (!MEDIA_KEY.test(imageKey) || !imageKey.startsWith("announcements/") || !(await objectExists(PLATFORM_KEY_PREFIX + imageKey))) {
      return { error: "รูปไม่ถูกต้อง อัปโหลดใหม่อีกครั้ง" };
    }
  }

  const startsRaw = String(form.get("startsAt") ?? "");
  const endsRaw = String(form.get("endsAt") ?? "");
  const startsAt = parseBangkokLocal(startsRaw);
  const endsAt = parseBangkokLocal(endsRaw);
  if ((startsRaw && !startsAt) || (endsRaw && !endsAt)) return { error: "วันที่ไม่ถูกต้อง" };
  if (startsAt && endsAt && endsAt <= startsAt) return { error: "วันสิ้นสุดต้องหลังวันเริ่ม" };

  const priority = Math.max(-100, Math.min(100, Math.trunc(Number(form.get("priority") ?? 0)) || 0));
  const audience = form.get("audience") === "MEMBERS" ? "MEMBERS" : "ADMINS";

  const provinceCodes = [...new Set(form.getAll("provinceCodes").map(String).filter((v) => /^\d{2}$/.test(v)).map(Number))];
  const areaIds = [...new Set(form.getAll("areaIds").map(String).filter((v) => UUID.test(v)))];
  if (areaIds.length && (await pdb.educationArea.count({ where: { id: { in: areaIds } } })) !== areaIds.length) return { error: "เขตพื้นที่ไม่ถูกต้อง" };
  const affiliations = [...new Set(form.getAll("affiliations").map(String).filter(isAffiliation))] as SchoolAffiliation[];
  const missingRaw = String(form.get("missingModule") ?? "");
  const missingModule = missingRaw in MODULES ? missingRaw : null;

  const data = {
    title,
    body,
    imageKey,
    buttonText,
    link,
    published: form.get("published") === "on",
    startsAt,
    endsAt,
    priority,
    dismissible: form.get("dismissible") === "on",
    audience,
    provinceCodes,
    areaIds,
    affiliations,
    missingModule,
  } as const;

  if (existing) {
    await pdb.announcement.update({ where: { id: existing.id }, data });
    if (existing.imageKey && existing.imageKey !== imageKey) await deleteObject(PLATFORM_KEY_PREFIX + existing.imageKey).catch(() => {});
    revalidatePath("/admin/announcements");
    return { ok: "บันทึกแล้ว" };
  }
  const created = await pdb.announcement.create({ data, select: { id: true } });
  revalidatePath("/admin/announcements");
  redirect(`/admin/announcements/${created.id}?created=1`);
}

export async function setAnnouncementPublished(form: FormData) {
  await requireSuperAdmin();
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  await platformDb().announcement.update({ where: { id }, data: { published: form.get("published") === "1" } }).catch(() => {});
  revalidatePath("/admin/announcements");
}

export async function deleteAnnouncement(form: FormData) {
  await requireSuperAdmin();
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  const pdb = platformDb();
  const a = await pdb.announcement.findUnique({ where: { id }, select: { imageKey: true } });
  if (!a) return;
  await pdb.announcement.delete({ where: { id } }); // events cascade
  if (a.imageKey) await deleteObject(PLATFORM_KEY_PREFIX + a.imageKey).catch(() => {});
  revalidatePath("/admin/announcements");
  redirect("/admin/announcements");
}
