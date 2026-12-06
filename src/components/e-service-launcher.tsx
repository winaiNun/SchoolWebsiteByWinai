"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons/registry";
import { resolveEServiceLink, type EServiceHomeMode, type EServiceStyle, type PublicEServiceItem } from "@/core/e-services/meta";

export type EServiceUITexts = {
  title: string;
  button: string;
  searchPlaceholder: string;
  allCategories: string;
  authBadge: string;
  empty: string;
  close: string;
  openAll: string;
  collapse: string;
};

/** Single mobile-app style squircle icon tile with 4 selectable visual styles. */
function AppIconTile({
  item,
  schoolSeg,
  isSignedIn,
  authBadge,
  iconStyle = "glass",
  className = "",
  onNavigate,
}: {
  item: PublicEServiceItem;
  schoolSeg: string;
  isSignedIn: boolean;
  authBadge: string;
  iconStyle?: EServiceStyle;
  className?: string;
  onNavigate?: () => void;
}) {
  const { href, external } = resolveEServiceLink(item, schoolSeg, isSignedIn);

  const renderStyledIcon = () => {
    if (item.iconType === "IMAGE" && item.iconUrl) {
      return (
        // eslint-disable-next-line @next/next/no-img-element -- E-Service app icon
        <img src={item.iconUrl} alt="" className="h-full w-full rounded-[26%] object-cover" />
      );
    }

    if (iconStyle === "glass") {
      return (
        <span
          className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[26%] backdrop-blur-md"
          style={{
            color: item.iconColor,
            background: `linear-gradient(145deg, color-mix(in srgb, ${item.iconColor} 20%, rgba(255,255,255,0.65)), color-mix(in srgb, ${item.iconColor} 10%, rgba(255,255,255,0.22)))`,
            boxShadow: `0 10px 24px -8px color-mix(in srgb, ${item.iconColor} 45%, transparent), inset 0 1.5px 1px rgba(255,255,255,0.85), inset 0 -1px 2px color-mix(in srgb, ${item.iconColor} 18%, transparent)`,
            border: `1px solid color-mix(in srgb, ${item.iconColor} 28%, rgba(255,255,255,0.6))`,
          }}
        >
          {/* Specular glass reflection */}
          <span
            aria-hidden
            className="pointer-events-none absolute -left-2 -top-2 h-9 w-16 -rotate-12 rounded-full bg-white/55 blur-[2px] dark:bg-white/20"
          />
          <AppIcon name={item.iconName} className="relative h-7 w-7 drop-shadow-sm sm:h-8 sm:w-8" />
        </span>
      );
    }

    if (iconStyle === "soft") {
      return (
        <span
          className="flex h-full w-full items-center justify-center rounded-[26%]"
          style={{
            color: item.iconColor,
            backgroundColor: `color-mix(in srgb, ${item.iconColor} 14%, transparent)`,
          }}
        >
          <AppIcon name={item.iconName} className="h-7 w-7 sm:h-8 sm:w-8" />
        </span>
      );
    }

    if (iconStyle === "outline") {
      return (
        <span
          className="flex h-full w-full items-center justify-center rounded-[26%] bg-transparent transition group-hover:bg-black/[0.03] dark:group-hover:bg-white/[0.05]"
          style={{
            color: item.iconColor,
            border: `1.75px solid color-mix(in srgb, ${item.iconColor} 55%, transparent)`,
          }}
        >
          <AppIcon name={item.iconName} className="h-7 w-7 sm:h-8 sm:w-8" />
        </span>
      );
    }

    // vivid (classic glossy gradient)
    return (
      <span
        className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[26%] text-white shadow-md"
        style={{
          background: `linear-gradient(145deg, ${item.iconColor}, color-mix(in srgb, ${item.iconColor} 72%, black))`,
        }}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent"
        />
        <AppIcon name={item.iconName} className="relative h-7 w-7 sm:h-8 sm:w-8" />
      </span>
    );
  };

  const iconBox = (
    <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-[26%] transition duration-200 group-hover:-translate-y-1 group-hover:scale-105 sm:h-16 sm:w-16">
      {renderStyledIcon()}
      {item.accessMode === "AUTH_REQUIRED" && (
        <span
          title={authBadge}
          className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[10px] font-bold text-amber-950 shadow ring-2 ring-[var(--surface)]"
        >
          🔒
        </span>
      )}
    </span>
  );

  const labelEl = (
    <span className="mt-2.5 line-clamp-2 text-center text-[11px] font-medium leading-tight opacity-90 group-hover:text-[var(--brand-text,var(--brand))] sm:text-xs">
      {item.title}
    </span>
  );

  const displayCls = className.includes("hidden") ? "" : "flex";
  const tileCls =
    `group ${displayCls} w-[82px] shrink-0 flex-col items-center rounded-2xl p-2 transition hover:bg-black/[0.03] sm:w-[98px] md:w-[106px] dark:hover:bg-white/[0.05] ${className}`;

  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title={item.description || item.title}
        onClick={onNavigate}
        className={tileCls}
      >
        {iconBox}
        {labelEl}
      </a>
    );
  }

  return (
    <Link
      href={href}
      title={item.description || item.title}
      onClick={onNavigate}
      className={tileCls}
    >
      {iconBox}
      {labelEl}
    </Link>
  );
}

