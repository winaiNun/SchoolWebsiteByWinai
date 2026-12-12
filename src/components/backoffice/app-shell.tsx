"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { ThemeToggle, type ThemeTexts } from "@/components/theme-toggle";
import { SignOutButton } from "@/components/sign-out-button";
import { CommandPalette } from "./command-palette";

export type ShellNavItem = { href: string; label: string; icon: IconName; badge?: number };
export type ShellNavGroup = { key: string; label: string; items: ShellNavItem[]; icon?: IconName; tone?: string; /** full/official name, shown as tooltip */ title?: string };

type Props = {
  brand: { name: string; subtitle: string; href: string; logo: React.ReactNode };
  groups: ShellNavGroup[];
  user: { name: string; detail: string; avatarUrl?: string | null };
  /** extra links in the user menu (e.g. view the public site) */
  menuLinks?: { href: string; label: string; icon: IconName; external?: boolean }[];
  /** bell in the top bar */
  inbox?: { href: string; count: number; label: string };
  /** shown at the right of the top bar on wider screens */
  topAction?: React.ReactNode;
  signOutRedirect: string;
  themeTexts: ThemeTexts;
  /** Ctrl+K search: JSON endpoint + placeholder (menu pages are searched in the browser) */
  search?: { url: string; placeholder: string };
  /** full-width bar under the top bar (e.g. read-only mode) */
  notice?: React.ReactNode;
  children: React.ReactNode;
};

