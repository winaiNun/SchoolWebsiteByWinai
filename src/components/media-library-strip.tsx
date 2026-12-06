"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PublicMediaEntry } from "@/core/media-library/public";
import { MEDIA_KINDS, type MediaKindKey } from "@/core/media-library/meta";
import { AppIcon } from "@/components/icons/registry";
import { fillLabel } from "@/core/site/labels";

export type MediaCardTexts = {
  sourceSchool: string;
  sourceCentral: string;
  open: string;
  views: string;
  like: string;
  liked: string;
  byAuthor: string;
  centralAuthor: string;
  scrollPrev?: string;
  scrollNext?: string;
};

export type MediaExplorerTexts = MediaCardTexts & {
  all: string;
  empty: string;
  searchPlaceholder: string;
  noResult: string;
  showing: string;
  perPage: string;
  viewGrid: string;
  viewTable: string;
  prev: string;
  next: string;
};

type StatEntry = { views: number; likes: number; liked: boolean };
const fmt = new Intl.NumberFormat("th-TH");

/** Shared state hook for media views + likes (1 GET on mount, optimistic POST on view/like). */
function useMediaStats(statsUrl: string, items: PublicMediaEntry[]) {
  const [stats, setStats] = useState<Record<string, StatEntry>>(() =>
    Object.fromEntries(items.map((it) => [it.id, { views: it.viewCount, likes: it.likeCount, liked: false }])),
  );
  const busyRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    fetch(statsUrl, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { counts?: Record<string, { views: number; likes: number }>; liked?: string[] } | null) => {
        if (!data || cancelled) return;
        const likedSet = new Set(data.liked ?? []);
        setStats((prev) => {
          const next = { ...prev };
          for (const it of items) {
            const c = data.counts?.[it.id];
            next[it.id] = {
              views: c ? c.views : (prev[it.id]?.views ?? it.viewCount),
              likes: c ? c.likes : (prev[it.id]?.likes ?? it.likeCount),
              liked: likedSet.has(it.id),
            };
          }
          return next;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [statsUrl, items]);

  const recordView = useCallback(
    (item: PublicMediaEntry) => {
      const storageKey = `media-viewed:${item.id}`;
      try {
        if (sessionStorage.getItem(storageKey) === "1") return;
        sessionStorage.setItem(storageKey, "1");
      } catch {
        // storage unavailable
      }
      setStats((prev) => {
        const cur = prev[item.id] ?? { views: item.viewCount, likes: item.likeCount, liked: false };
        return { ...prev, [item.id]: { ...cur, views: cur.views + 1 } };
      });
      fetch(statsUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: item.source, id: item.itemId, action: "view" }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res: { views?: number; likes?: number } | null) => {
          if (!res) return;
          setStats((prev) => {
            const cur = prev[item.id];
            if (!cur) return prev;
            return { ...prev, [item.id]: { ...cur, views: res.views ?? cur.views, likes: res.likes ?? cur.likes } };
          });
        })
        .catch(() => {});
    },
    [statsUrl],
  );

  const toggleLike = useCallback(
    async (item: PublicMediaEntry) => {
      if (busyRef.current.has(item.id)) return;
      busyRef.current.add(item.id);
      const flip = (prev: Record<string, StatEntry>) => {
        const cur = prev[item.id] ?? { views: item.viewCount, likes: item.likeCount, liked: false };
        return {
          ...prev,
          [item.id]: { ...cur, liked: !cur.liked, likes: Math.max(0, cur.likes + (cur.liked ? -1 : 1)) },
        };
      };
      setStats(flip);
      const res = await fetch(statsUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: item.source, id: item.itemId, action: "like" }),
      }).catch(() => null);
      if (res?.ok) {
        const data = (await res.json()) as { liked: boolean; views: number; likes: number };
        setStats((prev) => ({ ...prev, [item.id]: data }));
      } else {
        setStats(flip);
      }
      busyRef.current.delete(item.id);
    },
    [statsUrl],
  );

  return { stats, recordView, toggleLike };
}

