import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { tenantDb } from "@/core/tenant/db";
import { excerpt, paragraphs, thaiDate } from "@/core/site/posts";
import { mediaUrl } from "@/core/site/urls";
import { ImageLightbox } from "@/components/image-lightbox";
import { PostStats } from "@/components/post-stats";

type Params = PageProps<"/[schoolCode]/news/[postId]">["params"];
const UUID = /^[0-9a-f-]{36}$/i;

async function getPost(schoolCode: string, postId: string) {
  const site = await getSite(schoolCode);
  if (!site || !site.modules.news || !UUID.test(postId)) return null;
  const post = await tenantDb(site.school.id).post.findFirst({ where: { id: postId, status: "PUBLISHED" } });
  return post ? { site, post } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { schoolCode, postId } = await params;
  const found = await getPost(schoolCode, postId);
  if (!found) return {};
  const { post } = found;
  return {
    title: post.title,
    description: excerpt(post.body, 160),
    openGraph: { title: post.title, images: post.coverKey ? [mediaUrl(schoolCode, post.coverKey)] : undefined },
  };
}

export default function PostPage({ params }: PageProps<"/[schoolCode]/news/[postId]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <PostContent params={params} />
    </Suspense>
  );
}

async function PostContent({ params }: { params: Params }) {
  const { schoolCode, postId } = await params;
  const found = await getPost(schoolCode, postId);
  if (!found) notFound();
  const { post } = found;

  return (
    <article className="mx-auto max-w-3xl">
      <Link href={`/${schoolCode}/news`} className="text-sm underline">
        ← ข่าวทั้งหมด
      </Link>
      <h1 className="mt-3 text-2xl font-bold leading-snug sm:text-3xl">{post.title}</h1>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm opacity-60">{thaiDate(post.publishedAt)}</p>
        <PostStats statsUrl={`/${schoolCode}/news/${post.id}/stats`} postId={post.id} initial={{ views: post.viewCount, likes: post.likeCount }} />
      </div>
      {post.coverKey && (
        <ImageLightbox images={[{ src: mediaUrl(schoolCode, post.coverKey), alt: post.title }]} className="mt-4" thumbClassName="card" />
      )}
      <div className="mt-5 flex flex-col gap-4 leading-relaxed">
        {paragraphs(post.body).map((p, i) => (
          <p key={i} className="whitespace-pre-line">{p}</p>
        ))}
      </div>
    </article>
  );
}
