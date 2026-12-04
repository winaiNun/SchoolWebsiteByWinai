"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { refreshSite } from "@/core/tenant/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { MEDIA_KEY, objectExists, schoolKeyPrefix } from "@/core/storage";
import { docToText, htmlBlocks, inlineMediaKeys, sanitizeDoc, type Doc, type HtmlPolicy } from "@/core/content/doc";
import { isPageTemplate, templateDoc } from "@/core/pages/templates";
import { deleteUnreferencedInline } from "@/core/content/media-refs";
import { snapshotOf, type PageSnapshot } from "@/core/pages";
import { PAGES_MODULE, publishSnapshot } from "@/core/pages/publish";
import { isPageHeader, isPageLayout, SLUG_RE, slugify } from "@/core/pages/shared";
import { decideApproval, requestApproval } from "@/core/approvals";
import { Prisma } from "@/generated/prisma/client";

export type PageFormState = { error?: string; ok?: string; at?: number };

const EMPTY_DOC = { type: "doc", content: [{ type: "paragraph" }] };
const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Who may do what (P5):
 *  - school admin: everything (publish, unpublish, approve, restore, delete)
 *  - teacher: create pages and edit pages they own; "submit" asks an admin to publish
 *    (approvals core). Never publishes, unpublishes or adds raw HTML.
 */
async function editor(schoolCode: string) {
  const ctx = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.pages) throw new Error("ระบบหน้าเนื้อหายังไม่ได้เปิดใช้");
  return { ...ctx, isAdmin: ctx.membership.role === "SCHOOL_ADMIN" };
}

type Ctx = Awaited<ReturnType<typeof editor>>;
const canEdit = (ctx: Ctx, page: { ownerId: string | null }) => ctx.isAdmin || (page.ownerId !== null && page.ownerId === ctx.session.user.id);

async function loadPage(ctx: Ctx, pageId: string) {
  if (!UUID.test(pageId)) return null;
  const page = await tenantDb(ctx.school.id).page.findUnique({ where: { id: pageId } });
  return page && canEdit(ctx, page) ? page : null;
}

function readSlug(raw: string, title: string) {
  const slug = slugify(raw || title);
  return SLUG_RE.test(slug) ? slug : null;
}

async function slugTaken(schoolId: string, slug: string, exceptId?: string) {
  const row = await tenantDb(schoolId).page.findFirst({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
  return Boolean(row);
}

const mediaOf = (s: Pick<PageSnapshot, "content" | "coverKey">, code: string) => [
  ...inlineMediaKeys(sanitizeDoc(s.content as Prisma.JsonValue, code, { html: "keep" }), code),
  ...(s.coverKey ? [s.coverKey] : []),
];

/** New page: title + address only, then straight to the editor. */
export async function createPage(_prev: PageFormState, form: FormData): Promise<PageFormState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school, session } = await editor(schoolCode);
  const title = String(form.get("title") ?? "").trim();
  if (!title) return { error: "กรุณาใส่ชื่อหน้า" };
  if (title.length > 200) return { error: "ชื่อหน้ายาวเกิน 200 ตัวอักษร" };
  const slug = readSlug(String(form.get("slug") ?? "").trim(), title);
  if (!slug) return { error: "ที่อยู่หน้าใช้ได้เฉพาะตัวอักษรไทย/อังกฤษ ตัวเลข และขีด (-)" };
  if (await slugTaken(school.id, slug)) return { error: `ที่อยู่ “${slug}” มีหน้าอื่นใช้แล้ว` };

  // optional ready-made template (sanitized like anything the editor sends; templates hold no raw HTML)
  const template = String(form.get("template") ?? "blank");
  const start = isPageTemplate(template) && template !== "blank" ? sanitizeDoc(templateDoc(template, schoolCode), schoolCode) : null;
  const content = start && start.content.length ? start : EMPTY_DOC;
  const page = await tenantDb(school.id).page.create({
    data: {
      schoolId: school.id,
      slug,
      title,
      content: content as unknown as Prisma.InputJsonValue,
      body: start ? docToText(start) : undefined,
      updatedById: session.user.id,
      ownerId: session.user.id,
    },
    select: { id: true },
  });
  redirect(`/${schoolCode}/manage/pages/${page.id}?created=1`);
}