/** Homepage section: centered mobile-app icon grid, optionally starting collapsed (click-to-open). */
export function EServiceHomeGrid({
  items,
  schoolSeg,
  isSignedIn,
  iconStyle = "glass",
  homeMode = "compact",
  texts,
}: {
  items: PublicEServiceItem[];
  schoolSeg: string;
  isSignedIn: boolean;
  iconStyle?: EServiceStyle;
  homeMode?: EServiceHomeMode;
  texts: EServiceUITexts;
}) {
  const [expanded, setExpanded] = useState(homeMode === "expanded");
  const [cat, setCat] = useState("ALL");
  const categories = useMemo(() => [...new Set(items.map((i) => i.category))], [items]);
  const visible = useMemo(() => (cat === "ALL" ? items : items.filter((i) => i.category === cat)), [items, cat]);

  if (items.length === 0) return null;

  // Compact mode (collapsed): 1 full symmetrical row of real clickable app icons with labels + a matching "View All" Squircle App Launcher tile
  if (!expanded) {
    const rowItems = items.slice(0, 7);
    return (
      <div className="card p-3 sm:p-5">
        <div className="grid grid-cols-4 place-items-center gap-1.5 sm:grid-cols-6 sm:gap-3 lg:grid-cols-8">
          {rowItems.map((item, idx) => {
            const respCls =
              idx >= 5 ? "hidden lg:flex" : idx >= 3 ? "hidden sm:flex" : "flex";
            return (
              <AppIconTile
                key={item.id}
                item={item}
                schoolSeg={schoolSeg}
                isSignedIn={isSignedIn}
                authBadge={texts.authBadge}
                iconStyle={iconStyle}
                className={`w-full max-w-[110px] ${respCls}`}
              />
            );
          })}

          {/* Matching App-Launcher Squircle "View All" Tile */}
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="group flex w-full max-w-[110px] flex-col items-center rounded-2xl p-2 transition hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
          >
            <span
              className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-[26%] text-[var(--brand-fg,#fff)] shadow-md transition duration-200 group-hover:-translate-y-1 group-hover:scale-105 group-hover:shadow-lg sm:h-16 sm:w-16"
              style={{
                background:
                  "linear-gradient(145deg, var(--brand), color-mix(in srgb, var(--brand) 72%, black))",
                boxShadow:
                  "0 10px 24px -8px color-mix(in srgb, var(--brand) 55%, transparent), inset 0 1.5px 1px rgba(255,255,255,0.45)",
              }}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute -left-2 -top-2 h-8 w-14 -rotate-12 rounded-full bg-white/30 blur-[2px]"
              />
              <svg viewBox="0 0 20 20" className="relative h-7 w-7 sm:h-8 sm:w-8" fill="currentColor" aria-hidden>
                <circle cx="4" cy="4" r="1.8" />
                <circle cx="10" cy="4" r="1.8" />
                <circle cx="16" cy="4" r="1.8" />
                <circle cx="4" cy="10" r="1.8" />
                <circle cx="10" cy="10" r="1.8" />
                <circle cx="16" cy="10" r="1.8" />
                <circle cx="4" cy="16" r="1.8" />
                <circle cx="10" cy="16" r="1.8" />
                <circle cx="16" cy="16" r="1.8" />
              </svg>
              <span className="absolute -right-1.5 -top-1.5 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-zinc-900 shadow ring-2 ring-[var(--brand)]">
                {items.length}
              </span>
            </span>
            <span className="mt-2.5 line-clamp-2 text-center text-[11px] font-semibold leading-tight text-[var(--brand-text,var(--brand))] sm:text-xs">
              {texts.openAll.replace("{count}", String(items.length))}
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {categories.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setCat("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                cat === "ALL"
                  ? "bg-[var(--brand)] text-[var(--brand-fg,#fff)] shadow-sm"
                  : "bg-black/5 opacity-80 hover:opacity-100 dark:bg-white/10"
              }`}
            >
              {texts.allCategories} ({items.length})
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  cat === c
                    ? "bg-[var(--brand)] text-[var(--brand-fg,#fff)] shadow-sm"
                    : "bg-black/5 opacity-80 hover:opacity-100 dark:bg-white/10"
                }`}
              >
                {c}
              </button>
            ))}
          </>
        )}
        {homeMode === "compact" && (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="rounded-full border border-black/15 px-3 py-1.5 text-xs font-semibold opacity-75 transition hover:opacity-100 dark:border-white/15"
          >
            ▲ {texts.collapse}
          </button>
        )}
      </div>

      <div className="card p-4 sm:p-6">
        <div className="flex flex-wrap justify-center gap-1.5 sm:gap-3">
          {visible.map((item) => (
            <AppIconTile
              key={item.id}
              item={item}
              schoolSeg={schoolSeg}
              isSignedIn={isSignedIn}
              authBadge={texts.authBadge}
              iconStyle={iconStyle}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Floating bottom-right App Launcher button + frosted-glass popup modal available on every page. */
export function EServiceFloatingLauncher({
  items,
  schoolSeg,
  isSignedIn,
  iconStyle = "glass",
  texts,
}: {
  items: PublicEServiceItem[];
  schoolSeg: string;
  isSignedIn: boolean;
  iconStyle?: EServiceStyle;
  texts: EServiceUITexts;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("ALL");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const categories = useMemo(() => [...new Set(items.map((i) => i.category))], [items]);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter((i) => {
      if (cat !== "ALL" && i.category !== cat) return false;
      if (!term) return true;
      return (
        i.title.toLowerCase().includes(term) ||
        (i.description ?? "").toLowerCase().includes(term) ||
        i.category.toLowerCase().includes(term)
      );
    });
  }, [items, q, cat]);

  if (items.length === 0) return null;

  return (
    <>
      {/* Floating bottom-right launcher button */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[var(--brand)] px-4 py-3 text-sm font-bold text-[var(--brand-fg,#fff)] shadow-xl ring-2 ring-white/30 transition hover:scale-105 hover:brightness-110 active:scale-95"
      >
        {/* 9-dot App Launcher grid icon */}
        <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden>
          <circle cx="4" cy="4" r="1.8" />
          <circle cx="10" cy="4" r="1.8" />
          <circle cx="16" cy="4" r="1.8" />
          <circle cx="4" cy="10" r="1.8" />
          <circle cx="10" cy="10" r="1.8" />
          <circle cx="16" cy="10" r="1.8" />
          <circle cx="4" cy="16" r="1.8" />
          <circle cx="10" cy="16" r="1.8" />
          <circle cx="16" cy="16" r="1.8" />
        </svg>
        <span>{texts.button}</span>
      </button>

      {/* App Launcher Popup Modal */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={texts.title}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="flex max-h-[86dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-black/10 bg-[var(--surface)] shadow-2xl sm:rounded-3xl dark:border-white/15">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-black/10 px-5 py-4 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand)] text-[var(--brand-fg,#fff)]">
                  <AppIcon name="modules" className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-bold leading-tight">{texts.title}</h2>
                  <p className="text-[11px] opacity-65">🔒 {texts.authBadge}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={texts.close}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/5 text-lg transition hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/20"
              >
                ×
              </button>
            </div>

            {/* Search & category pills */}
            <div className="space-y-3 border-b border-black/5 px-5 py-3.5 dark:border-white/10">
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={texts.searchPlaceholder}
                autoFocus
                className="w-full rounded-xl border border-black/15 bg-transparent px-3.5 py-2 text-sm focus:border-[var(--brand)] focus:outline-none dark:border-white/15"
              />
              {categories.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCat("ALL")}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      cat === "ALL"
                        ? "bg-[var(--brand)] text-[var(--brand-fg,#fff)]"
                        : "bg-black/5 opacity-80 hover:opacity-100 dark:bg-white/10"
                    }`}
                  >
                    {texts.allCategories}
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCat(c)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        cat === c
                          ? "bg-[var(--brand)] text-[var(--brand-fg,#fff)]"
                          : "bg-black/5 opacity-80 hover:opacity-100 dark:bg-white/10"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Scrollable app grid */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {filtered.length === 0 ? (
                <p className="py-10 text-center text-sm opacity-65">{texts.empty}</p>
              ) : (
                <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
                  {filtered.map((item) => (
                    <AppIconTile
                      key={item.id}
                      item={item}
                      schoolSeg={schoolSeg}
                      isSignedIn={isSignedIn}
                      authBadge={texts.authBadge}
                      iconStyle={iconStyle}
                      onNavigate={() => setOpen(false)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