function MediaCard({
  item,
  stat,
  texts,
  onOpen,
  onLike,
  compact = false,
}: {
  item: PublicMediaEntry;
  stat: StatEntry;
  texts: MediaCardTexts;
  onOpen: () => void;
  onLike: () => void;
  compact?: boolean;
}) {
  const kind = MEDIA_KINDS[item.kind];
  return (
    <article
      className={`card flex flex-col overflow-hidden ${compact ? "w-[235px] shrink-0 sm:w-[252px]" : ""}`}
    >
      {item.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- resized media
        <img src={item.coverUrl} alt="" className="aspect-video w-full object-cover" draggable={false} />
      ) : (
        <div className="flex aspect-video items-center justify-center bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
          <AppIcon name={kind.icon} className="h-10 w-10" />
        </div>
      )}
      <div className={`flex flex-1 flex-col gap-1.5 ${compact ? "p-3" : "p-3.5 sm:p-4"}`}>
        <div className="flex flex-wrap items-center gap-1 text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            <AppIcon name={kind.icon} className="h-3 w-3" />
            {kind.label}
          </span>
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            {item.source === "central" ? texts.sourceCentral : texts.sourceSchool}
          </span>
        </div>
        <h3 className={`line-clamp-2 font-bold leading-snug ${compact ? "text-sm" : "text-sm sm:text-base"}`}>{item.title}</h3>
        {!compact && item.summary && <p className="line-clamp-2 text-xs opacity-75 sm:text-sm">{item.summary}</p>}
        {(item.subjectGroup || item.gradeLevels.length > 0) && (
          <p className="truncate text-[11px] opacity-65">
            {[item.subjectGroup, item.gradeLevels.join(", ")].filter(Boolean).join(" · ")}
          </p>
        )}
        <p className="inline-flex items-center gap-1 truncate text-[11px] font-medium opacity-75">
          <AppIcon name="person" className="h-3 w-3 shrink-0" />
          <span className="truncate">
            {fillLabel(texts.byAuthor, {
              author: item.source === "central" ? texts.centralAuthor : (item.authorName ?? texts.centralAuthor),
            })}
          </span>
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-black/5 pt-2.5 dark:border-white/10">
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 opacity-70" title={texts.views}>
              <AppIcon name="eye" className="h-3.5 w-3.5" />
              {fmt.format(stat.views)}
            </span>
            <button
              type="button"
              onClick={onLike}
              aria-pressed={stat.liked}
              aria-label={`${stat.liked ? texts.liked : texts.like} ${fmt.format(stat.likes)}`}
              title={stat.liked ? texts.liked : texts.like}
              className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs transition-colors sm:h-7 sm:px-2 ${
                stat.liked
                  ? "border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400"
                  : "border-black/15 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className={`h-3.5 w-3.5 transition-transform ${stat.liked ? "scale-110" : ""}`}
                fill={stat.liked ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth={1.9}
                aria-hidden
              >
                <path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.8 5c2 0 3.4 1.1 4.2 2.4h2C13.8 6.1 15.2 5 17.2 5c3.5 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z" />
              </svg>
              {fmt.format(stat.likes)}
            </button>
          </div>
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onOpen}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-fg)] transition-opacity hover:opacity-90 sm:min-h-8 sm:px-3"
            >
              {texts.open}
              <AppIcon name="external" className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * Single-row continuous right-to-left auto-scrolling media strip for the school home page:
 * - Glides slowly from right to left in a seamless infinite loop
 * - Pauses immediately on hover, touch, focus, or prefers-reduced-motion
 * - Left/right fast-scroll buttons (click to jump, press & hold to glide fast)
 */
