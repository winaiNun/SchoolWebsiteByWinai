"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppIcon } from "@/components/icons/registry";
import { ThemeToggle, type ThemeTexts } from "@/components/theme-toggle";
import type { NavEntry, NavLink } from "@/core/site/menu";

type Props = {
  entries: NavEntry[];
  homeHref: string;
  loginHref: string;
  loginLabel: string;
  theme: string;
  /** menu bar has a dark background (white text); defaults to the classic theme's brand bar */
  onDark?: boolean;
  /** background of mega panels (classes from bgClasses() + optional picture) */
  megaBg?: { className: string; image: string | null };
  themeTexts: ThemeTexts;
  /** back-office preview: no page scroll lock, links don't navigate */
  preview?: boolean;
};

const childLinks = (e: NavEntry): NavLink[] => (e.kind === "link" ? [e.link] : e.kind === "dropdown" ? e.links : [...e.columns.flatMap((c) => c.links), ...(e.feature ? [e.feature.link] : [])]);

function Chevron({ open, className = "" }: { open: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""} ${className}`} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** One link inside a dropdown / mega panel (icon + label + optional description). */
function PanelLink({ l, active, onPick }: { l: NavLink; active: boolean; onPick: () => void }) {
  const ext = l.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const inner = (
    <>
      {l.icon && (
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-[var(--brand-text,var(--brand))]">
          <AppIcon name={l.icon} className="h-[18px] w-[18px]" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 font-medium">
          <span className="truncate">{l.label}</span>
          {l.newTab && <AppIcon name="external" className="h-3.5 w-3.5 shrink-0 opacity-50" />}
        </span>
        {l.description && <span className="mt-0.5 block text-sm leading-snug opacity-65">{l.description}</span>}
      </span>
    </>
  );
  const cls = `flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors ${active ? "bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] text-[var(--brand-text,var(--brand))]" : "hover:bg-black/5 dark:hover:bg-white/10"}`;
  return l.external || l.newTab ? (
    <a href={l.href} className={cls} onClick={onPick} {...ext}>
      {inner}
    </a>
  ) : (
    <Link href={l.href} className={cls} onClick={onPick} aria-current={active ? "page" : undefined}>
      {inner}
    </Link>
  );
}

/**
 * Site menu (PLAN §21.3). Desktop (lg+): links, dropdowns and full-width mega panels — opens on hover
 * (short delay) or click, keyboard friendly, Esc/click-away closes. Phones/tablets: hamburger panel
 * with accordions for dropdown / mega items.
 */
export function SiteNav({ entries, homeHref, loginHref, loginLabel, theme, onDark, megaBg, themeTexts, preview = false }: Props) {
  const pathname = usePathname();
  const [mobile, setMobile] = useState(false);
  // open menu, remembered together with the page it was opened on → navigating closes it
  const [openAt, setOpenAt] = useState<{ id: string; path: string } | null>(null);
  const openId = openAt?.path === pathname ? openAt.id : null;
  const [expanded, setExpanded] = useState<string | null>(null);
  const panelId = useId();
  const navRef = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onBrand = onDark ?? theme === "classic"; // header background is dark (brand bar or chosen background)

  const isActive = (href: string) => (href === homeHref ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  const entryActive = (e: NavEntry) => childLinks(e).some((l) => !l.external && isActive(l.href));
  const open = (id: string | null) => {
    clearTimeout(timer.current);
    setOpenAt(id ? { id, path: pathname } : null);
  };
  const later = (id: string | null, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpenAt(id ? { id, path: pathname } : null), ms);
  };

  // desktop: Esc / click outside closes the open panel
  useEffect(() => {
    if (!openId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenAt(null);
      navRef.current?.querySelector<HTMLButtonElement>(`[data-menu="${openId}"]`)?.focus();
    };
    const away = (e: PointerEvent) => !navRef.current?.closest("header")?.contains(e.target as Node) && setOpenAt(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", away);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", away);
    };
  }, [openId]);

  // mobile: Esc closes; lock page scroll while the panel is open
  useEffect(() => {
    if (!mobile || preview) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobile(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [mobile, preview]);

  const topCls = (active: boolean, isOpen = false) =>
    `relative inline-flex items-center gap-1 rounded-full px-4 py-2 text-[0.95rem] font-medium transition-colors ${
      active
        ? onBrand
          ? "bg-[var(--brand-fg)] text-[var(--brand)]"
          : "bg-[var(--brand)] text-[var(--brand-fg)]"
        : isOpen
          ? onBrand
            ? "bg-white/15"
            : "bg-black/5 dark:bg-white/10"
          : onBrand
            ? "hover:bg-white/15"
            : "hover:bg-black/5 dark:hover:bg-white/10"
    }`;
  const panelSurface = "nav-pop border border-black/5 bg-[var(--surface)] text-zinc-900 shadow-2xl shadow-black/15 dark:border-white/10 dark:text-zinc-100";
  const closeMobile = () => setMobile(false);

  return (
    <>
      {/* Desktop */}
      <nav ref={navRef} aria-label="เมนูหลัก" className="hidden shrink-0 items-center gap-1 lg:flex">
        {entries.map((e) => {
          if (e.kind === "link") {
            const l = e.link;
            const active = !l.external && isActive(l.href);
            return l.external || l.newTab ? (
              <a key={e.id} href={l.href} target={l.newTab ? "_blank" : undefined} rel={l.newTab ? "noopener noreferrer" : undefined} className={topCls(false)}>
                {e.label}
              </a>
            ) : (
              <Link key={e.id} href={l.href} aria-current={active ? "page" : undefined} className={topCls(active)}>
                {e.label}
              </Link>
            );
          }
          const isOpen = openId === e.id;
          const hover = {
            onPointerEnter: (ev: React.PointerEvent) => ev.pointerType === "mouse" && later(e.id, openId ? 0 : 90),
            onPointerLeave: (ev: React.PointerEvent) => ev.pointerType === "mouse" && later(null, 180),
          };
          const trigger = (
            <button
              type="button"
              data-menu={e.id}
              aria-expanded={isOpen}
              aria-controls={`${panelId}-${e.id}`}
              onClick={() => open(isOpen ? null : e.id)}
              className={topCls(entryActive(e), isOpen)}
            >
              {e.label}
              <Chevron open={isOpen} className="opacity-70" />
            </button>
          );
          if (e.kind === "dropdown")
            return (
              <div key={e.id} className="relative" {...hover}>
                {trigger}
                {isOpen && (
                  <div id={`${panelId}-${e.id}`} className={`absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl p-2 ${panelSurface}`}>
                    {e.links.map((l) => (
                      <PanelLink key={l.id} l={l} active={!l.external && isActive(l.href)} onPick={() => open(null)} />
                    ))}
                  </div>
                )}
              </div>
            );
          // mega: full-width panel under the header (the header is the positioned ancestor)
          const cols = e.columns.length;
          return (
            <div key={e.id} {...hover}>
              {trigger}
              {isOpen && (
                <div id={`${panelId}-${e.id}`} className={`absolute inset-x-0 top-full z-50 isolate rounded-none border-x-0 ${panelSurface}`}>
                  {megaBg && (
                    <div aria-hidden className={`mega-bg-layer ${megaBg.className}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- decorative background, our media */}
                      {megaBg.image && <img src={megaBg.image} alt="" className="sec-bg-img" />}
                    </div>
                  )}
                  {/* hover bridge between the trigger and the panel */}
                  <div aria-hidden className="absolute inset-x-0 -top-3 h-3" />
                  <div className={`mx-auto grid max-w-[var(--site-max)] gap-6 px-6 py-6 ${e.feature ? "grid-cols-[minmax(0,1fr)_18rem]" : ""}`}>
                    <div className="grid gap-x-4 gap-y-5" style={{ gridTemplateColumns: `repeat(${Math.max(cols, 1)}, minmax(0, 1fr))` }}>
                      {e.columns.map((c) => (
                        <div key={c.id} className="min-w-0">
                          {c.title && <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wide opacity-55">{c.title}</p>}
                          <div className="flex flex-col gap-0.5">
                            {c.links.map((l) => (
                              <PanelLink key={l.id} l={l} active={!l.external && isActive(l.href)} onPick={() => open(null)} />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    {e.feature && <FeatureCard f={e.feature} onPick={() => open(null)} />}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Mobile toggle */}
      <button
        type="button"
        onClick={() => setMobile((v) => !v)}
        aria-expanded={mobile}
        aria-controls={panelId}
        aria-label={mobile ? "ปิดเมนู" : "เปิดเมนู"}
        className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors lg:hidden ${onBrand ? "bg-white/15 active:bg-white/25" : "bg-black/5 active:bg-black/10 dark:bg-white/10"}`}
      >
        <span className="relative block h-4 w-5">
          <span className={`absolute left-0 top-0 h-0.5 w-5 rounded bg-current transition-transform duration-300 ${mobile ? "translate-y-[7px] rotate-45" : ""}`} />
          <span className={`absolute left-0 top-[7px] h-0.5 w-5 rounded bg-current transition-opacity duration-200 ${mobile ? "opacity-0" : ""}`} />
          <span className={`absolute left-0 top-[14px] h-0.5 w-5 rounded bg-current transition-transform duration-300 ${mobile ? "-translate-y-[7px] -rotate-45" : ""}`} />
        </span>
      </button>

      {/* Mobile panel */}
      <div className={`transition-[visibility] duration-300 lg:hidden ${mobile ? "visible" : "pointer-events-none invisible"}`}>
        <div aria-hidden onClick={closeMobile} className={`absolute inset-x-0 top-full z-30 h-dvh bg-black/40 transition-opacity duration-300 ${mobile ? "opacity-100" : "opacity-0"}`} />
        <nav
          id={panelId}
          aria-label="เมนูหลัก"
          className={`absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-5rem)] origin-top overflow-y-auto overscroll-contain border-b border-black/10 bg-[var(--surface)] text-zinc-900 shadow-xl transition-all duration-300 dark:text-zinc-100 ${
            mobile ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
          }`}
        >
          <ul className="mx-auto flex max-w-[var(--site-max)] flex-col gap-1 px-3 py-3">
            {entries.map((e) => {
              if (e.kind === "link") {
                const l = e.link;
                const active = !l.external && isActive(l.href);
                const cls = `flex items-center gap-3 rounded-xl px-4 py-3.5 text-base font-medium ${active ? "bg-[var(--brand)] text-[var(--brand-fg)]" : "hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/10"}`;
                const body = (
                  <>
                    <AppIcon name={e.icon} className="h-5 w-5" />
                    <span className="flex-1">{e.label}</span>
                    {l.newTab ? (
                      <AppIcon name="external" className="h-4 w-4 opacity-50" />
                    ) : (
                      <svg viewBox="0 0 24 24" className="h-4 w-4 opacity-50" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    )}
                  </>
                );
                return (
                  <li key={e.id}>
                    {l.external || l.newTab ? (
                      <a href={l.href} target={l.newTab ? "_blank" : undefined} rel="noopener noreferrer" onClick={closeMobile} className={cls}>
                        {body}
                      </a>
                    ) : (
                      <Link href={l.href} onClick={closeMobile} aria-current={active ? "page" : undefined} className={cls}>
                        {body}
                      </Link>
                    )}
                  </li>
                );
              }
              const isOpen = expanded === e.id;
              const active = entryActive(e);
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpanded(isOpen ? null : e.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left text-base font-medium ${active && !isOpen ? "text-[var(--brand-text,var(--brand))]" : ""} hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/10`}
                  >
                    <AppIcon name={e.icon} className="h-5 w-5" />
                    <span className="flex-1">{e.label}</span>
                    <Chevron open={isOpen} className="opacity-60" />
                  </button>
                  <div className={`grid transition-[grid-template-rows] duration-300 ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                    <div className="overflow-hidden" inert={!isOpen}>
                      <div className="ml-6 flex flex-col gap-0.5 border-l border-black/10 py-1 pl-3 dark:border-white/10">
                        {e.kind === "dropdown"
                          ? e.links.map((l) => <PanelLink key={l.id} l={l} active={!l.external && isActive(l.href)} onPick={closeMobile} />)
                          : e.columns.map((c) => (
                              <div key={c.id} className="py-1">
                                {c.title && <p className="px-3 pb-1 pt-1 text-xs font-semibold uppercase tracking-wide opacity-55">{c.title}</p>}
                                {c.links.map((l) => (
                                  <PanelLink key={l.id} l={l} active={!l.external && isActive(l.href)} onPick={closeMobile} />
                                ))}
                              </div>
                            ))}
                        {e.kind === "mega" && e.feature && (
                          <div className="py-2 pr-1">
                            <FeatureCard f={e.feature} onPick={closeMobile} compact />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
            <li className="mt-1 flex items-center justify-between gap-3 border-t border-black/10 px-4 pb-1 pt-3 text-sm dark:border-white/10">
              <span className="opacity-70">{themeTexts.title}</span>
              <ThemeToggle texts={themeTexts} />
            </li>
            <li>
              <Link href={loginHref} onClick={closeMobile} className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm opacity-70 hover:bg-black/5 dark:hover:bg-white/10">
                <AppIcon name="login" className="h-4 w-4" />
                {loginLabel}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </>
  );
}

function FeatureCard({ f, onPick, compact = false }: { f: NonNullable<Extract<NavEntry, { kind: "mega" }>["feature"]>; onPick: () => void; compact?: boolean }) {
  const ext = f.link.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const body = (
    <>
      {f.image && (
        // eslint-disable-next-line @next/next/no-img-element -- our resized media
        <img src={f.image} alt="" className={`w-full object-cover ${compact ? "aspect-[21/9]" : "aspect-video"}`} loading="lazy" />
      )}
      <span className="flex flex-col gap-1 p-4">
        <span className="font-semibold leading-snug">{f.title}</span>
        {f.text && <span className="text-sm leading-snug opacity-70">{f.text}</span>}
        {f.button && (
          <span className="mt-2 inline-flex items-center gap-1 self-start rounded-full bg-[var(--brand)] px-3.5 py-1.5 text-sm font-semibold text-[var(--brand-fg)]">
            {f.button}
            <AppIcon name={f.link.newTab ? "external" : "next"} className="h-3.5 w-3.5" />
          </span>
        )}
      </span>
    </>
  );
  const cls = "group flex flex-col overflow-hidden rounded-2xl border border-black/5 bg-[color-mix(in_srgb,var(--brand)_6%,var(--surface))] transition-shadow hover:shadow-lg dark:border-white/10";
  return f.link.external || f.link.newTab ? (
    <a href={f.link.href} className={cls} onClick={onPick} {...ext}>
      {body}
    </a>
  ) : (
    <Link href={f.link.href} className={cls} onClick={onPick}>
      {body}
    </Link>
  );
}
