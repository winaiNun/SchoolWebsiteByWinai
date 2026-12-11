/**
 * Site menu with dropdowns and mega menus (PLAN §21.3) — client-safe, so the back-office editor
 * previews with exactly the code the public site uses.
 *
 * Stored in school_settings.nav_menu (null = default menu = the fixed menu schools had before).
 * Internal pages are referenced by id ("page:<uuid>"), so renaming a page's address never breaks a link.
 */
import { isIconName, type IconName } from "@/components/icons/registry";
import type { LabelKey } from "./labels";
import type { ModuleKey } from "./modules";

/* ---------------- system pages ---------------- */

export const SYSTEM_PAGES = {
  home: { path: "", labelKey: "nav.home", icon: "home", module: null },
  news: { path: "/news", labelKey: "nav.news", icon: "news", module: "news" },
  gallery: { path: "/gallery", labelKey: "nav.gallery", icon: "gallery", module: "gallery" },
  resources: { path: "/resources", labelKey: "nav.mediaLibrary", icon: "library", module: "mediaLibrary" },
  about: { path: "/about", labelKey: "nav.about", icon: "about", module: "about" },
  staff: { path: "/staff", labelKey: "nav.staff", icon: "staff", module: "staff" },
  staffStructure: { path: "/staff/structure", labelKey: "staff.structureTitle", icon: "directory", module: "staff" },
  studentStats: { path: "/student-stats", labelKey: "studentStats.pageTitle", icon: "stats", module: "students" },
  academic: { path: "/academic", labelKey: "nav.academic", icon: "library", module: "academic" },
  contact: { path: "/contact", labelKey: "nav.contact", icon: "phone", module: "contact" },
} as const satisfies Record<string, { path: string; labelKey: LabelKey; icon: IconName; module: ModuleKey | null }>;
export type SystemPage = keyof typeof SYSTEM_PAGES;
const isSystemPage = (k: unknown): k is SystemPage => typeof k === "string" && k in SYSTEM_PAGES;

/* ---------------- stored shape ---------------- */

/** system:<key> | page:<uuid> | path:/<code>/… | url:https://… (also mailto:/tel:) */
export type MenuTarget = string;
export type MenuLink = { id: string; label: string; target: MenuTarget; newTab?: boolean; icon?: IconName; description?: string; footer?: boolean };
export type MenuColumn = { id: string; title?: string; links: MenuLink[] };
export type MenuFeature = { title: string; text?: string; button?: string; imageKey?: string; target: MenuTarget; newTab?: boolean };
export type MenuItem =
  | { id: string; kind: "link"; label: string; icon?: IconName; target: MenuTarget; newTab?: boolean; footer?: boolean }
  | { id: string; kind: "dropdown"; label: string; icon?: IconName; links: MenuLink[] }
  | { id: string; kind: "mega"; label: string; icon?: IconName; columns: MenuColumn[]; feature?: MenuFeature };
export type NavMenu = { v: 1; items: MenuItem[] };

export const MENU_LIMITS = { items: 8, links: 12, columns: 4, columnLinks: 8, label: 40, description: 90, featureText: 160 } as const;

export function defaultMenu(): NavMenu {
  const keys: SystemPage[] = ["home", "news", "gallery", "resources", "about", "staff", "contact"];
  return { v: 1, items: keys.map((k) => ({ id: `sys-${k}`, kind: "link", label: "", target: `system:${k}`, footer: true })) };
}

/* ---------------- sanitize (on read and on save) ---------------- */

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const id = (v: unknown) => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : Math.random().toString(36).slice(2, 10));
const UUID = /^[0-9a-f-]{36}$/i;

