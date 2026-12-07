import { Suspense } from "react";
import { PageSections } from "@/components/page-sections";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { countPublishedPosts, getPickedSharedNews, getPublishedPosts, type NewsQuery, type NewsSort } from "@/core/site/posts";
import { pageSize } from "@/core/site/layout";
import { NewsCard, NewsGrid } from "@/components/news-card";
import { NewsFilters } from "@/components/news-filters";
import { Pagination } from "@/components/pagination";
import { LabelHeading } from "@/components/label-heading";
import { commonTexts, label, newsStatLabels } from "@/core/site/label";

export async function generateMetadata({ params }: PageProps<"/[schoolCode]/news">): Promise<Metadata> {
  const site = await getSite((await params).schoolCode);
  return site ? { title: label(site, "news.title") } : {};
}

const fmt = new Intl.NumberFormat("th-TH");
const SORTS: NewsSort[] = ["new", "old", "popular"];

export default function NewsPage(props: PageProps<"/[schoolCode]/news">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <NewsArchive {...props} />
    </Suspense>
  );
}

async function NewsArchive({ params, searchParams }: PageProps<"/[schoolCode]/news">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.news) notFound();
  const statLabels = newsStatLabels(site);

  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const query: NewsQuery = {
    q: str(sp.q).slice(0, 100),
    titleOnly: str(sp.in) === "title",
    sort: SORTS.includes(str(sp.sort) as NewsSort) ? (str(sp.sort) as NewsSort) : "new",
  };

  const base = `/${schoolCode}/news`;
  const hrefFor = (p: number) => {
    const qs = new URLSearchParams();
    if (query.q) qs.set("q", query.q);
    if (query.titleOnly) qs.set("in", "title");
    if (query.sort !== "new") qs.set("sort", query.sort!);
    if (p > 1) qs.set("page", String(p));
    const s = qs.toString();
    return s ? `${base}?${s}` : base;
  };

  const grid = site.settings.layout.newsArchive;
  const size = pageSize(grid);
  const total = await countPublishedPosts(site.school.id, query);
  const totalPages = Math.max(1, Math.ceil(total / size));
  const requested = Number(str(sp.page) || 1);
  if (!Number.isInteger(requested) || requested < 1) redirect(hrefFor(1));
  if (requested > totalPages) redirect(hrefFor(totalPages));
  const page = requested;

  const [ownPosts, sharedPosts] = await Promise.all([
    getPublishedPosts(site.school.id, size, (page - 1) * size, query),
    page === 1 && !query.q && query.sort === "new" ? getPickedSharedNews(site.school.id, site.school.parentSiteId) : Promise.resolve([]),
  ]);
  const posts = [...sharedPosts, ...ownPosts];
  const from = (page - 1) * size + 1;
  const to = from + ownPosts.length - 1;

  const main = (
    <div>
      <LabelHeading
        site={site}
        labelKey="news.title"
        as="h1"
        className="mb-4"
        action={
          total > 0 && (
            <p className="text-sm opacity-70">
              {label(site, "news.count", { from: fmt.format(from), to: fmt.format(to), total: fmt.format(total) })}
              {query.q ? ` ${label(site, "news.countQuery", { q: query.q })}` : ""}
            </p>
          )
        }
      />

      <NewsFilters q={query.q ?? ""} titleOnly={query.titleOnly ?? false} sort={query.sort ?? "new"} texts={{
          placeholder: label(site, "news.search"),
          searchAll: label(site, "news.searchAll"),
          searchTitle: label(site, "news.searchTitle"),
          sortNew: label(site, "news.sortNew"),
          sortOld: label(site, "news.sortOld"),
          sortPopular: label(site, "news.sortPopular"),
        }}
      />

      {total === 0 ? (
        <p className="card p-8 text-center opacity-70">{query.q ? label(site, "news.notFound", { q: query.q }) : label(site, "news.empty")}</p>
      ) : (
        <NewsGrid cols={grid.cols}>
          {posts.map((p) => (
            <NewsCard key={p.id} schoolCode={schoolCode} post={p} labels={statLabels} compact={grid.cols >= 4} />
          ))}
        </NewsGrid>
      )}

      <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} texts={commonTexts(site)} />
    </div>
  );
  return <PageSections site={site} page="news" render={(s) => (s.type === "main" ? main : null)} />;
}
