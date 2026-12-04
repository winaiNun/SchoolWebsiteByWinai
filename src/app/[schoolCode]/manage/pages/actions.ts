"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { refreshSite } from "@/core/tenant/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { MEDIA_KEY, objectExists, schoolKeyPrefix } from "@/core/storage";
import { docToText, inlineMediaKeys, sanitizeDoc, type Doc } from "@/core/content/doc";
import { isPageTemplate, templateDoc } from "@/core/pages/templates";
import { deleteUnreferencedInline } from "@/core/content/media-refs";
import { snapshotOf, type PageSnapshot } from "@/core/pages";
import { isPageHeader, isPageLayout, SLUG_RE, slugify } from "@/core/pages/shared";
import { Prisma } from "@/generated/prisma/client";

export type PageFormState = { error?: string; ok?: string; at?: number };

const KEEP_REVISIONS = 20;
const EMPTY_DOC = { type: "doc", content: [{ type: "paragraph" }] };

async function admin(schoolCode: string) {
  const ctx = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.pages) throw new Error("ระบบหน้าเนื้อหายังไม่ได้เปิดใช้");
  return ctx;
}

function readSlug(raw: string, title: string) {
  const slug = slugify(raw || title);
  return SLUG_RE.test(slug) ? slug : null;
}

async function slugTaken(schoolId: string, slug: string, exceptId?: string) {
  const row = await tenantDb(schoolId).page.findFirst({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
  return Boolean(row);
}

/** New page: title + address only, then straight to the editor. */
export async function createPage(_prev: PageFormState, form: FormData): Promise<PageFormState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school, session } = await admin(schoolCode);
  const title = String(form.get("title") ?? "").trim();
  if (!title) return { error: "กรุณาใส่ชื่อหน้า" };
  if (title.length > 200) return { error: "ชื่อหน้ายาวเกิน 200 ตัวอักษร" };
  const slug = readSlug(String(form.get("slug") ?? "").trim(), title);
  if (!slug) return { error: "ที่อยู่หน้าใช้ได้เฉพาะตัวอักษรไทย/อังกฤษ ตัวเลข และขีด (-)" };
  if (await slugTaken(school.id, slug)) return { error: `ที่อยู่ “${slug}” มีหน้าอื่นใช้แล้ว` };

  // optional ready-made template (sanitized like anything the editor sends)
  const template = String(form.get("template") ?? "blank");
  const start = isPageTemplate(template) && template !== "blank" ? sanitizeDoc(templateDoc(template, schoolCode), schoolCode) : null;
  const content = start && start.content.length ? start : EMPTY_DOC;
  const page = await tenantDb(school.id).page.create({
    data: { schoolId: school.id, slug, title, content: content as unknown as Prisma.InputJsonValue, body: start ? docToText(start) : undefined, updatedById: session.user.id },
    select: { id: true },
  });
  redirect(`/${schoolCode}/manage/pages/${page.id}?created=1`);
}