export function MediaLibraryTicker({
  items,
  statsUrl,
  texts,
}: {
  items: PublicMediaEntry[];
  statsUrl: string;
  texts: MediaCardTexts;
}) {
  const { stats, recordView, toggleLike } = useMediaStats(statsUrl, items);
  const trackRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const touchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fastDirRef = useRef<-1 | 0 | 1>(0);
  const [reduced, setReduced] = useState(false);

  const shouldLoop = items.length >= 2;
  const rendered = shouldLoop ? [...items, ...items] : items;

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || !shouldLoop) return;
    let raf = 0;
    let last = performance.now();
    // Subpixel accumulator so slow speeds stay silky smooth even on 60Hz+ screens
    let carry = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const half = el.scrollWidth / 2;

      if (fastDirRef.current !== 0) {
        el.scrollLeft += fastDirRef.current * 520 * dt;
      } else if (!pausedRef.current && !reduced) {
        carry += 34 * dt; // gentle right-to-left glide (~34 px/s)
        const step = Math.trunc(carry);
        if (step >= 1) {
          el.scrollLeft += step;
          carry -= step;
        }
      }

      if (half > 0) {
        if (el.scrollLeft >= half) el.scrollLeft -= half;
        else if (el.scrollLeft < 0) el.scrollLeft += half;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [shouldLoop, reduced]);

  useEffect(() => {
    return () => {
      if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    };
  }, []);

  const pauseTouch = () => {
    pausedRef.current = true;
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
  };
  const resumeTouchLater = () => {
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    touchTimerRef.current = setTimeout(() => {
      pausedRef.current = false;
    }, 2500);
  };

  const jump = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const half = el.scrollWidth / 2;
    if (dir < 0 && el.scrollLeft < 340 && half > 0) {
      el.scrollLeft += half;
    }
    el.scrollBy({ left: dir * 340, behavior: "smooth" });
  };

  return (
    <div
      className="group/ticker relative"
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
        fastDirRef.current = 0;
      }}
      onFocusCapture={() => {
        pausedRef.current = true;
      }}
      onBlurCapture={() => {
        pausedRef.current = false;
      }}
    >
      {/* Fast-scroll buttons */}
      <button
        type="button"
        aria-label={texts.scrollPrev ?? "เลื่อนซ้าย"}
        title={texts.scrollPrev ?? "เลื่อนซ้าย"}
        onClick={() => jump(-1)}
        onPointerDown={() => {
          fastDirRef.current = -1;
        }}
        onPointerUp={() => {
          fastDirRef.current = 0;
        }}
        onPointerLeave={() => {
          fastDirRef.current = 0;
        }}
        className="absolute left-1.5 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/90 text-zinc-800 shadow-md backdrop-blur transition hover:scale-105 hover:bg-white dark:border-white/15 dark:bg-zinc-900/90 dark:text-zinc-100 dark:hover:bg-zinc-800"
      >
        <AppIcon name="back" className="h-5 w-5" />
      </button>

      <button
        type="button"
        aria-label={texts.scrollNext ?? "เลื่อนขวา"}
        title={texts.scrollNext ?? "เลื่อนขวา"}
        onClick={() => jump(1)}
        onPointerDown={() => {
          fastDirRef.current = 1;
        }}
        onPointerUp={() => {
          fastDirRef.current = 0;
        }}
        onPointerLeave={() => {
          fastDirRef.current = 0;
        }}
        className="absolute right-1.5 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/90 text-zinc-800 shadow-md backdrop-blur transition hover:scale-105 hover:bg-white dark:border-white/15 dark:bg-zinc-900/90 dark:text-zinc-100 dark:hover:bg-zinc-800"
      >
        <AppIcon name="next" className="h-5 w-5" />
      </button>

      <div
        ref={trackRef}
        onTouchStart={pauseTouch}
        onTouchEnd={resumeTouchLater}
        onTouchCancel={resumeTouchLater}
        className="flex gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {rendered.map((item, idx) => (
          <MediaCard
            key={`${item.id}-${idx}`}
            item={item}
            stat={stats[item.id] ?? { views: item.viewCount, likes: item.likeCount, liked: false }}
            texts={texts}
            onOpen={() => recordView(item)}
            onLike={() => void toggleLike(item)}
            compact
          />
        ))}
      </div>
    </div>
  );
}

