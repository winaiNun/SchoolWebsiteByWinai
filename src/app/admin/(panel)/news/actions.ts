"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { objectExists, PLATFORM_KEY_PREFIX } from "@/core/storage";

export type CentralNewsState = { ok?: string; error?: string };

const CENTRAL_NEWS_COVER_RE = /^central-news\/[0-9a-f-]{36}\.(?:webp|png|jpe?g)$/;

export async function saveCentralPostAction(_prev: CentralNewsState, form: FormData): Promise<CentralNewsState> {
  await requireSuperAdmin();
  const db = platformDb();

  const id = String(form.get("id") ?? "").trim() || null;
  const title = String(form.get("title") ?? "").trim().slice(0, 220);
  if (!title) return { error: "กรุณากรอกหัวข้อข่าวส่วนกลาง" };

  const category = String(form.get("category") ?? "").trim().slice(0, 60) || "ข่าวส่วนกลาง";
  const body = String(form.get("body") ?? "").trim().slice(0, 20000);
  const externalRaw = String(form.get("externalUrl") ?? "").trim().slice(0, 600);
  const externalUrl = externalRaw ? (/^https?:\/\/[^\s"'<>]+$/i.test(externalRaw) ? externalRaw : null) : null;
  if (externalRaw && !externalUrl) return { error: "ลิงก์ภายนอกต้องขึ้นต้นด้วย http:// หรือ https://" };
  if (!externalUrl && !body) return { error: "กรุณากรอกเนื้อหาข่าว หรือระบุลิงก์ภายนอก/PDF" };

  const coverRaw = String(form.get("coverKey") ?? "").trim();
  let coverKey: string | null = null;
  if (coverRaw) {
    if (coverRaw.startsWith("/landing/")) {
      coverKey = coverRaw;
    } else if (CENTRAL_NEWS_COVER_RE.test(coverRaw)) {
      if (!(await objectExists(PLATFORM_KEY_PREFIX + coverRaw))) return { error: "ไม่พบไฟล์ภาพปกที่อัปโหลด กรุณาลองใหม่" };
      coverKey = coverRaw;
    } else {
      return { error: "ไฟล์ภาพปกไม่ถูกต้อง" };
    }
  }

  const published = form.get("published") !== "off";
  const data = { title, category, body, externalUrl, coverKey, published };

  if (id) {
    await db.centralPost.update({ where: { id }, data });
  } else {
    await db.centralPost.create({ data: { ...data, publishedAt: new Date() } });
  }

  revalidatePath("/admin/news");
  return { ok: id ? "บันทึกการแก้ไขข่าวส่วนกลางแล้ว" : "สร้างข่าวส่วนกลางเรียบร้อยแล้ว" };
}

export async function toggleCentralPostAction(id: string, published: boolean) {
  await requireSuperAdmin();
  await platformDb().centralPost.update({ where: { id }, data: { published } });
  revalidatePath("/admin/news");
}

export async function deleteCentralPostAction(id: string) {
  await requireSuperAdmin();
  await platformDb().centralPost.delete({ where: { id } });
  revalidatePath("/admin/news");
}
