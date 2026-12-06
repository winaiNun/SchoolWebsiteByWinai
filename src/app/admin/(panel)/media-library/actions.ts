"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { isAccessTier, isMediaKind } from "@/core/media-library/meta";
import { MEDIA_KEY } from "@/core/storage";

export type MediaAdminState = { ok?: string; error?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,79}$/;
const URL_RE = /^https?:\/\/[^\s"'<>]+$/i;

const cleanText = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max) || null;
const cleanTags = (raw: string) =>
  raw
    .split(",")
    .map((s) => s.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 12);

export async function createCentralCollection(_prev: MediaAdminState, form: FormData): Promise<MediaAdminState> {
  await requireSuperAdmin();
  const slug = String(form.get("slug") ?? "").trim().toLowerCase();
  const title = cleanText(form, "title", 160);
  const description = cleanText(form, "description", 500);
  const accessTier = String(form.get("accessTier") ?? "FREE");
  const minPlanRank = Number(form.get("minPlanRank") ?? 0);

  if (!SLUG_RE.test(slug)) return { error: "รหัสชุดสื่อ (slug) ใช้ได้เฉพาะ a-z 0-9 และ - (2–80 ตัว)" };
  if (!title) return { error: "กรุณากรอกชื่อชุดสื่อ" };
  if (!isAccessTier(accessTier)) return { error: "ระดับสิทธิ์ไม่ถูกต้อง" };

  const pdb = platformDb();
  if (await pdb.centralMediaCollection.findUnique({ where: { slug } })) {
    return { error: `มีรหัสชุดสื่อ "${slug}" อยู่แล้ว` };
  }

  await pdb.centralMediaCollection.create({
    data: {
      slug,
      title,
      description,
      accessTier,
      minPlanRank: Number.isFinite(minPlanRank) && minPlanRank >= 0 ? Math.round(minPlanRank) : 0,
      published: true,
    },
  });
  revalidatePath("/admin/media-library");
  return { ok: `เพิ่มชุดสื่อ "${title}" แล้ว` };
}

export async function deleteCentralCollection(form: FormData) {
  await requireSuperAdmin();
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  await platformDb().centralMediaCollection.delete({ where: { id } }).catch(() => {});
  revalidatePath("/admin/media-library");
}

export async function createCentralMediaItem(_prev: MediaAdminState, form: FormData): Promise<MediaAdminState> {
  await requireSuperAdmin();
  const title = cleanText(form, "title", 200);
  const summary = cleanText(form, "summary", 500);
  const kind = String(form.get("kind") ?? "DOCUMENT");
  const collectionId = String(form.get("collectionId") ?? "").trim() || null;
  const category = cleanText(form, "category", 80);
  const subjectGroup = cleanText(form, "subjectGroup", 80);
  const gradeLevels = form.getAll("gradeLevels").map((v) => String(v).trim()).filter(Boolean).slice(0, 10);
  const tags = cleanTags(String(form.get("tags") ?? ""));
  const coverKeyRaw = String(form.get("coverKey") ?? "").trim();
  const externalUrl = cleanText(form, "externalUrl", 500);
  const previewUrl = cleanText(form, "previewUrl", 500);
  const accessTier = String(form.get("accessTier") ?? "FREE");
  const minPlanRank = Number(form.get("minPlanRank") ?? 0);

  if (!title) return { error: "กรุณากรอกชื่อสื่อ" };
  if (!isMediaKind(kind)) return { error: "ชนิดสื่อไม่ถูกต้อง" };
  if (!isAccessTier(accessTier)) return { error: "ระดับสิทธิ์ไม่ถูกต้อง" };
  if (collectionId && !UUID.test(collectionId)) return { error: "ชุดสื่อไม่ถูกต้อง" };
  if (externalUrl && !URL_RE.test(externalUrl)) return { error: "ลิงก์สื่อต้องขึ้นต้นด้วย http:// หรือ https://" };
  if (previewUrl && !URL_RE.test(previewUrl)) return { error: "ลิงก์ตัวอย่างต้องขึ้นต้นด้วย http:// หรือ https://" };
  if (!externalUrl) return { error: "กรุณาระบุลิงก์สื่อ (เช่น PDF, วิดีโอ, Google Drive, สื่ออินเทอร์แอกทีฟ)" };

  const coverKey = coverKeyRaw && MEDIA_KEY.test(coverKeyRaw) && coverKeyRaw.startsWith("medialib/") ? coverKeyRaw : null;

  await platformDb().centralMediaItem.create({
    data: {
      title,
      summary,
      kind,
      collectionId,
      category,
      subjectGroup,
      gradeLevels,
      tags,
      coverKey,
      externalUrl,
      previewUrl,
      accessTier,
      minPlanRank: accessTier === "PLAN" && Number.isFinite(minPlanRank) ? Math.max(0, Math.round(minPlanRank)) : 0,
      published: true,
    },
  });
  revalidatePath("/admin/media-library");
  return { ok: `เพิ่มสื่อกลาง "${title}" แล้ว` };
}

export async function toggleCentralMediaPublished(form: FormData) {
  await requireSuperAdmin();
  const id = String(form.get("id") ?? "");
  const published = form.get("published") === "true";
  if (!UUID.test(id)) return;
  await platformDb().centralMediaItem.update({ where: { id }, data: { published } });
  revalidatePath("/admin/media-library");
}

export async function deleteCentralMediaItem(form: FormData) {
  await requireSuperAdmin();
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  await platformDb().centralMediaItem.delete({ where: { id } }).catch(() => {});
  revalidatePath("/admin/media-library");
}