/** Score how well a query matches a media item (exact > substring > Thai/EN fuzzy similarity). */
function scoreMediaMatch(item: PublicMediaEntry, rawQuery: string, texts: MediaExplorerTexts): number {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 1;
  const kindLabel = MEDIA_KINDS[item.kind].label.toLowerCase();
  const sourceLabel = (item.source === "central" ? texts.sourceCentral : texts.sourceSchool).toLowerCase();
  const title = item.title.toLowerCase();
  const haystack = [
    title,
    (item.summary ?? "").toLowerCase(),
    (item.authorName ?? texts.centralAuthor).toLowerCase(),
    (item.subjectGroup ?? "").toLowerCase(),
    item.gradeLevels.join(" ").toLowerCase(),
    item.tags.join(" ").toLowerCase(),
    kindLabel,
    sourceLabel,
  ].join(" ");

  const tokens = q.split(/\s+/).filter(Boolean);
  let total = 0;

  for (const tok of tokens) {
    if (title.includes(tok)) {
      total += title.startsWith(tok) ? 100 : 70;
      continue;
    }
    if (haystack.includes(tok)) {
      total += 45;
      continue;
    }
    // Fuzzy / similar-word match: bigram overlap + ordered subsequence for typos or Thai/English variants
    if (tok.length >= 2) {
      let biHits = 0;
      const biCount = tok.length - 1;
      for (let i = 0; i < biCount; i++) {
        if (haystack.includes(tok.slice(i, i + 2))) biHits++;
      }
      const biRatio = biHits / biCount;

      let qi = 0;
      for (let i = 0; i < haystack.length && qi < tok.length; i++) {
        if (haystack[i] === tok[qi]) qi++;
      }
      const subseq = qi === tok.length;

      if (subseq || biRatio >= 0.55) {
        total += Math.round(25 * Math.max(biRatio, subseq ? 0.7 : 0));
        continue;
      }
    }
    return 0; // token didn't match at all
  }
  return total;
}

/**
 * Full DataTable-style Media Library Explorer for /{schoolCode}/resources:
 * - Instant live search (exact + similar/fuzzy matching across title, summary, subject, grade, tags)
 * - Kind filter chips, Card / Table view toggle, page-size selector, and automatic pagination
 * - Live view counting & like buttons synced with /{schoolCode}/resources/stats
 */
