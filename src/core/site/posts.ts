import "server-only";
import { tenantDb } from "@/core/tenant/db";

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

export async function getPublishedPosts(schoolId: string, take: number, skip = 0, query: NewsQuery = {}) {
  return tenantDb(schoolId).post.findMany({
    where: searchWhere(query),
    orderBy: ORDER[query.sort ?? "new"],
    take,
    skip,
    select: CARD_FIELDS,
  });
}

export async function countPublishedPosts(schoolId: string, query: NewsQuery = {}) {
  return tenantDb(schoolId).post.count({ where: searchWhere(query) });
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
