import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import type { PageSnapshot } from "@/core/pages";
import type { Site } from "./data";
import { label } from "./label";
import { mediaUrl } from "./urls";
import { defaultMenu, footerLinks, resolveMenu, SYSTEM_PAGES, type ResolveCtx, type SystemPage } from "./menu";

/** Published content pages by id (menu links point at ids, not addresses). */
export async function publishedPageMap(schoolId: string) {
  "use cache";
  cacheForSchool(schoolId);
  const rows = await tenantDb(schoolId).page.findMany({ where: { publishedAt: { not: null } }, select: { id: true, slug: true, published: true } });
  return Object.fromEntries(rows.map((r) => [r.id, { slug: r.slug, title: (r.published as PageSnapshot | null)?.title ?? r.slug }])) as Record<string, { slug: string; title: string }>;
}

export function systemLabels(site: Site) {
  return Object.fromEntries((Object.keys(SYSTEM_PAGES) as SystemPage[]).map((k) => [k, label(site, SYSTEM_PAGES[k].labelKey)])) as Record<SystemPage, string>;
}

export async function menuContext(site: Site): Promise<ResolveCtx> {
  const code = site.school.code;
  return {
    code,
    modules: site.modules,
    systemLabels: systemLabels(site),
    pages: site.modules.pages ? await publishedPageMap(site.school.id) : {},
    mediaUrl: (k) => mediaUrl(code, k),
  };
}

/** The menu visitors see (header + footer). */
export async function siteMenu(site: Site) {
  const entries = resolveMenu(site.settings.navMenu ?? defaultMenu(), await menuContext(site));
  return { entries, footer: footerLinks(entries) };
}
