import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import type { Prisma } from "@/generated/prisma/client";
import type { PageHeaderStyle, PageLayout } from "./shared";

/**
 * Content pages (PLAN §21). The row's columns are the working copy the admin edits;
 * `published` is the snapshot visitors see, written on publish together with a revision.
 */
export type PageSnapshot = {
  title: string;
  summary: string | null;
  coverKey: string | null;
  content: unknown;
  body: string;
  layout: PageLayout;
  header: PageHeaderStyle;
  showUpdated: boolean;
};

type PageRow = Prisma.PageGetPayload<object>;

export function snapshotOf(p: Pick<PageRow, "title" | "summary" | "coverKey" | "content" | "body" | "layout" | "header" | "showUpdated">): PageSnapshot {
  return {
    title: p.title,
    summary: p.summary,
    coverKey: p.coverKey,
    content: p.content,
    body: p.body,
    layout: p.layout as PageLayout,
    header: p.header as PageHeaderStyle,
    showUpdated: p.showUpdated,
  };
}

/** The published version of a page for visitors (null = not published / no such page). */
export async function getPublishedPage(schoolId: string, slug: string) {
  "use cache";
  cacheForSchool(schoolId);
  const row = await tenantDb(schoolId).page.findFirst({
    where: { slug, publishedAt: { not: null } },
    select: { id: true, slug: true, published: true, publishedAt: true },
  });
  if (!row?.published || !row.publishedAt) return null;
  return { id: row.id, slug: row.slug, publishedAt: row.publishedAt, ...(row.published as PageSnapshot) };
}

/** Admin preview: the working copy, whether or not it is published. */
export async function getDraftPage(schoolId: string, slug: string) {
  const row = await tenantDb(schoolId).page.findFirst({ where: { slug } });
  if (!row) return null;
  return { id: row.id, slug: row.slug, publishedAt: row.updatedAt, ...snapshotOf(row) };
}

export type PageView = NonNullable<Awaited<ReturnType<typeof getPublishedPage>>>;

/** Published pages of a school, for link pickers (title + path). */
export async function publishedPageList(schoolId: string) {
  const rows = await tenantDb(schoolId).page.findMany({
    where: { publishedAt: { not: null } },
    orderBy: { title: "asc" },
    take: 300,
    select: { id: true, slug: true, published: true },
  });
  return rows.map((r) => ({ id: r.id, slug: r.slug, title: (r.published as PageSnapshot | null)?.title ?? r.slug }));
}
