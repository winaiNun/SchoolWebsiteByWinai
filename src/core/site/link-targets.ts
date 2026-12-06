import "server-only";
import { tenantDb } from "@/core/tenant/db";
import type { Site } from "./data";
import { label } from "./label";
import { PAGE_KEYS, PAGES } from "./sections";
import { publishedPageList } from "@/core/pages";

/**
 * Places inside the school site that banners/slides can link to.
 * New modules add their own group here (PLAN §18.5: later each module manifest declares them).
 */
export type LinkTarget = { label: string; path: string };
export type LinkTargetGroup = { key: string; label: string; items: LinkTarget[] };

const PAGE_LABEL_KEY = {
  home: "nav.home",
  news: "nav.news",
  gallery: "nav.gallery",
  resources: "nav.mediaLibrary",
  about: "nav.about",
  contact: "nav.contact",
} as const;

export async function getLinkTargets(site: Site): Promise<LinkTargetGroup[]> {
  const code = site.school.code;
  const db = tenantDb(site.school.id);
  const pages: LinkTarget[] = PAGE_KEYS.filter((p) => {
    const m = PAGES[p].module;
    return m === null || site.modules[m];
  }).map((p) => ({ label: label(site, PAGE_LABEL_KEY[p]), path: p === "home" ? `/${code}` : `/${code}/${p}` }));

  const [contentPages, posts, albums] = await Promise.all([
    site.modules.pages ? publishedPageList(site.school.id) : Promise.resolve([]),
    site.modules.news
      ? db.post.findMany({ where: { status: "PUBLISHED" }, orderBy: { publishedAt: "desc" }, take: 100, select: { id: true, title: true } })
      : Promise.resolve([]),
    site.modules.gallery
      ? db.album.findMany({ where: { status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, title: true } })
      : Promise.resolve([]),
  ]);

  return [
    { key: "pages", label: "หน้าในเว็บไซต์", items: pages },
    { key: "content", label: "หน้าเนื้อหา", items: contentPages.map((p) => ({ label: p.title, path: `/${code}/p/${p.slug}` })) },
    { key: "news", label: "ข่าว", items: posts.map((p) => ({ label: p.title, path: `/${code}/news/${p.id}` })) },
    { key: "albums", label: "อัลบั้มภาพ", items: albums.map((a) => ({ label: a.title, path: `/${code}/gallery/${a.id}` })) },
  ].filter((g) => g.items.length > 0);
}

/** For an internal link that points at a news post, album or content page: does the target still exist and is it published? */
export async function isInternalLinkBroken(site: Site, path: string | null): Promise<boolean> {
  if (!path || !path.startsWith("/")) return false;
  const page = path.match(new RegExp(`^/${site.school.code}/p/([^/?#]+)$`));
  if (page) {
    let slug = page[1];
    try {
      slug = decodeURIComponent(slug);
    } catch {}
    return (await tenantDb(site.school.id).page.count({ where: { slug, publishedAt: { not: null } } })) === 0;
  }
  const m = path.match(new RegExp(`^/${site.school.code}/(news|gallery)/([0-9a-f-]{36})$`, "i"));
  if (!m) return false;
  const db = tenantDb(site.school.id);
  const found =
    m[1] === "news"
      ? await db.post.count({ where: { id: m[2], status: "PUBLISHED" } })
      : await db.album.count({ where: { id: m[2], status: "PUBLISHED" } });
  return found === 0;
}
