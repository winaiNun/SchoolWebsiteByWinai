import "server-only";
import { tenantDb } from "@/core/tenant/db";

const CARD_FIELDS = { id: true, title: true, body: true, coverKey: true, publishedAt: true, viewCount: true, likeCount: true } as const;

export async function getPublishedPosts(schoolId: string, take: number, skip = 0) {
  return tenantDb(schoolId).post.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }], // stable order across pages
    take,
    skip,
    select: CARD_FIELDS,
  });
}

export async function countPublishedPosts(schoolId: string) {
  return tenantDb(schoolId).post.count({ where: { status: "PUBLISHED" } });
}

/** Default page size for news archives: 12 fits 1, 2 or 3 columns evenly. */
export const NEWS_PAGE_SIZE = 12;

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
