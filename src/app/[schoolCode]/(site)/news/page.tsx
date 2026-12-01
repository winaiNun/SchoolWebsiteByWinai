import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { countPublishedPosts, getPublishedPosts, NEWS_PAGE_SIZE } from "@/core/site/posts";
import { NewsCard, NewsGrid } from "@/components/news-card";
import { Pagination } from "@/components/pagination";
import { SectionHeading } from "@/components/section-heading";

export const metadata: Metadata = { title: "ข่าวสาร" };

const fmt = new Intl.NumberFormat("th-TH");

export default function NewsPage(props: PageProps<"/[schoolCode]/news">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <NewsArchive {...props} />
    </Suspense>
  );
}

async function NewsArchive({ params, searchParams }: PageProps<"/[schoolCode]/news">) {
  const { schoolCode } = await params;
  const { page: pageParam } = await searchParams;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.news) notFound();

  const base = `/${schoolCode}/news`;
  const hrefFor = (p: number) => (p === 1 ? base : `${base}?page=${p}`);

  const total = await countPublishedPosts(site.school.id);
  const totalPages = Math.max(1, Math.ceil(total / NEWS_PAGE_SIZE));
  const requested = Number(typeof pageParam === "string" ? pageParam : 1);
  if (!Number.isInteger(requested) || requested < 1) redirect(base);
  if (requested > totalPages) redirect(hrefFor(totalPages));
  const page = requested;

  const posts = await getPublishedPosts(site.school.id, NEWS_PAGE_SIZE, (page - 1) * NEWS_PAGE_SIZE);
  const from = (page - 1) * NEWS_PAGE_SIZE + 1;
  const to = from + posts.length - 1;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <SectionHeading as="h1" icon="news">ข่าวสาร</SectionHeading>
        {total > 0 && (
          <p className="text-sm opacity-60">
            แสดง {fmt.format(from)}–{fmt.format(to)} จาก {fmt.format(total)} ข่าว
          </p>
        )}
      </div>

      {total === 0 ? (
        <p className="card p-6 text-center opacity-70">ยังไม่มีข่าว</p>
      ) : (
        <NewsGrid>
          {posts.map((p) => (
            <NewsCard key={p.id} schoolCode={schoolCode} post={p} />
          ))}
        </NewsGrid>
      )}

      <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} />
    </div>
  );
}