/* ---- remembered "narrow sidebar" choice (this browser only) ---- */
const RAIL_KEY = "bo:rail";
const railListeners = new Set<() => void>();
function subscribeRail(cb: () => void) {
  railListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    railListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
const getRail = () => localStorage.getItem(RAIL_KEY) === "1";
function setRail(on: boolean) {
  localStorage.setItem(RAIL_KEY, on ? "1" : "0");
  railListeners.forEach((l) => l());
}

/* ---- collapsed menu sections (this browser only) ---- */
const COLLAPSE_KEY = "bo:nav-collapsed";
const collapseListeners = new Set<() => void>();
function subscribeCollapse(cb: () => void) {
  collapseListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    collapseListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
const getCollapsedRaw = () => localStorage.getItem(COLLAPSE_KEY) ?? "";
function setCollapsed(keys: string[]) {
  localStorage.setItem(COLLAPSE_KEY, keys.join(","));
  collapseListeners.forEach((l) => l());
}

// literal classes so Tailwind keeps them
const TONES: Record<string, { chip: string; text: string }> = {
  sky: { chip: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300", text: "text-sky-800 dark:text-sky-300" },
  violet: { chip: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300", text: "text-violet-800 dark:text-violet-300" },
  emerald: { chip: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", text: "text-emerald-800 dark:text-emerald-300" },
  rose: { chip: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300", text: "text-rose-800 dark:text-rose-300" },
  blue: { chip: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300", text: "text-blue-800 dark:text-blue-300" },
  amber: { chip: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300", text: "text-amber-800 dark:text-amber-300" },
  lime: { chip: "bg-lime-100 text-lime-700 dark:bg-lime-500/15 dark:text-lime-300", text: "text-lime-800 dark:text-lime-300" },
  orange: { chip: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300", text: "text-orange-800 dark:text-orange-300" },
  zinc: { chip: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300", text: "text-zinc-700 dark:text-zinc-300" },
};

function useActiveHref(groups: ShellNavGroup[]) {
  const pathname = usePathname();
  let best: { item: ShellNavItem; group: ShellNavGroup } | null = null;
  for (const g of groups)
    for (const it of g.items)
      if ((pathname === it.href || pathname.startsWith(`${it.href}/`)) && (!best || it.href.length > best.item.href.length)) best = { item: it, group: g };
  return best;
}

function Badge({ n, rail }: { n?: number; rail?: boolean }) {
  if (!n) return null;
  const text = n > 99 ? "99+" : String(n);
  return rail ? (
    <span className="absolute right-1.5 top-1 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white dark:ring-zinc-900" aria-label={`${text} รายการ`} />
  ) : (
    <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">{text}</span>
  );
}

function SidebarBody({ brand, groups, activeHref, rail, onNavigate }: { brand: Props["brand"]; groups: ShellNavGroup[]; activeHref?: string; rail: boolean; onNavigate?: () => void }) {
  const inDrawer = Boolean(onNavigate);
  const collapsedRaw = useSyncExternalStore(subscribeCollapse, getCollapsedRaw, () => "");
  const collapsed = new Set(collapsedRaw.split(",").filter(Boolean));
  const collapsible = groups.filter((g) => g.label);
  const toggle = (key: string) => {
    const next = new Set(collapsed);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setCollapsed([...next]);
  };
  return (
    <>
      <Link href={brand.href} onClick={onNavigate} className={`flex h-16 shrink-0 items-center gap-3 border-b border-zinc-200/80 dark:border-zinc-800 ${rail ? "justify-center px-2" : inDrawer ? "pl-4 pr-14" : "px-4"}`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl">{brand.logo}</span>
        {!rail && (
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold leading-tight">{brand.name}</span>
            <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{brand.subtitle}</span>
          </span>
        )}
      </Link>
      <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4" aria-label="เมนูหลังบ้าน">
        {!rail && collapsible.length > 2 && (
          <div className="mb-2 flex justify-end gap-2 px-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
            <button type="button" onClick={() => setCollapsed(collapsible.map((g) => g.key))} className="hover:text-zinc-700 dark:hover:text-zinc-200">
              พับทั้งหมด
            </button>
            <span aria-hidden>·</span>
            <button type="button" onClick={() => setCollapsed([])} className="hover:text-zinc-700 dark:hover:text-zinc-200">
              กางทั้งหมด
            </button>
          </div>
        )}
        {groups.map((g, gi) => {
          const hasActive = g.items.some((it) => it.href === activeHref);
          const isCollapsed = !rail && Boolean(g.label) && collapsed.has(g.key) && !hasActive;
          const tone = TONES[g.tone ?? "zinc"] ?? TONES.zinc;
          const badgeSum = g.items.reduce((a, it) => a + (it.badge ?? 0), 0);
          return (
            <div key={g.key} className={gi ? (rail ? "mt-3" : "mt-2") : ""}>
              {g.label &&
                (rail ? (
                  <div className="mx-auto mb-2 h-px w-6 bg-zinc-200 dark:bg-zinc-800" aria-hidden />
                ) : (
                  <button
                    type="button"
                    onClick={() => toggle(g.key)}
                    title={g.title || undefined}
                    aria-expanded={!isCollapsed}
                    className="group/sec mb-0.5 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                  >
                    {g.icon && (
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${tone.chip}`}>
                        <AppIcon name={g.icon} className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <span className={`min-w-0 flex-1 truncate text-[12.5px] font-bold ${tone.text}`}>{g.label}</span>
                    {isCollapsed && (
                      <span className="rounded-full bg-zinc-100 px-1.5 text-[10px] font-semibold tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        {g.items.length}
                      </span>
                    )}
                    {isCollapsed && badgeSum > 0 && <span className="h-2 w-2 rounded-full bg-amber-500" aria-label={`${badgeSum} รายการรอ`} />}
                    <svg
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden
                      className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform group-hover/sec:text-zinc-600 dark:group-hover/sec:text-zinc-300 ${isCollapsed ? "-rotate-90" : ""}`}
                    >
                      <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
                    </svg>
                  </button>
                ))}
              {!isCollapsed && (
                <ul className={`flex flex-col gap-0.5 ${g.label && !rail ? "ml-3 border-l border-zinc-200 pl-2 dark:border-zinc-800" : ""}`}>
                  {g.items.map((it) => {
                    const on = it.href === activeHref;
                    return (
                      <li key={it.href}>
                        <Link
                          href={it.href}
                          onClick={onNavigate}
                          title={rail ? it.label : undefined}
                          aria-current={on ? "page" : undefined}
                          className={`group relative flex items-center gap-3 rounded-lg text-sm transition-colors ${rail ? "h-10 justify-center" : "px-2.5 py-1.5"} ${
                            on
                              ? "bg-blue-50 font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"
                              : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
                          }`}
                        >
                          {on && !rail && <span className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-blue-600 dark:bg-blue-400" aria-hidden />}
                          <AppIcon name={it.icon} className={`h-[18px] w-[18px] shrink-0 ${on ? "" : "text-zinc-400 group-hover:text-zinc-600 dark:text-zinc-500 dark:group-hover:text-zinc-300"}`} />
                          {rail ? <span className="sr-only">{it.label}</span> : <span className="truncate">{it.label}</span>}
                          <Badge n={it.badge} rail={rail} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
    </>
  );
}

function UserMenu({ user, menuLinks, signOutRedirect, themeTexts }: Pick<Props, "user" | "menuLinks" | "signOutRedirect" | "themeTexts">) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const initials = user.name.replace(/^(นาย|นางสาว|นาง|ดร\.|ครู)\s*/, "").trim().slice(0, 1) || "?";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full p-1 pr-1 transition-colors hover:bg-zinc-100 sm:pr-3 dark:hover:bg-zinc-800"
      >
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- user profile avatar
          <img
            src={user.avatarUrl}
            alt={user.name}
            className="h-8 w-8 rounded-full object-cover object-top ring-1 ring-black/10 dark:ring-white/15"
          />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-semibold text-white">
            {initials}
          </span>
        )}
        <span className="hidden max-w-40 text-left sm:block">
          <span className="block truncate text-sm font-medium leading-tight">{user.name}</span>
          <span className="block truncate text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">{user.detail}</span>
        </span>
        <AppIcon name="chevron" className={`hidden h-3.5 w-3.5 text-zinc-400 transition-transform sm:block ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>
      {open && (
        <div role="menu" className="bo-pop absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/40">
          <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- user profile avatar
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-11 w-11 shrink-0 rounded-full object-cover object-top ring-1 ring-black/10 dark:ring-white/15"
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-semibold text-white">
                {initials}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{user.detail}</p>
            </div>
          </div>
          <div className="p-1.5">
            {menuLinks?.map((l) => (
              <a
                key={l.href}
                href={l.href}
                role="menuitem"
                target={l.external ? "_blank" : undefined}
                rel={l.external ? "noopener" : undefined}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <AppIcon name={l.icon} className="h-4 w-4 text-zinc-400" />
                <span className="flex-1">{l.label}</span>
                {l.external && <AppIcon name="external" className="h-3.5 w-3.5 text-zinc-400" />}
              </a>
            ))}
            <div className="flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm text-zinc-700 dark:text-zinc-300">
              <span>{themeTexts.title}</span>
              <ThemeToggle texts={themeTexts} />
            </div>
          </div>
          <div className="border-t border-zinc-100 p-1.5 dark:border-zinc-800">
            <SignOutButton
              redirectTo={signOutRedirect}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
            >
              <AppIcon name="logout" className="h-4 w-4" />
              ออกจากระบบ
            </SignOutButton>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Back-office frame shared by the school back office and the super admin (PLAN §18.5):
 * grouped sidebar (narrow "rail" mode on desktop, slide-in drawer on phones/tablets),
 * sticky top bar with breadcrumb, inbox bell and user menu.
 */
export function AppShell({ brand, groups, user, menuLinks, inbox, topAction, search, signOutRedirect, themeTexts, notice, children }: Props) {
  const [drawer, setDrawer] = useState(false);
  const rail = useSyncExternalStore(subscribeRail, getRail, () => false);
  const active = useActiveHref(groups);
  const close = () => setDrawer(false);

  useEffect(() => {
    if (!drawer) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    const mq = window.matchMedia("(min-width: 1024px)");
    const onResize = () => {
      if (mq.matches) setDrawer(false);
    };
    document.addEventListener("keydown", esc);
    mq.addEventListener("change", onResize);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      mq.removeEventListener("change", onResize);
      document.documentElement.style.overflow = "";
    };
  }, [drawer]);

  return (
    <div className="flex min-h-dvh flex-1 bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* desktop sidebar */}
      <aside className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-zinc-200/80 bg-white transition-[width] duration-200 lg:flex print:hidden dark:border-zinc-800 dark:bg-zinc-900 ${rail ? "w-[76px]" : "w-64"}`}>
        <SidebarBody brand={brand} groups={groups} activeHref={active?.item.href} rail={rail} />
        <div className="border-t border-zinc-200/80 p-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setRail(!rail)}
            className={`flex w-full items-center gap-3 rounded-lg py-2 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 ${rail ? "justify-center" : "px-3"}`}
            aria-label={rail ? "ขยายเมนู" : "ย่อเมนู"}
            title={rail ? "ขยายเมนู" : undefined}
          >
            <AppIcon name="chevron" className={`h-4 w-4 transition-transform ${rail ? "" : "rotate-180"}`} />
            {!rail && <span>ย่อเมนู</span>}
          </button>
        </div>
      </aside>

      {/* phone / tablet drawer */}
      <div className={`fixed inset-0 z-50 lg:hidden print:hidden ${drawer ? "" : "pointer-events-none"}`} inert={!drawer}>
        <div onClick={close} className={`absolute inset-0 bg-zinc-950/50 backdrop-blur-sm transition-opacity duration-200 ${drawer ? "opacity-100" : "opacity-0"}`} aria-hidden />
        <aside
          className={`absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl transition-transform duration-200 ease-out dark:bg-zinc-900 ${drawer ? "translate-x-0" : "-translate-x-full"}`}
          aria-label="เมนู"
        >
          <button type="button" onClick={close} className="absolute right-3 top-4 rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="ปิดเมนู">
            <AppIcon name="close" className="h-5 w-5" />
          </button>
          <SidebarBody brand={brand} groups={groups} activeHref={active?.item.href} rail={false} onNavigate={close} />
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b border-zinc-200/80 bg-white/85 px-3 backdrop-blur-md sm:gap-3 sm:px-6 lg:px-8 print:hidden dark:border-zinc-800 dark:bg-zinc-900/85">
          <button type="button" onClick={() => setDrawer(true)} className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 lg:hidden dark:text-zinc-300 dark:hover:bg-zinc-800" aria-label="เปิดเมนู" aria-expanded={drawer}>
            <AppIcon name="menu" className="h-5 w-5" />
          </button>
          <nav aria-label="ตำแหน่งปัจจุบัน" className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
            {active?.group.label && active.group.label !== active.item.label && (
              <>
                <span className="hidden truncate text-zinc-500 sm:inline dark:text-zinc-400">{active.group.label}</span>
                <AppIcon name="chevron" className="hidden h-3.5 w-3.5 shrink-0 text-zinc-300 sm:block dark:text-zinc-600" />
              </>
            )}
            <span className="truncate font-semibold">{active?.item.label ?? brand.name}</span>
          </nav>
          {search && <CommandPalette url={search.url} placeholder={search.placeholder} groups={groups} extraLinks={menuLinks} />}
          {topAction && <div className="hidden xl:block">{topAction}</div>}
          {inbox && (
            <Link href={inbox.href} className="relative rounded-full p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800" aria-label={`${inbox.label} ${inbox.count} รายการ`} title={inbox.label}>
              <AppIcon name="bell" className="h-5 w-5" />
              {inbox.count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold tabular-nums text-white ring-2 ring-white dark:ring-zinc-900">
                  {inbox.count > 99 ? "99+" : inbox.count}
                </span>
              )}
            </Link>
          )}
          <UserMenu user={user} menuLinks={menuLinks} signOutRedirect={signOutRedirect} themeTexts={themeTexts} />
        </header>
        {notice}
        <main className="bo-main mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0">{children}</main>
      </div>
    </div>
  );
}
