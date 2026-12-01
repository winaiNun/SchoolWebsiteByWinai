import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { compactCount, excerpt, getPublishedPosts, thaiDate } from "@/core/site/posts";
import { NewsCover } from "@/components/news-cover";

export const metadata: Metadata = { title: "ข่าวสาร" };

export default function NewsPage({ params }: PageProps<"/[schoolCode]/news">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <NewsList params={params} />
    </Suspense>
  );
}

async function NewsList({ params }: { params: PageProps<"/[schoolCode]/news">["params"] }) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.news) notFound();
  const posts = await getPublishedPosts(site.school.id, 50);

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">ข่าวสาร</h1>
      {posts.length === 0 && <p className="card p-4 opacity-70">ยังไม่มีข่าว</p>}
      <ul className="flex flex-col gap-3">
        {posts.map((p) => (
          <li key={p.id}>
            <Link href={`/${schoolCode}/news/${p.id}`} className="card flex flex-col overflow-hidden hover:opacity-90 sm:flex-row sm:gap-4">
              <div className="w-full shrink-0 sm:w-56">
                <NewsCover schoolCode={schoolCode} coverKey={p.coverKey} title={p.title} className="h-full" />
              </div>
              <div className="p-4">
                <p className="text-xs opacity-60">{thaiDate(p.publishedAt)} · ดู {compactCount(p.viewCount)} · ถูกใจ {compactCount(p.likeCount)}</p>
                <h2 className="mt-1 font-semibold">{p.title}</h2>
                <p className="mt-1 text-sm opacity-75">{excerpt(p.body)}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
