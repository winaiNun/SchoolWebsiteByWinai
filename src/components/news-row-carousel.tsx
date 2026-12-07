"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GridCols } from "@/core/site/layout";

const CARD_WIDTH_CLS: Record<GridCols, string> = {
  2: "w-[82%] sm:w-[48%] lg:w-[calc((100%-1rem)/2)]",
  3: "w-[82%] sm:w-[48%] lg:w-[calc((100%-2rem)/3)]",
  4: "w-[80%] sm:w-[46%] md:w-[31%] lg:w-[calc((100%-3.75rem)/4)]",
  5: "w-[78%] sm:w-[45%] md:w-[30%] lg:w-[calc((100%-5rem)/5)]",
  6: "w-[76%] sm:w-[44%] md:w-[30%] lg:w-[calc((100%-6.25rem)/6)]",
};

/**
 * Single-row horizontal news carousel (used when homeNews.rows === 1).
 * Features Liquid Glass floating SVG chevron controls, soft edge fade masks,
 * native touch swipe with snap points, and a minimal scroll progress bar.
 */
export function NewsRowCarousel({
  cols = 3,
  prevLabel,
  nextLabel,
  items,
}: {
  cols?: GridCols;
  prevLabel: string;
  nextLabel: string;
  items: React.ReactNode[];
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(items.length > 1);
  const [progress, setProgress] = useState(0);

  const syncButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft < maxScroll - 4);
    setProgress(maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollLeft / maxScroll)) : 0);
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(syncButtons);
    window.addEventListener("resize", syncButtons, { passive: true });
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", syncButtons);
    };
  }, [syncButtons, items.length]);

  const scrollByStep = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.85));
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * step, behavior: reduced ? "auto" : "smooth" });
  };

  const widthCls = CARD_WIDTH_CLS[cols] ?? CARD_WIDTH_CLS[3];
  const hasOverflow = canPrev || canNext;
  const glassBtn =
    "group/btn absolute top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-[var(--surface)]/85 text-[var(--foreground)] shadow-[0_8px_24px_-4px_rgba(0,0,0,0.22),inset_0_1px_1px_rgba(255,255,255,0.85)] backdrop-blur-xl transition duration-200 hover:scale-105 hover:border-[var(--brand)] hover:bg-[var(--brand)] hover:text-[var(--brand-fg,#fff)] hover:shadow-[0_10px_28px_-6px_color-mix(in_srgb,var(--brand)_55%,transparent)] active:scale-95 sm:flex dark:border-white/20 dark:bg-zinc-900/80 dark:shadow-[0_8px_24px_-4px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.18)]";

  return (
    <div className="relative">
      <div className="relative">
        {/* Soft left/right edge fade masks when scrollable */}
        {canPrev && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-12 bg-gradient-to-r from-[var(--page)] to-transparent sm:block"
          />
        )}
        {canNext && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-12 bg-gradient-to-l from-[var(--page)] to-transparent sm:block"
          />
        )}

        {/* Left Liquid Glass Arrow */}
        {canPrev && (
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            aria-label={prevLabel}
            className={`${glassBtn} left-1 lg:-left-5`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 transition-transform duration-200 group-hover/btn:-translate-x-0.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
        )}

        {/* Horizontal swipeable track */}
        <div
          ref={trackRef}
          onScroll={syncButtons}
          className={`flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            cols >= 4 ? "lg:gap-5" : ""
          }`}
        >
          {items.map((node, idx) => (
            <div key={idx} className={`flex shrink-0 snap-start flex-col [&>*]:h-full ${widthCls}`}>
              {node}
            </div>
          ))}
        </div>

        {/* Right Liquid Glass Arrow */}
        {canNext && (
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            aria-label={nextLabel}
            className={`${glassBtn} right-1 lg:-right-5`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 transition-transform duration-200 group-hover/btn:translate-x-0.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        )}
      </div>

      {/* Minimal scroll progress indicator */}
      {hasOverflow && (
        <div className="mt-3 flex items-center justify-center gap-3">
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-black/10 dark:bg-white/10" aria-hidden>
            <div
              className="h-full w-1/3 rounded-full bg-[var(--brand)] transition-transform duration-150"
              style={{ transform: `translateX(${(progress * 200).toFixed(1)}%)` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
