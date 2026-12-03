"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { ThemeToggle, type ThemeTexts } from "@/components/theme-toggle";

export type NavItem = { href: string; label: string; icon: IconName };

function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return <AppIcon name={name} className={className} />;
}

/**
 * Desktop: links on the same row as the logo/name.
 * Mobile: animated hamburger that opens a full-width panel with large tap targets.
 */
export function SiteNav({ items, homeHref, loginHref, loginLabel, theme, themeTexts }: { items: NavItem[]; homeHref: string; loginHref: string; loginLabel: string; theme: string; themeTexts: ThemeTexts }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const onBrand = theme === "classic"; // header background is the brand colour

  const isActive = (href: string) => (href === homeHref ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  // Esc closes; lock page scroll while the panel is open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      {/* Desktop */}
      <nav aria-label="เมนูหลัก" className="hidden shrink-0 items-center gap-1 md:flex">
        {items.map((n) => {
          const active = isActive(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={`relative rounded-full px-4 py-2 text-[0.95rem] font-medium transition-colors ${
                active
                  ? onBrand
                    ? "bg-[var(--brand-fg)] text-[var(--brand)]"
                    : "bg-[var(--brand)] text-[var(--brand-fg)]"
                  : onBrand
                    ? "hover:bg-white/15"
                    : "hover:bg-black/5 dark:hover:bg-white/10"
              }`}
            >
              {n.label}
            </Link>
          );
        })}
      </nav>

      {/* Mobile toggle */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "ปิดเมนู" : "เปิดเมนู"}
        className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors md:hidden ${
          onBrand ? "bg-white/15 active:bg-white/25" : "bg-black/5 active:bg-black/10 dark:bg-white/10"
        }`}
      >
        <span className="relative block h-4 w-5">
          <span className={`absolute left-0 top-0 h-0.5 w-5 rounded bg-current transition-transform duration-300 ${open ? "translate-y-[7px] rotate-45" : ""}`} />
          <span className={`absolute left-0 top-[7px] h-0.5 w-5 rounded bg-current transition-opacity duration-200 ${open ? "opacity-0" : ""}`} />
          <span className={`absolute left-0 top-[14px] h-0.5 w-5 rounded bg-current transition-transform duration-300 ${open ? "-translate-y-[7px] -rotate-45" : ""}`} />
        </span>
      </button>

      {/* Mobile panel */}
      <div className={`transition-[visibility] duration-300 md:hidden ${open ? "visible" : "pointer-events-none invisible"}`}>
        <div
          aria-hidden
          onClick={() => setOpen(false)}
          className={`absolute inset-x-0 top-full z-30 h-dvh bg-black/40 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
        />
        <nav
          id={panelId}
          aria-label="เมนูหลัก"
          className={`absolute inset-x-0 top-full z-40 origin-top border-b border-black/10 bg-[var(--surface)] text-zinc-900 shadow-xl transition-all duration-300 dark:text-zinc-100 ${
            open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
          }`}
        >
          <ul className="mx-auto flex max-w-[var(--site-max)] flex-col gap-1 px-3 py-3">
            {items.map((n) => {
              const active = isActive(n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-4 py-3.5 text-base font-medium ${
                      active ? "bg-[var(--brand)] text-[var(--brand-fg)]" : "hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/10"
                    }`}
                  >
                    <Icon name={n.icon} />
                    <span className="flex-1">{n.label}</span>
                    <svg viewBox="0 0 24 24" className="h-4 w-4 opacity-50" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                  </Link>
                </li>
              );
            })}
            <li className="mt-1 flex items-center justify-between gap-3 border-t border-black/10 px-4 pb-1 pt-3 text-sm dark:border-white/10">
              <span className="opacity-70">{themeTexts.title}</span>
              <ThemeToggle texts={themeTexts} />
            </li>
            <li>
              <Link href={loginHref} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm opacity-70 hover:bg-black/5 dark:hover:bg-white/10">
                <Icon name="login" className="h-4 w-4" />
                {loginLabel}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </>
  );
}
