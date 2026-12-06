"use server";

import { redirect } from "next/navigation";
import { refreshSite } from "@/core/tenant/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { MEDIA_KEY, objectExists, schoolKeyPrefix } from "@/core/storage";
import { deleteSchoolFile } from "@/core/files";
import { docToText, htmlBlocks, inlineMediaKeys, isDocEmpty, sanitizeDoc, type Doc, type HtmlPolicy } from "@/core/content/doc";
import { deleteUnreferencedInline } from "@/core/content/media-refs";
import { parseBangkokLocal } from "@/core/thai-date";
import { getParentDistrict } from "@/core/district";
import type { DistrictShareStatus, Prisma } from "@/generated/prisma/client";

export type PostFormState = { error?: string };

const EDITOR_ROLES = ["SCHOOL_ADMIN", "TEACHER"] as const;

/**
 * Create or update a post. intent:
 *  draft   -> DRAFT
 *  submit  -> PENDING (teacher asks for approval)
 *  publish -> PUBLISHED (school admin only)
 */
export async function savePost(_prev: PostFormState, form: FormData): Promise<PostFormState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school, membership, session } = await requireSchoolMember(schoolCode, [...EDITOR_ROLES]);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const tdb = tenantDb(school.id);

  const postId = String(form.get("postId") ?? "") || null;
  const intent = String(form.get("intent") ?? "draft");
  const title = String(form.get("title") ?? "").trim();
  let doc: Doc;
  try {
    // raw HTML: admins may write it; teachers keep only the blocks already in their post (placed by an admin)
    let html: HtmlPolicy = "keep";
    if (!isAdmin) {
      const prev = postId && /^[0-9a-f-]{36}$/i.test(postId) ? await tdb.post.findUnique({ where: { id: postId }, select: { content: true } }) : null;
      html = new Set(prev?.content ? htmlBlocks(sanitizeDoc(prev.content, schoolCode, { html: "keep" })) : []);
    }
    doc = sanitizeDoc(String(form.get("content") ?? ""), schoolCode, { html });
  } catch (e) {
    return { error: e instanceof SyntaxError ? "รูปแบบเนื้อหาไม่ถูกต้อง" : (e as Error).message };
  }
  const body = docToText(doc);
  const externalRaw = String(form.get("externalUrl") ?? "").trim();
  const externalUrl = externalRaw || null;
  if (externalUrl && !/^https?:\/\/[^\s"'<>]+$/i.test(externalUrl)) return { error: "ลิงก์ภายนอกต้องขึ้นต้นด้วย https:// หรือ http://" };
  const publishedInput = String(form.get("publishedAt") ?? "");
  const publishedAtInput = parseBangkokLocal(publishedInput);
  if (publishedInput && !publishedAtInput) return { error: "วันที่ประกาศไม่ถูกต้อง" };
  if (publishedAtInput && (publishedAtInput.getUTCFullYear() < 2000 || publishedAtInput.getUTCFullYear() > 2100)) return { error: "วันที่ประกาศต้องอยู่ระหว่าง พ.ศ. 2543–2643" };
  const coverKeyInput = String(form.get("coverKey") ?? "").trim();

  if (!title) return { error: "กรุณาใส่หัวข้อข่าว" };
  if (title.length > 200) return { error: "หัวข้อยาวเกิน 200 ตัวอักษร" };
  if (isDocEmpty(doc) && !externalUrl) return { error: "กรุณาใส่เนื้อหาข่าว หรือใส่ลิงก์ภายนอก" };
  if (intent === "publish" && !isAdmin) return { error: "เฉพาะแอดมินโรงเรียนที่เผยแพร่ได้" };

  const existing = postId ? await tdb.post.findUnique({ where: { id: postId } }) : null;
  if (postId && !existing) return { error: "ไม่พบข่าวนี้" };
  if (existing && !isAdmin) {
    if (existing.authorId !== session.user.id) return { error: "แก้ไขได้เฉพาะข่าวของตัวเอง" };
    if (existing.status === "PUBLISHED") return { error: "ข่าวที่เผยแพร่แล้ว ให้แอดมินโรงเรียนเป็นผู้แก้ไข" };
  }

  const oldCover = existing?.coverKey ?? null;
  let coverKey: string | null = coverKeyInput || null;
  if (coverKey && coverKey !== oldCover) {
    // A new cover must come from this school's upload pipeline
    if (!MEDIA_KEY.test(coverKey) || !coverKey.startsWith("posts/covers/")) return { error: "รูปหน้าปกไม่ถูกต้อง" };
    if (!(await objectExists(schoolKeyPrefix(school.id) + coverKey))) return { error: "ไม่พบไฟล์รูปหน้าปก กรุณาอัปโหลดใหม่" };
  }
  if (coverKey === "") coverKey = null;

  const status = intent === "publish" ? "PUBLISHED" : intent === "submit" ? "PENDING" : "DRAFT";
  const wantDistrictShare = Boolean(school.parentSiteId) && form.get("shareToDistrict") === "on";
  const prevShare = existing?.districtShareStatus ?? "NONE";
  const districtShareStatus: DistrictShareStatus = wantDistrictShare
    ? prevShare === "APPROVED"
      ? "APPROVED"
      : "PENDING"
    : "NONE";

  const data = {
    title,
    body,
    content: doc as unknown as Prisma.InputJsonValue,
    externalUrl,
    coverKey,
    status,
    reviewNote: status === "DRAFT" ? existing?.reviewNote ?? null : null,
    // Chosen date wins (back-dated or scheduled); otherwise the moment it is first published
    publishedAt: publishedAtInput ?? (status === "PUBLISHED" ? existing?.publishedAt ?? new Date() : existing?.publishedAt ?? null),
    districtShareStatus,
    districtSharedAt: wantDistrictShare ? existing?.districtSharedAt ?? new Date() : null,
    districtReviewedAt: wantDistrictShare ? existing?.districtReviewedAt ?? null : null,
    districtReviewedById: wantDistrictShare ? existing?.districtReviewedById ?? null : null,
  } as const;

  if (existing) {
    await tdb.post.update({ where: { id: existing.id }, data });
  } else {
    await tdb.post.create({ data: { ...data, schoolId: school.id, authorId: session.user.id } });
  }
  if (oldCover && oldCover !== coverKey) await deleteSchoolFile(school.id, oldCover);
  // Inline images removed in this edit (and not used by another post) are deleted from storage
  if (existing?.content) {
    const before = inlineMediaKeys(sanitizeDoc(existing.content, schoolCode), schoolCode);
    const after = new Set(inlineMediaKeys(doc, schoolCode));
    await deleteUnreferencedInline(school.id, before.filter((k) => !after.has(k)));
  }

  await refreshSite(schoolCode);
  if (school.parentSiteId && (wantDistrictShare || prevShare !== "NONE")) {
    const parent = await getParentDistrict(school.parentSiteId);
    if (parent) {
      await refreshSite(parent.code);
      if (parent.slug) await refreshSite(parent.slug);
    }
  }
  redirect(`/${schoolCode}/manage/news?saved=${status}`);
}

/** School admin approves (publishes) or rejects a pending post. */
export async function reviewPost(_prev: PostFormState, form: FormData): Promise<PostFormState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const tdb = tenantDb(school.id);
  const postId = String(form.get("postId"));
  const decision = String(form.get("decision"));
  const note = String(form.get("note") ?? "").trim();

  const post = await tdb.post.findUnique({ where: { id: postId } });
  if (!post || post.status !== "PENDING") return { error: "ข่าวนี้ไม่ได้อยู่ในสถานะรออนุมัติ" };
  if (decision === "reject" && !note) return { error: "กรุณาระบุเหตุผลที่ส่งกลับ เพื่อให้ผู้เขียนแก้ไขได้" };

  await tdb.post.update({
    where: { id: postId },
    data:
      decision === "approve"
        ? { status: "PUBLISHED", publishedAt: post.publishedAt ?? new Date(), reviewNote: null }
        : { status: "REJECTED", reviewNote: note },
  });

  await refreshSite(schoolCode);
  redirect(`/${schoolCode}/manage/news?saved=${decision === "approve" ? "PUBLISHED" : "REJECTED"}`);
}

export async function deletePost(form: FormData) {
  const schoolCode = String(form.get("schoolCode"));
  const { school, membership, session } = await requireSchoolMember(schoolCode, [...EDITOR_ROLES]);
  const tdb = tenantDb(school.id);
  const post = await tdb.post.findUnique({ where: { id: String(form.get("postId")) } });
  if (!post) redirect(`/${schoolCode}/manage/news`);
  const allowed = membership.role === "SCHOOL_ADMIN" || (post.authorId === session.user.id && post.status !== "PUBLISHED");
  if (!allowed) redirect(`/${schoolCode}/manage/news?error=forbidden`);

  await tdb.post.delete({ where: { id: post.id } });
  if (post.coverKey) await deleteSchoolFile(school.id, post.coverKey);
  if (post.content) await deleteUnreferencedInline(school.id, inlineMediaKeys(sanitizeDoc(post.content, schoolCode), schoolCode));
  await refreshSite(schoolCode);
  redirect(`/${schoolCode}/manage/news?saved=deleted`);
}