/**
 * Save the working copy. intent: draft (everyone) · publish (admin: snapshot + revision) ·
 * submit (teacher: the saved copy goes to the approvals inbox; published as-is when approved).
 * Stays on the page.
 */
export async function savePage(_prev: PageFormState, form: FormData): Promise<PageFormState> {
  const schoolCode = String(form.get("schoolCode"));
  const ctx = await editor(schoolCode);
  const { school, session, isAdmin } = ctx;
  const intent = String(form.get("intent") ?? "draft");
  if (intent === "publish" && !isAdmin) return { error: "เฉพาะแอดมินโรงเรียนเผยแพร่ได้ — กด “ส่งขออนุมัติ” แทน" };
  const existing = await loadPage(ctx, String(form.get("pageId") ?? ""));
  if (!existing) return { error: "ไม่พบหน้านี้ หรือคุณไม่มีสิทธิ์แก้ไข" };

  const title = String(form.get("title") ?? "").trim();
  if (!title) return { error: "กรุณาใส่ชื่อหน้า" };
  if (title.length > 200) return { error: "ชื่อหน้ายาวเกิน 200 ตัวอักษร" };
  let slug = readSlug(String(form.get("slug") ?? "").trim(), title);
  if (!slug) return { error: "ที่อยู่หน้าใช้ได้เฉพาะตัวอักษรไทย/อังกฤษ ตัวเลข และขีด (-)" };
  if (!isAdmin && existing.publishedAt) slug = existing.slug; // the live address is the admin's call
  if (slug !== existing.slug && (await slugTaken(school.id, slug, existing.id))) return { error: `ที่อยู่ “${slug}” มีหน้าอื่นใช้แล้ว` };
  const summary = String(form.get("summary") ?? "").trim().slice(0, 300) || null;
  const layout = String(form.get("layout") ?? "standard");
  const header = String(form.get("header") ?? "plain");
  if (!isPageLayout(layout) || !isPageHeader(header)) return { error: "รูปแบบหน้าไม่ถูกต้อง" };
  const showUpdated = form.get("showUpdated") === "on";
  const toc = form.get("toc") === "on";

  // raw HTML runs sandboxed but only admins may add or change it; a teacher keeps the blocks already there
  const html: HtmlPolicy = isAdmin ? "keep" : new Set(htmlBlocks(sanitizeDoc(existing.content, schoolCode, { html: "keep" })));
  let doc: Doc;
  try {
    doc = sanitizeDoc(String(form.get("content") ?? ""), schoolCode, { html });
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

  const working = { title, summary, coverKey, content: doc as unknown as Prisma.InputJsonValue, body: docToText(doc), layout, header, showUpdated, toc };
  const snapshot = snapshotOf({ ...working, content: doc as unknown as Prisma.JsonValue });

  await tenantTx(school.id, async (tx) => {
    await tx.page.update({
      where: { id: existing.id },
      data: {
        ...working,
        slug,
        updatedById: session.user.id,
        dirty: existing.publishedAt ? JSON.stringify(snapshot) !== JSON.stringify(existing.published) : true,
      },
    });
    if (intent === "publish") {
      await publishSnapshot(tx, { schoolId: school.id, pageId: existing.id, snapshot, userId: session.user.id, working: snapshot });
      await tx.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "page.publish", detail: { id: existing.id, slug, title } } });
    } else if (intent === "submit") {
      await tx.page.update({ where: { id: existing.id }, data: { submitted: snapshot as unknown as Prisma.InputJsonValue, submittedAt: new Date(), submittedById: session.user.id } });
      await requestApproval(tx, { schoolId: school.id, module: PAGES_MODULE, refId: existing.id, title: `หน้าเนื้อหา: ${title}`, href: `/${schoolCode}/manage/pages/${existing.id}`, requestedById: session.user.id });
      await tx.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "page.submit", detail: { id: existing.id, slug, title } } });
    }
  });

  // media dropped from the working copy: deleted only if nothing else (published / submitted copy, revisions, news) uses it
  const after = new Set(mediaOf(snapshot, schoolCode));
  await deleteUnreferencedInline(school.id, mediaOf(snapshotOf(existing), schoolCode).filter((k) => !after.has(k)));

  if (intent === "publish" || (existing.publishedAt && slug !== existing.slug)) await refreshSite(schoolCode);
  else revalidatePath(`/${schoolCode}/manage`, "layout"); // status badges, approvals inbox
  const ok = {
    publish: "เผยแพร่แล้ว — ผู้เข้าชมเห็นฉบับนี้",
    submit: "ส่งขออนุมัติแล้ว — แอดมินจะเห็นในกล่อง “รออนุมัติ” · แก้ต่อได้ แต่ต้องส่งใหม่ถ้าต้องการให้ฉบับใหม่ถูกเผยแพร่",
  }[intent];
  return { ok: ok ?? "บันทึกร่างแล้ว — ผู้เข้าชมยังไม่เห็นการแก้ไขนี้", at: Date.now() };
}