/** Normalised target, or "" if it can't be a valid target. */
export function cleanTarget(v: unknown, code: string): MenuTarget {
  if (typeof v !== "string") return "";
  const [kind, ...rest] = v.split(":");
  const value = rest.join(":").trim();
  if (kind === "system") return isSystemPage(value) ? `system:${value}` : "";
  if (kind === "page") return UUID.test(value) ? `page:${value.toLowerCase()}` : "";
  if (kind === "path") return value.startsWith(`/${code}/`) && value.length < 300 && !/[\s"'<>]/.test(value) ? `path:${value}` : "";
  if (kind === "url") return /^(https?:\/\/[^\s"'<>]+|mailto:[^\s"'<>]+|tel:[+\d\s-]+)$/i.test(value) && value.length < 500 ? `url:${value}` : "";
  return "";
}

function cleanLink(raw: unknown, code: string): MenuLink | null {
  const r = (raw ?? {}) as Record<string, unknown>;
  const target = cleanTarget(r.target, code);
  if (!target) return null;
  const label = str(r.label, MENU_LIMITS.label);
  if (!label && !target.startsWith("system:") && !target.startsWith("page:")) return null; // needs a name of its own
  return {
    id: id(r.id),
    label,
    target,
    ...(r.newTab === true ? { newTab: true } : {}),
    ...(isIconName(r.icon) ? { icon: r.icon } : {}),
    ...(str(r.description, MENU_LIMITS.description) ? { description: str(r.description, MENU_LIMITS.description) } : {}),
    ...(r.footer === true ? { footer: true } : {}),
  };
}

export function normalizeMenu(raw: unknown, code: string): NavMenu | null {
  const r = raw as { items?: unknown } | null;
  if (!r || !Array.isArray(r.items)) return null;
  const items: MenuItem[] = [];
  for (const it of r.items.slice(0, MENU_LIMITS.items)) {
    const o = (it ?? {}) as Record<string, unknown>;
    const base = { id: id(o.id), label: str(o.label, MENU_LIMITS.label), ...(isIconName(o.icon) ? { icon: o.icon } : {}) };
    if (o.kind === "dropdown") {
      const links = (Array.isArray(o.links) ? o.links : []).slice(0, MENU_LIMITS.links).map((l) => cleanLink(l, code)).filter((l): l is MenuLink => Boolean(l));
      if (base.label) items.push({ ...base, kind: "dropdown", links });
    } else if (o.kind === "mega") {
      const columns = (Array.isArray(o.columns) ? o.columns : []).slice(0, MENU_LIMITS.columns).map((c) => {
        const col = (c ?? {}) as Record<string, unknown>;
        const title = str(col.title, MENU_LIMITS.label);
        return {
          id: id(col.id),
          ...(title ? { title } : {}),
          links: (Array.isArray(col.links) ? col.links : []).slice(0, MENU_LIMITS.columnLinks).map((l) => cleanLink(l, code)).filter((l): l is MenuLink => Boolean(l)),
        };
      });
      const f = (o.feature ?? null) as Record<string, unknown> | null;
      const fTarget = f ? cleanTarget(f.target, code) : "";
      const feature: MenuFeature | undefined =
        f && fTarget && str(f.title, MENU_LIMITS.label)
          ? {
              title: str(f.title, MENU_LIMITS.label),
              target: fTarget,
              ...(str(f.text, MENU_LIMITS.featureText) ? { text: str(f.text, MENU_LIMITS.featureText) } : {}),
              ...(str(f.button, MENU_LIMITS.label) ? { button: str(f.button, MENU_LIMITS.label) } : {}),
              ...(typeof f.imageKey === "string" && /^posts\/covers\/[\w-]+\.(webp|png|jpe?g|gif)$/.test(f.imageKey) ? { imageKey: f.imageKey } : {}),
              ...(f.newTab === true ? { newTab: true } : {}),
            }
          : undefined;
      if (base.label) items.push({ ...base, kind: "mega", columns, ...(feature ? { feature } : {}) });
    } else {
      const target = cleanTarget(o.target, code);
      if (target && (base.label || target.startsWith("system:") || target.startsWith("page:")))
        items.push({ ...base, kind: "link", target, ...(o.newTab === true ? { newTab: true } : {}), ...(o.footer === true ? { footer: true } : {}) });
    }
  }
  return { v: 1, items };
}

/* ---------------- resolve for display ---------------- */

export type ResolveCtx = {
  code: string;
  modules: Record<ModuleKey, boolean>;
  /** visitor label of each system page (labels registry, as the school named them) */
  systemLabels: Record<SystemPage, string>;
  /** published content pages by id */
  pages: Record<string, { slug: string; title: string }>;
  mediaUrl: (key: string) => string;
};
export type NavLink = { id: string; label: string; href: string; external: boolean; newTab: boolean; icon?: IconName; description?: string; footer: boolean };
export type NavEntry =
  | { id: string; kind: "link"; label: string; icon: IconName; link: NavLink }
  | { id: string; kind: "dropdown"; label: string; icon: IconName; links: NavLink[] }
  | { id: string; kind: "mega"; label: string; icon: IconName; columns: { id: string; title?: string; links: NavLink[] }[]; feature?: { title: string; text?: string; button?: string; image?: string; link: NavLink } };

/** href + default label/icon of a target, or null when it points nowhere visitors can go. */
export function resolveTarget(target: MenuTarget, ctx: ResolveCtx): { href: string; label: string; icon: IconName; external: boolean } | null {
  const [kind, ...rest] = target.split(":");
  const value = rest.join(":");
  if (kind === "system" && isSystemPage(value)) {
    const s = SYSTEM_PAGES[value];
    if (s.module && !ctx.modules[s.module]) return null;
    return { href: `/${ctx.code}${s.path}`, label: ctx.systemLabels[value], icon: s.icon, external: false };
  }
  if (kind === "page") {
    const p = ctx.modules.pages ? ctx.pages[value] : undefined;
    return p ? { href: `/${ctx.code}/p/${encodeURIComponent(p.slug)}`, label: p.title, icon: "document", external: false } : null;
  }
  if (kind === "path" && value.startsWith(`/${ctx.code}/`)) return { href: value, label: value, icon: "link", external: false };
  if (kind === "url") return { href: value, label: value.replace(/^(https?:\/\/|mailto:|tel:)/, ""), icon: "external", external: /^https?:/i.test(value) };
  return null;
}

function link(l: MenuLink, ctx: ResolveCtx): NavLink | null {
  const t = resolveTarget(l.target, ctx);
  if (!t) return null;
  return { id: l.id, label: l.label || t.label, href: t.href, external: t.external, newTab: l.newTab ?? t.external, icon: l.icon, description: l.description, footer: Boolean(l.footer) };
}

export function resolveMenu(menu: NavMenu, ctx: ResolveCtx): NavEntry[] {
  const out: NavEntry[] = [];
  for (const it of menu.items) {
    if (it.kind === "link") {
      const l = link({ id: it.id, label: it.label, target: it.target, newTab: it.newTab, footer: it.footer }, ctx);
      if (l) out.push({ id: it.id, kind: "link", label: l.label, icon: it.icon ?? resolveTarget(it.target, ctx)?.icon ?? "link", link: l });
    } else if (it.kind === "dropdown") {
      const links = it.links.map((x) => link(x, ctx)).filter((x): x is NavLink => Boolean(x));
      if (links.length) out.push({ id: it.id, kind: "dropdown", label: it.label, icon: it.icon ?? "grid", links });
    } else {
      const columns = it.columns.map((c) => ({ id: c.id, title: c.title, links: c.links.map((x) => link(x, ctx)).filter((x): x is NavLink => Boolean(x)) })).filter((c) => c.links.length);
      const fl = it.feature ? link({ id: `${it.id}-f`, label: it.feature.button ?? it.feature.title, target: it.feature.target, newTab: it.feature.newTab }, ctx) : null;
      const feature = it.feature && fl ? { title: it.feature.title, text: it.feature.text, button: it.feature.button, image: it.feature.imageKey ? ctx.mediaUrl(it.feature.imageKey) : undefined, link: fl } : undefined;
      if (columns.length || feature) out.push({ id: it.id, kind: "mega", label: it.label, icon: it.icon ?? "grid", columns, ...(feature ? { feature } : {}) });
    }
  }
  return out;
}

/** Footer menu: links ticked "show in footer" (any level); none ticked → the top-level links. */
export function footerLinks(entries: NavEntry[]): NavLink[] {
  const all = entries.flatMap((e) => (e.kind === "link" ? [e.link] : e.kind === "dropdown" ? e.links : e.columns.flatMap((c) => c.links)));
  const ticked = all.filter((l) => l.footer);
  return ticked.length ? ticked : entries.flatMap((e) => (e.kind === "link" ? [e.link] : []));
}

/**
 * The menu section a page belongs to (P5 side menu): the first dropdown / mega menu that links to
 * `href`, with its links grouped like in the menu. null when no menu group links there.
 */
export function menuSectionFor(entries: NavEntry[], href: string): { label: string; groups: { id: string; title?: string; links: NavLink[] }[] } | null {
  for (const e of entries) {
    if (e.kind === "dropdown" && e.links.some((l) => l.href === href)) return { label: e.label, groups: [{ id: e.id, links: e.links }] };
    if (e.kind === "mega" && e.columns.some((c) => c.links.some((l) => l.href === href)))
      return { label: e.label, groups: e.columns.map((c) => ({ id: c.id, title: c.title, links: c.links })) };
  }
  return null;
}
