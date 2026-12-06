import { Suspense } from "react";
import { ViewSiteLink } from "@/components/view-site-link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { mediaUrl } from "@/core/site/urls";
import { STATUS_LABEL } from "@/core/site/post-status";
import { PostForm } from "../post-form";
import { ReviewBox } from "../review-box";
import { deletePost } from "../actions";
import { ConfirmButton } from "@/components/confirm-button";
import { sanitizeDoc, textToDoc } from "@/core/content/doc";
import { toBangkokLocal } from "@/core/thai-date";
import { PageHeader } from "@/components/backoffice/page-header";
import { getParentDistrict } from "@/core/district";

type Params = PageProps<"/[schoolCode]/manage/news/[postId]">["params"];

export default function EditPostPage({ params }: PageProps<"/[schoolCode]/manage/news/[postId]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <EditPost params={params} />
    </Suspense>
  );
}

async function EditPost({ params }: { params: Params }) {
  const { schoolCode, postId } = await params;
  const { school, membership, session } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  if (!/^[0-9a-f-]{36}$/i.test(postId)) notFound();
  const [post, parentDistrict] = await Promise.all([
    tenantDb(school.id).post.findUnique({ where: { id: postId }, include: { author: { select: { name: true } } } }),
    getParentDistrict(school.parentSiteId),
  ]);
  if (!post) notFound();

  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const isAuthor = post.authorId === session.user.id;
  if (!isAdmin && !isAuthor) notFound();
  const canEdit = isAdmin || post.status !== "PUBLISHED";
  const canDelete = isAdmin || (isAuthor && post.status !== "PUBLISHED");

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <PageHeader
        back={{ href: `/${schoolCode}/manage/news`, label: "ข่าวทั้งหมด" }}
        title="แก้ไขข่าว"
        badge={<span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_LABEL[post.status].cls}`}>{STATUS_LABEL[post.status].text}</span>}
        description={`โดย ${post.author.name}`}
        actions={post.status === "PUBLISHED" && <ViewSiteLink href={`/${schoolCode}/news/${post.id}`}>ดูบนเว็บไซต์</ViewSiteLink>}
      />

      {post.status === "REJECTED" && post.reviewNote && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
          <b>ส่งกลับแก้ไข:</b> {post.reviewNote}
        </p>
      )}

      {isAdmin && post.status === "PENDING" && <ReviewBox schoolCode={schoolCode} postId={post.id} />}

      {canEdit ? (
        <PostForm
          schoolCode={schoolCode}
          isAdmin={isAdmin}
          parentDistrictName={parentDistrict?.name ?? null}
          post={{
            id: post.id,
            title: post.title,
            content: post.content ? sanitizeDoc(post.content, schoolCode, { html: "keep" }) : textToDoc(post.body),
            status: post.status,
            cover: post.coverKey ? { key: post.coverKey, url: mediaUrl(schoolCode, post.coverKey) } : null,
            publishedAt: post.publishedAt ? toBangkokLocal(post.publishedAt) : null,
            externalUrl: post.externalUrl,
            districtShareStatus: post.districtShareStatus,
          }}
        />
      ) : (
        <p className="rounded-md bg-zinc-100 p-3 text-sm dark:bg-zinc-800">ข่าวที่เผยแพร่แล้ว แก้ไขได้โดยแอดมินโรงเรียน</p>
      )}

      {canDelete && (
        <form action={deletePost} className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <input type="hidden" name="schoolCode" value={schoolCode} />
          <input type="hidden" name="postId" value={post.id} />
          <ConfirmButton message="ลบข่าวนี้?" detail="ข่าว รูป และไฟล์แนบจะถูกลบถาวร กู้คืนไม่ได้" confirmText="ลบข่าว" className="text-sm text-red-700 dark:text-red-400 underline">ลบข่าวนี้</ConfirmButton>
        </form>
      )}
    </div>
  );
}