/** Teacher takes back a submission (or admin clears it) — the working copy stays. */
export async function withdrawSubmission(form: FormData) {
  const schoolCode = String(form.get("schoolCode"));
  const ctx = await editor(schoolCode);
  const page = await loadPage(ctx, String(form.get("pageId") ?? ""));
  if (page?.submittedAt) {
    await tenantTx(ctx.school.id, async (tx) => {
      await tx.page.update({ where: { id: page.id }, data: { submitted: Prisma.DbNull, submittedAt: null, submittedById: null } });
      await tx.approval.updateMany({ where: { schoolId: ctx.school.id, module: PAGES_MODULE, refId: page.id, status: "PENDING" }, data: { status: "CANCELLED" } });
    });
    revalidatePath(`/${schoolCode}/manage`, "layout");
  }
  redirect(`/${schoolCode}/manage/pages/${page?.id ?? ""}`);
}

/** Admin decides a teacher's submission from the page itself (same core as the approvals inbox). */
export async function decideSubmission(form: FormData) {
  const schoolCode = String(form.get("schoolCode"));
  const ctx = await editor(schoolCode);
  if (!ctx.isAdmin) throw new Error("เฉพาะแอดมินโรงเรียน");
  const pageId = String(form.get("pageId") ?? "");
  const approve = form.get("decision") === "approve";
  const pending = UUID.test(pageId)
    ? await tenantDb(ctx.school.id).approval.findFirst({ where: { module: PAGES_MODULE, refId: pageId, status: "PENDING" }, orderBy: { createdAt: "desc" }, select: { id: true } })
    : null;
  if (pending) {
    await decideApproval(ctx.school.id, pending.id, ctx.session.user.id, ctx.membership.role, approve, String(form.get("comment") ?? ""));
    if (approve) await refreshSite(schoolCode);
    else revalidatePath(`/${schoolCode}/manage`, "layout");
  }
  redirect(`/${schoolCode}/manage/pages/${pageId}?${approve ? "approved" : "rejected"}=1`);
}