export function MediaLibraryExplorer({
  items,
  statsUrl,
  texts,
  initialKind = null,
}: {
  items: PublicMediaEntry[];
  statsUrl: string;
  texts: MediaExplorerTexts;
  initialKind?: MediaKindKey | null;
}) {
  const { stats, recordView, toggleLike } = useMediaStats(statsUrl, items);
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<MediaKindKey | null>(initialKind);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [pageSize, setPageSize] = useState(9);
  const [page, setPage] = useState(1);

  const presentKinds = useMemo(() => Array.from(new Set(items.map((it) => it.kind))), [items]);

  const filtered = useMemo(() => {
    const byKind = kindFilter ? items.filter((it) => it.kind === kindFilter) : items;
    if (!query.trim()) return byKind;
    return byKind
      .map((it) => ({ it, score: scoreMediaMatch(it, query, texts) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.it);
  }, [items, kindFilter, query, texts]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + pageSize);
  const from = total === 0 ? 0 : startIdx + 1;
  const to = Math.min(total, startIdx + pageSize);

  const pageNumbers = useMemo(() => {
    const out: (number | "…")[] = [];
    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) out.push(p);
      else if (out[out.length - 1] !== "…") out.push("…");
    }
    return out;
  }, [totalPages, safePage]);

  if (items.length === 0) {
    return <p className="card p-6 text-center text-sm opacity-75">{texts.empty}</p>;
  }

  return (
    <div className="space-y-4">
      {/* DataTable toolbar: live search + view toggle + page size */}
      <div className="card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <AppIcon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={texts.searchPlaceholder}
            aria-label={texts.searchPlaceholder}
            className="w-full rounded-xl border border-black/15 bg-transparent py-2 pl-9 pr-9 text-sm outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 dark:border-white/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setPage(1);
              }}
              aria-label="ล้างคำค้นหา"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 opacity-60 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
            >
              <AppIcon name="close" className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <label className="inline-flex items-center gap-1.5 text-xs opacity-80">
            <span>{texts.perPage}</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-black/15 bg-transparent px-2 py-1.5 text-xs dark:border-white/20 dark:bg-zinc-900"
            >
              {[6, 9, 12, 24].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>

          <div className="inline-flex overflow-hidden rounded-lg border border-black/15 text-xs dark:border-white/20">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-pressed={viewMode === "grid"}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-medium transition-colors ${
                viewMode === "grid" ? "bg-[var(--brand)] text-[var(--brand-fg)]" : "hover:bg-black/5 dark:hover:bg-white/10"
              }`}
            >
              <AppIcon name="grid" className="h-3.5 w-3.5" />
              {texts.viewGrid}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-pressed={viewMode === "table"}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-medium transition-colors ${
                viewMode === "table" ? "bg-[var(--brand)] text-[var(--brand-fg)]" : "hover:bg-black/5 dark:hover:bg-white/10"
              }`}
            >
              <AppIcon name="checklist" className="h-3.5 w-3.5" />
              {texts.viewTable}
            </button>
          </div>
        </div>
      </div>

      {/* Kind filter chips */}
      {presentKinds.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setKindFilter(null);
              setPage(1);
            }}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
              !kindFilter
                ? "border-transparent bg-[var(--brand)] text-[var(--brand-fg)]"
                : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            }`}
          >
            {texts.all}
          </button>
          {presentKinds.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setKindFilter(k);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                kindFilter === k
                  ? "border-transparent bg-[var(--brand)] text-[var(--brand-fg)]"
                  : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              }`}
            >
              <AppIcon name={MEDIA_KINDS[k].icon} className="h-4 w-4" />
              {MEDIA_KINDS[k].label}
            </button>
          ))}
        </div>
      )}

      {/* Results */}
      {pageItems.length === 0 ? (
        <p className="card p-8 text-center text-sm opacity-75">{texts.noResult}</p>
      ) : viewMode === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {pageItems.map((item) => (
            <MediaCard
              key={item.id}
              item={item}
              stat={stats[item.id] ?? { views: item.viewCount, likes: item.likeCount, liked: false }}
              texts={texts}
              onOpen={() => recordView(item)}
              onLike={() => void toggleLike(item)}
            />
          ))}
        </div>
      ) : (
        <>
          {/* Mobile (< md): 2-row list so the Open button is always visible without horizontal scrolling */}
          <div className="card divide-y divide-black/5 overflow-hidden md:hidden dark:divide-white/10">
            {pageItems.map((item) => {
              const kind = MEDIA_KINDS[item.kind];
              const stat = stats[item.id] ?? { views: item.viewCount, likes: item.likeCount, liked: false };
              const authorLabel = fillLabel(texts.byAuthor, {
                author: item.source === "central" ? texts.centralAuthor : (item.authorName ?? texts.centralAuthor),
              });
              return (
                <div key={item.id} className="space-y-2.5 p-3.5">
                  <div className="flex items-start gap-3">
                    {item.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- resized media
                      <img src={item.coverUrl} alt="" className="h-14 w-24 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-14 w-24 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                        <AppIcon name={kind.icon} className="h-6 w-6" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1 text-[11px]">
                        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          <AppIcon name={kind.icon} className="h-3 w-3" />
                          {kind.label}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                          {item.source === "central" ? texts.sourceCentral : texts.sourceSchool}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-sm font-semibold leading-snug">{item.title}</p>
                      {(item.subjectGroup || item.gradeLevels.length > 0) && (
                        <p className="truncate text-[11px] opacity-65">
                          {[item.subjectGroup, item.gradeLevels.join(", ")].filter(Boolean).join(" · ")}
                        </p>
                      )}
                      <p className="inline-flex items-center gap-1 text-[11px] font-medium opacity-75">
                        <AppIcon name="person" className="h-3 w-3 shrink-0" />
                        {authorLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-black/5 pt-2.5 dark:border-white/10">
                    <div className="inline-flex items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 opacity-70" title={texts.views}>
                        <AppIcon name="eye" className="h-4 w-4" />
                        {fmt.format(stat.views)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleLike(item)}
                        aria-pressed={stat.liked}
                        className={`inline-flex h-9 items-center gap-1 rounded-full border px-3 text-xs transition-colors ${
                          stat.liked
                            ? "border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400"
                            : "border-black/15 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          className="h-3.5 w-3.5"
                          fill={stat.liked ? "currentColor" : "none"}
                          stroke="currentColor"
                          strokeWidth={1.9}
                          aria-hidden
                        >
                          <path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.8 5c2 0 3.4 1.1 4.2 2.4h2C13.8 6.1 15.2 5 17.2 5c3.5 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z" />
                        </svg>
                        {fmt.format(stat.likes)}
                      </button>
                    </div>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => recordView(item)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 py-1.5 text-xs font-semibold text-[var(--brand-fg)] hover:opacity-90"
                      >
                        {texts.open}
                        <AppIcon name="external" className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop (md+): full DataTable */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/10 text-xs opacity-70 dark:border-white/10">
                <tr>
                  <th className="px-4 py-3 font-semibold">สื่อการเรียนรู้</th>
                  <th className="px-3 py-3 font-semibold">ชนิด / แหล่งที่มา</th>
                  <th className="px-3 py-3 font-semibold">กลุ่มสาระ / ระดับชั้น</th>
                  <th className="px-3 py-3 text-right font-semibold">{texts.views} / {texts.like}</th>
                  <th className="px-4 py-3 text-right font-semibold">{texts.open}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/10">
                {pageItems.map((item) => {
                  const kind = MEDIA_KINDS[item.kind];
                  const stat = stats[item.id] ?? { views: item.viewCount, likes: item.likeCount, liked: false };
                  return (
                    <tr key={item.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {item.coverUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- resized media
                            <img src={item.coverUrl} alt="" className="h-11 w-16 shrink-0 rounded-md object-cover" />
                          ) : (
                            <span className="flex h-11 w-16 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                              <AppIcon name={kind.icon} className="h-5 w-5" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold leading-snug">{item.title}</p>
                            {item.summary && <p className="line-clamp-1 text-xs opacity-65">{item.summary}</p>}
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium opacity-75">
                              <AppIcon name="person" className="h-3 w-3 shrink-0" />
                              {fillLabel(texts.byAuthor, {
                                author: item.source === "central" ? texts.centralAuthor : (item.authorName ?? texts.centralAuthor),
                              })}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            <AppIcon name={kind.icon} className="h-3 w-3" />
                            {kind.label}
                          </span>
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                            {item.source === "central" ? texts.sourceCentral : texts.sourceSchool}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs opacity-75">
                        <div>{item.subjectGroup ?? "—"}</div>
                        {item.gradeLevels.length > 0 && <div className="opacity-75">{item.gradeLevels.join(", ")}</div>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right text-xs">
                        <div className="inline-flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 opacity-70" title={texts.views}>
                            <AppIcon name="eye" className="h-3.5 w-3.5" />
                            {fmt.format(stat.views)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void toggleLike(item)}
                            aria-pressed={stat.liked}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 transition-colors ${
                              stat.liked
                                ? "border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400"
                                : "border-black/15 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                            }`}
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="h-3.5 w-3.5"
                              fill={stat.liked ? "currentColor" : "none"}
                              stroke="currentColor"
                              strokeWidth={1.9}
                              aria-hidden
                            >
                              <path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.8 5c2 0 3.4 1.1 4.2 2.4h2C13.8 6.1 15.2 5 17.2 5c3.5 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z" />
                            </svg>
                            {fmt.format(stat.likes)}
                          </button>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => recordView(item)}
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--brand)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-fg)] hover:opacity-90"
                          >
                            {texts.open}
                            <AppIcon name="external" className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Pagination bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs sm:text-sm">
        <span className="opacity-75">
          {fillLabel(texts.showing, { from: fmt.format(from), to: fmt.format(to), total: fmt.format(total) })}
        </span>
        {totalPages > 1 && (
          <nav aria-label="เปลี่ยนหน้า" className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-black/15 px-2.5 py-1.5 font-medium transition-colors hover:bg-black/5 disabled:opacity-40 dark:border-white/20 dark:hover:bg-white/10"
            >
              {texts.prev}
            </button>
            {pageNumbers.map((p, idx) =>
              p === "…" ? (
                <span key={`e-${idx}`} className="px-1.5 opacity-50">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  aria-current={p === safePage ? "page" : undefined}
                  className={`min-w-8 rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                    p === safePage
                      ? "border-transparent bg-[var(--brand)] text-[var(--brand-fg)]"
                      : "border-black/15 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  }`}
                >
                  {p}
                </button>
              ),
            )}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-black/15 px-2.5 py-1.5 font-medium transition-colors hover:bg-black/5 disabled:opacity-40 dark:border-white/20 dark:hover:bg-white/10"
            >
              {texts.next}
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