/** Save the working copy; intent=publish also publishes it (snapshot + revision). Stays on the page. */
export async function savePage(_prev: PageFormState, form: FormData): Promise<PageFormState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school, session } = await admin(schoolCode);
  const pageId = String(form.get("pageId") ?? "");
  const intent = String(form.get("intent") ?? "draft");
  const tdb = tenantDb(school.id);
  const existing = /^[0-9a-f-]{36}$/i.test(pageId) ? await tdb.page.findUnique({ where: { id: pageId } }) : null;
  if (!existing) return { error: "ไม่พบหน้านี้ (อาจถูกลบไปแล้ว)" };

  const title = String(form.get("title") ?? "").trim();
  if (!title) return { error: "กรุณาใส่ชื่อหน้า" };
  if (title.length > 200) return { error: "ชื่อหน้ายาวเกิน 200 ตัวอักษร" };
  const slug = readSlug(String(form.get("slug") ?? "").trim(), title);
  if (!slug) return { error: "ที่อยู่หน้าใช้ได้เฉพาะตัวอักษรไทย/อังกฤษ ตัวเลข และขีด (-)" };
  if (slug !== existing.slug && (await slugTaken(school.id, slug, existing.id))) return { error: `ที่อยู่ “${slug}” มีหน้าอื่นใช้แล้ว` };
  const summary = String(form.get("summary") ?? "").trim().slice(0, 300) || null;
  const layout = String(form.get("layout") ?? "standard");
  const header = String(form.get("header") ?? "plain");
  if (!isPageLayout(layout) || !isPageHeader(header)) return { error: "รูปแบบหน้าไม่ถูกต้อง" };
  const showUpdated = form.get("showUpdated") === "on";

  let doc: Doc;
  try {
    doc = sanitizeDoc(String(form.get("content") ?? ""), schoolCode, { html: "keep" }); // admin only (raw HTML runs sandboxed)
  } catch (e) {
    return { error: e instanceof SyntaxError ? "รูปแบบเนื้อหาไม่ถูกต้อง" : (e as Error).message };
  }

  const coverKey = String(form.get("coverKey") ?? "").trim() || null;
  if (coverKey && coverKey !== existing.coverKey) {
    // a new cover must come from this school's upload pipeline
    if (!MEDIA_KEY.test(coverKey) || !coverKey.startsWith("posts/covers/")) return { error: "ภาพปกไม่ถูกต้อง" };
    if (!(await objectExists(schoolKeyPrefix(school.id) + coverKey))) return { error: "ไม่พบไฟล์ภาพปก กรุณาอัปโหลดใหม่" };
  }
  if (header === "banner" && !coverKey) return { error: "หัวหน้าแบบแบนเนอร์ต้องมีภาพปก — ใส่ภาพปก หรือเลือกแบบเรียบ" };

  const working = { title, summary, coverKey, content: doc as unknown as Prisma.InputJsonValue, body: docToText(doc), layout, header, showUpdated };
  const publish = intent === "publish";
  const snapshot = snapshotOf({ ...working, content: doc as unknown as Prisma.JsonValue });

  await tenantTx(school.id, async (tx) => {
    const now = new Date();
    await tx.page.update({
      where: { id: existing.id },
      data: {
        ...working,
        slug,
        updatedById: session.user.id,
        ...(publish
          ? { published: snapshot as unknown as Prisma.InputJsonValue, publishedAt: now, dirty: false }
          : { dirty: existing.publishedAt ? JSON.stringify(snapshot) !== JSON.stringify(existing.published) : true }),
      },
    });
    if (publish) {
      await tx.pageRevision.create({ data: { schoolId: school.id, pageId: existing.id, snapshot: snapshot as unknown as Prisma.InputJsonValue, createdById: session.user.id } });
      const old = await tx.pageRevision.findMany({ where: { pageId: existing.id }, orderBy: { createdAt: "desc" }, skip: KEEP_REVISIONS, select: { id: true } });
      if (old.length) await tx.pageRevision.deleteMany({ where: { id: { in: old.map((r) => r.id) } } });
      await tx.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "page.publish", detail: { id: existing.id, slug, title } } });
    }
  });

  // media dropped from the working copy: deleted only if nothing else (published copy, revisions, news) uses it
  const before = [...inlineMediaKeys(sanitizeDoc(existing.content, schoolCode), schoolCode), ...(existing.coverKey ? [existing.coverKey] : [])];
  const after = new Set([...inlineMediaKeys(doc, schoolCode), ...(coverKey ? [coverKey] : [])]);
  await deleteUnreferencedInline(school.id, before.filter((k) => !after.has(k)));

  if (publish || slug !== existing.slug) await refreshSite(schoolCode);
  else revalidatePath(`/${schoolCode}/manage/pages`, "layout"); // status badge
  return { ok: publish ? "เผยแพร่แล้ว — ผู้เข้าชมเห็นฉบับนี้" : "บันทึกร่างแล้ว — ผู้เข้าชมยังไม่เห็นการแก้ไขนี้", at: Date.now() };
}

export async function unpublishPage(form: FormData) {
  const schoolCode = String(form.get("schoolCode"));
  const { school, session } = await admin(schoolCode);
  const pageId = String(form.get("pageId") ?? "");
  const tdb = tenantDb(school.id);
  const page = await tdb.page.findUnique({ where: { id: pageId }, select: { id: true, slug: true, title: true } });
  if (page) {
    await tdb.page.update({ where: { id: page.id }, data: { published: Prisma.DbNull, publishedAt: null, dirty: true } });
    await tdb.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "page.unpublish", detail: { id: page.id, slug: page.slug, title: page.title } } });
    await refreshSite(schoolCode);
  }
  redirect(`/${schoolCode}/manage/pages/${pageId}?unpublished=1`);
}

export async function deletePage(form: FormData) {
  const schoolCode = String(form.get("schoolCode"));
  const { school, session } = await admin(schoolCode);
  const pageId = String(form.get("pageId") ?? "");
  const tdb = tenantDb(school.id);
  const page = await tdb.page.findUnique({ where: { id: pageId } });
  if (!page) redirect(`/${schoolCode}/manage/pages`);
  const revisions = await tdb.pageRevision.findMany({ where: { pageId: page.id }, select: { snapshot: true } });
  const keys = new Set<string>();
  for (const s of [snapshotOf(page), ...(page.published ? [page.published as PageSnapshot] : []), ...revisions.map((r) => r.snapshot as PageSnapshot)]) {
    if (s.coverKey) keys.add(s.coverKey);
    for (const k of inlineMediaKeys(sanitizeDoc(s.content as Prisma.JsonValue, schoolCode), schoolCode)) keys.add(k);
  }
  await tdb.page.delete({ where: { id: page.id } }); // revisions cascade
  await tdb.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "page.delete", detail: { id: page.id, slug: page.slug, title: page.title } } });
  await deleteUnreferencedInline(school.id, [...keys]);
  await refreshSite(schoolCode);
  redirect(`/${schoolCode}/manage/pages?deleted=1`);
}