/** Copy an old published version back into the working copy (publish again to make it live). */
export async function restoreRevision(form: FormData) {
  const schoolCode = String(form.get("schoolCode"));
  const ctx = await editor(schoolCode);
  const page = await loadPage(ctx, String(form.get("pageId") ?? ""));
  const revisionId = String(form.get("revisionId") ?? "");
  if (!page || !UUID.test(revisionId)) redirect(`/${schoolCode}/manage/pages`);
  const tdb = tenantDb(ctx.school.id);
  const rev = await tdb.pageRevision.findFirst({ where: { id: revisionId, pageId: page.id } });
  if (!rev) redirect(`/${schoolCode}/manage/pages/${page.id}`);
  const s = rev.snapshot as PageSnapshot;
  // a teacher restoring cannot bring raw HTML back unless it is in the current working copy
  const html: HtmlPolicy = ctx.isAdmin ? "keep" : new Set(htmlBlocks(sanitizeDoc(page.content, schoolCode, { html: "keep" })));
  const doc = sanitizeDoc(s.content as Prisma.JsonValue, schoolCode, { html });
  const working = {
    title: s.title,
    summary: s.summary,
    coverKey: s.coverKey,
    content: doc as unknown as Prisma.InputJsonValue,
    body: docToText(doc),
    layout: isPageLayout(s.layout) ? s.layout : "standard",
    header: isPageHeader(s.header) ? s.header : "plain",
    showUpdated: s.showUpdated,
    toc: Boolean(s.toc),
  };
  const snapshot = snapshotOf({ ...working, content: doc as unknown as Prisma.JsonValue });
  await tdb.page.update({
    where: { id: page.id },
    data: { ...working, updatedById: ctx.session.user.id, dirty: page.publishedAt ? JSON.stringify(snapshot) !== JSON.stringify(page.published) : true },
  });
  await tdb.auditLog.create({ data: { schoolId: ctx.school.id, userId: ctx.session.user.id, action: "page.restore", detail: { id: page.id, revisionId: rev.id } } });
  const after = new Set(mediaOf(snapshot, schoolCode));
  await deleteUnreferencedInline(ctx.school.id, mediaOf(snapshotOf(page), schoolCode).filter((k) => !after.has(k)));
  revalidatePath(`/${schoolCode}/manage`, "layout");
  redirect(`/${schoolCode}/manage/pages/${page.id}?restored=1`);
}

export async function unpublishPage(form: FormData) {
  const schoolCode = String(form.get("schoolCode"));
  const ctx = await editor(schoolCode);
  if (!ctx.isAdmin) throw new Error("เฉพาะแอดมินโรงเรียน");
  const pageId = String(form.get("pageId") ?? "");
  const tdb = tenantDb(ctx.school.id);
  const page = UUID.test(pageId) ? await tdb.page.findUnique({ where: { id: pageId }, select: { id: true, slug: true, title: true } }) : null;
  if (page) {
    await tdb.page.update({ where: { id: page.id }, data: { published: Prisma.DbNull, publishedAt: null, dirty: true } });
    await tdb.auditLog.create({ data: { schoolId: ctx.school.id, userId: ctx.session.user.id, action: "page.unpublish", detail: { id: page.id, slug: page.slug, title: page.title } } });
    await refreshSite(schoolCode);
  }
  redirect(`/${schoolCode}/manage/pages/${pageId}?unpublished=1`);
}

/** Admins delete any page; a teacher only their own page that was never published. */
export async function deletePage(form: FormData) {
  const schoolCode = String(form.get("schoolCode"));
  const ctx = await editor(schoolCode);
  const page = await loadPage(ctx, String(form.get("pageId") ?? ""));
  if (!page || (!ctx.isAdmin && page.publishedAt)) redirect(`/${schoolCode}/manage/pages`);
  const tdb = tenantDb(ctx.school.id);
  const revisions = await tdb.pageRevision.findMany({ where: { pageId: page.id }, select: { snapshot: true } });
  const keys = new Set<string>();
  for (const s of [snapshotOf(page), ...(page.published ? [page.published as PageSnapshot] : []), ...(page.submitted ? [page.submitted as PageSnapshot] : []), ...revisions.map((r) => r.snapshot as PageSnapshot)]) {
    for (const k of mediaOf(s, schoolCode)) keys.add(k);
  }
  await tenantTx(ctx.school.id, async (tx) => {
    await tx.page.delete({ where: { id: page.id } }); // revisions cascade
    await tx.approval.updateMany({ where: { schoolId: ctx.school.id, module: PAGES_MODULE, refId: page.id, status: "PENDING" }, data: { status: "CANCELLED" } });
    await tx.auditLog.create({ data: { schoolId: ctx.school.id, userId: ctx.session.user.id, action: "page.delete", detail: { id: page.id, slug: page.slug, title: page.title } } });
  });
  await deleteUnreferencedInline(ctx.school.id, [...keys]);
  if (page.publishedAt) await refreshSite(schoolCode);
  else revalidatePath(`/${schoolCode}/manage`, "layout");
  redirect(`/${schoolCode}/manage/pages?deleted=1`);
}
