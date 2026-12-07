"use client";

import { useEffect, useState } from "react";
import type { ScrollProgressOptions } from "@/core/site/layout";

type Props = {
  options: ScrollProgressOptions;
  backToTopLabel: string;
};

/**
 * Lightweight 60-FPS reading progress indicator + optional circular scroll-to-top ring.
 * Uses passive scroll listener + rAF throttling for zero layout thrash.
 */
export function ScrollProgress({ options, backToTopLabel }: Props) {
  const [pct, setPct] = useState(0);
  const [showTop, setShowTop] = useState(false);

  const showBar = options.style !== "none" && options.style !== "ring-only";
  const showRing = options.style === "ring-only" || (options.style !== "none" && options.showTopButton);

  useEffect(() => {
    if (!showBar && !showRing) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const next = Math.min(100, Math.max(0, (scrollTop / max) * 100));
      setPct(next);
      setShowTop(scrollTop > 240);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [showBar, showRing]);

  if (!showBar && !showRing) return null;

  const r = 18;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  const barBg =
    options.style === "solid"
      ? "bg-[var(--brand)]"
      : "bg-[linear-gradient(90deg,var(--brand),var(--brand-2,var(--brand)))]";

  return (
    <>
      {showBar && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3.5px] bg-transparent"
        >
          <div
            className={`h-full origin-left transition-[width] duration-75 ease-out ${barBg} ${
              options.style === "glow" ? "shadow-[0_0_10px_var(--brand),0_0_18px_var(--brand-2,var(--brand))]" : ""
            }`}
            style={{ width: `${pct.toFixed(1)}%` }}
          />
        </div>
      )}

      {showRing && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label={backToTopLabel}
          title={`${backToTopLabel} (${Math.round(pct)}%)`}
          className={`fixed bottom-5 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-zinc-200/80 bg-white/90 text-zinc-700 shadow-lg backdrop-blur-md transition-all duration-200 hover:scale-105 hover:text-[var(--brand)] dark:border-zinc-700/80 dark:bg-zinc-900/90 dark:text-zinc-200 ${
            showTop ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
          }`}
        >
          <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
            <circle
              cx="22"
              cy="22"
              r={r}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              className="opacity-15"
            />
            <circle
              cx="22"
              cy="22"
              r={r}
              fill="none"
              stroke="var(--brand)"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
            />
          </svg>
          <svg className="relative h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5" />
            <path d="m5 12 7-7 7 7" />
          </svg>
        </button>
      )}
    </>
  );
}
