import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { platformDb } from "@/core/tenant/db";
import { thaiDate } from "@/core/site/posts";
import { AppIcon } from "@/components/icons/registry";

const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({ params }: PageProps<"/central-news/[postId]">): Promise<Metadata> {
  const { postId } = await params;
  if (!UUID.test(postId)) return {};
  const post = await platformDb().centralPost.findFirst({
    where: { id: postId, published: true },
    select: { title: true },
  });
  return post ? { title: `${post.title} — ข่าวส่วนกลาง` } : {};
}

export default function CentralNewsArticlePage(props: PageProps<"/central-news/[postId]">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-zinc-500">กำลังโหลดข่าวส่วนกลาง…</p>}>
      <ArticleContent {...props} />
    </Suspense>
  );
}

async function ArticleContent({ params }: PageProps<"/central-news/[postId]">) {
  const { postId } = await params;
  if (!UUID.test(postId)) notFound();

  const db = platformDb();
  const post = await db.centralPost.findFirst({ where: { id: postId, published: true } });
  if (!post) notFound();
  if (post.externalUrl && /^https?:\/\//i.test(post.externalUrl)) {
    redirect(`/central-news/${post.id}/go`);
  }

  await db.centralPost.update({ where: { id: post.id }, data: { viewCount: { increment: 1 } } }).catch(() => {});

  const coverUrl = post.coverKey
    ? post.coverKey.startsWith("/") || /^https?:\/\//i.test(post.coverKey)
      ? post.coverKey
      : `/platform-media/${post.coverKey}`
    : null;

  return (
    <main className="min-h-dvh bg-zinc-50 px-4 py-10 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <article className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {coverUrl && (
          <div className="aspect-[16/9] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverUrl} alt={post.title} className="h-full w-full object-cover" />
          </div>
        )}
        <div className="space-y-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              <AppIcon name="globe" className="h-3.5 w-3.5" />
              {post.category}
            </span>
            <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
              <AppIcon name="calendar" className="h-3.5 w-3.5" />
              {thaiDate(post.publishedAt)}
            </span>
            <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
              <AppIcon name="eye" className="h-3.5 w-3.5" />
              {(post.viewCount + 1).toLocaleString("th-TH")}
            </span>
          </div>

          <h1 className="text-2xl font-bold leading-snug tracking-tight sm:text-3xl">{post.title}</h1>

          <div className="whitespace-pre-line text-base leading-relaxed text-zinc-700 dark:text-zinc-300">
            {post.body}
          </div>
        </div>
      </article>
    </main>
  );
}
