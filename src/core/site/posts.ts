import "server-only";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { tenantPathSegment } from "@/core/district";
import type { NewsCardPost } from "@/components/news-card";

import type { Prisma } from "@/generated/prisma/client";

const CARD_FIELDS = { id: true, title: true, body: true, coverKey: true, publishedAt: true, viewCount: true, likeCount: true, externalUrl: true } as const;

/**
 * What visitors may see: published, and the announcement date has arrived.
 * A future publishedAt = scheduled post (appears automatically at that time);
 * a past one = back-dated announcement, sorted into its place by date.
 */
export function publicPostWhere(): Prisma.PostWhereInput {
  return { status: "PUBLISHED", publishedAt: { lte: new Date() } };
}

export type NewsSort = "new" | "old" | "popular";
export type NewsQuery = { q?: string; titleOnly?: boolean; sort?: NewsSort };

function searchWhere({ q, titleOnly }: NewsQuery): Prisma.PostWhereInput {
  const words = (q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 6);
  if (words.length === 0) return publicPostWhere();
  // Every word must appear (in the title, or title/body)
  return {
    AND: [
      publicPostWhere(),
      ...words.map((w) =>
        titleOnly
          ? { title: { contains: w, mode: "insensitive" as const } }
          : { OR: [{ title: { contains: w, mode: "insensitive" as const } }, { body: { contains: w, mode: "insensitive" as const } }] },
      ),
    ],
  };
}

const ORDER: Record<NewsSort, Prisma.PostOrderByWithRelationInput[]> = {
  new: [{ publishedAt: "desc" }, { id: "desc" }], // stable order across pages
  old: [{ publishedAt: "asc" }, { id: "asc" }],
  popular: [{ viewCount: "desc" }, { publishedAt: "desc" }, { id: "desc" }],
};

// Lists without a search term are cached per school ("minutes": scheduled posts appear on time);
// searches hit the database directly (too many distinct keys to be worth caching).
export async function getPublishedPosts(schoolId: string, take: number, skip = 0, query: NewsQuery = {}) {
  if (!query.q?.trim()) return cachedPosts(schoolId, take, skip, query.sort ?? "new");
  return queryPosts(schoolId, take, skip, query);
}

async function cachedPosts(schoolId: string, take: number, skip: number, sort: NewsSort) {
  "use cache";
  cacheForSchool(schoolId, "minutes");
  return queryPosts(schoolId, take, skip, { sort });
}

function queryPosts(schoolId: string, take: number, skip: number, query: NewsQuery) {
  return tenantDb(schoolId).post.findMany({
    where: searchWhere(query),
    orderBy: ORDER[query.sort ?? "new"],
    take,
    skip,
    select: CARD_FIELDS,
  });
}

export async function countPublishedPosts(schoolId: string, query: NewsQuery = {}) {
  if (!query.q?.trim()) return cachedCount(schoolId);
  return tenantDb(schoolId).post.count({ where: searchWhere(query) });
}

async function cachedCount(schoolId: string) {
  "use cache";
  cacheForSchool(schoolId, "minutes");
  return tenantDb(schoolId).post.count({ where: publicPostWhere() });
}

/** One visible post (news page). Cached per school; counts on the page refresh via /stats. */
export async function getPublicPost(schoolId: string, postId: string) {
  "use cache";
  cacheForSchool(schoolId, "minutes");
  return tenantDb(schoolId).post.findFirst({ where: { id: postId, ...publicPostWhere() } });
}

/**
 * Enabled Central + Parent District news posts picked by this school.
 * All shared news open in a new tab to their canonical source (/central-news/... or /{districtSeg}/news/...).
 */
export async function getPickedSharedNews(schoolId: string, parentSiteId: string | null | undefined): Promise<NewsCardPost[]> {
  "use cache";
  cacheForSchool(schoolId, "minutes");
  const tdb = tenantDb(schoolId);
  const pdb = platformDb();

  const [centralPicks, districtPicks, parentSite] = await Promise.all([
    tdb.schoolCentralPostPick.findMany({
      where: { enabled: true },
      include: { centralPost: true },
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
    }),
    parentSiteId
      ? tdb.schoolDistrictPostPick.findMany({
          where: { enabled: true },
          orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
        })
      : Promise.resolve([]),
    parentSiteId
      ? pdb.school.findUnique({ where: { id: parentSiteId }, select: { id: true, code: true, slug: true, name: true } })
      : Promise.resolve(null),
  ]);

  const out: NewsCardPost[] = [];

  for (const p of centralPicks) {
    const c = p.centralPost;
    if (!c.published) continue;
    const isExt = Boolean(c.externalUrl && /^https?:\/\//i.test(c.externalUrl));
    const coverUrl = c.coverKey
      ? c.coverKey.startsWith("/") || /^https?:\/\//i.test(c.coverKey)
        ? c.coverKey
        : `/platform-media/${c.coverKey}`
      : null;
    out.push({
      id: `central:${c.id}`,
      title: c.title,
      body: c.body,
      coverKey: null,
      coverUrlOverride: coverUrl,
      publishedAt: c.publishedAt,
      viewCount: c.viewCount,
      likeCount: 0,
      externalUrl: isExt ? c.externalUrl : null,
      sourceBadge: c.category || "ข่าวส่วนกลาง",
      hrefOverride: isExt ? `/central-news/${c.id}/go` : `/central-news/${c.id}`,
      openInNewTab: true,
    });
  }

  if (parentSite && districtPicks.length > 0) {
    const wantedIds = districtPicks.map((p) => p.districtPostId);
    const dPosts = await tenantDb(parentSite.id).post.findMany({
      where: { id: { in: wantedIds }, shareWithChildren: true, ...publicPostWhere() },
      select: CARD_FIELDS,
    });
    const dSeg = tenantPathSegment(parentSite);
    for (const dp of dPosts) {
      const isExt = Boolean(dp.externalUrl && /^https?:\/\//i.test(dp.externalUrl));
      const coverUrl = dp.coverKey
        ? dp.coverKey.startsWith("/") || /^https?:\/\//i.test(dp.coverKey)
          ? dp.coverKey
          : `/${parentSite.code}/media/${dp.coverKey}`
        : null;
      out.push({
        id: `district:${dp.id}`,
        title: dp.title,
        body: dp.body,
        coverKey: null,
        coverUrlOverride: coverUrl,
        publishedAt: dp.publishedAt,
        viewCount: dp.viewCount,
        likeCount: dp.likeCount,
        externalUrl: isExt ? dp.externalUrl : null,
        sourceBadge: parentSite.name,
        hrefOverride: isExt ? `/${dSeg}/news/${dp.id}/go` : `/${dSeg}/news/${dp.id}`,
        openInNewTab: true,
      });
    }
  }

  return out.sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));
}

export function excerpt(body: string, max = 140) {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

const dateFmt = new Intl.DateTimeFormat("th-TH", { dateStyle: "long", timeZone: "Asia/Bangkok" });
export const thaiDate = (d: Date | null) => (d ? dateFmt.format(d) : "");

/** Plain-text body -> paragraphs (rich-text editor comes later). */
export function paragraphs(body: string) {
  return body.split(/\n{2,}|\r\n\r\n/).map((p) => p.trim()).filter(Boolean);
}

const countFmt = new Intl.NumberFormat("th-TH", { notation: "compact" });
export const compactCount = (n: number) => countFmt.format(n);
