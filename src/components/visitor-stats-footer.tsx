"use client";

import { useEffect } from "react";
import { AppIcon } from "@/components/icons/registry";
import type { VisitorStatsPosition, VisitorStatsStyle } from "@/core/site/layout";

export type VisitorStatsTexts = {
  title: string;
  today: string;
  month: string;
  total: string;
  since: string;
};

type Props = {
  schoolCode: string;
  style: VisitorStatsStyle;
  position: VisitorStatsPosition;
  counts: { today: number; month: number; total: number };
  texts: VisitorStatsTexts;
  preview?: boolean;
};

const fmt = new Intl.NumberFormat("th-TH");

/**
 * Modern Footer Visitor Stats widget — 4 luxury visual styles × 3 footer positions.
 * Also fires a lightweight, PDPA-safe POST beacon once per page load (skipped in preview mode).
 */
export function VisitorStatsFooter({ schoolCode, style, position, counts, texts, preview = false }: Props) {
  useEffect(() => {
    if (preview) return;
    const key = `visit_ping_${schoolCode}`;
    const last = Number(sessionStorage.getItem(key) || "0");
    if (Date.now() - last < 30_000) return;
    sessionStorage.setItem(key, String(Date.now()));
    fetch(`/${schoolCode}/visit`, { method: "POST", keepalive: true }).catch(() => {});
  }, [schoolCode, preview]);

  const metrics = [
    { key: "today", label: texts.today, value: fmt.format(counts.today), icon: "sun" as const },
    { key: "month", label: texts.month, value: fmt.format(counts.month), icon: "calendar" as const },
    { key: "total", label: texts.total, value: fmt.format(counts.total), icon: "stats" as const },
  ];

  // Compact bottom bar layout when placed alongside copyright
  if (position === "bottom") {
    return (
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-white/85">
        {metrics.map((m) => (
          <span
            key={m.key}
            className={
              style === "led"
                ? "inline-flex items-center gap-1.5 rounded-md border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 font-mono"
                : style === "glass" || style === "cards"
                  ? "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 backdrop-blur-sm"
                  : "inline-flex items-center gap-1"
            }
          >
            <span className="opacity-75">{m.label}</span>
            <strong className="font-bold tabular-nums text-white">{m.value}</strong>
          </span>
        ))}
        <span className="opacity-65">· {texts.since}</span>
      </div>
    );
  }

  // Style 3: Minimal editorial inline bar (centered together)
  if (style === "minimal") {
    return (
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-y border-white/15 py-3.5 text-center text-sm text-white/90">
        <div className="flex flex-wrap items-center justify-center gap-2 font-semibold text-white">
          <AppIcon name="stats" className="h-4 w-4 opacity-80" />
          <span>{texts.title}</span>
          <span className="text-xs font-normal opacity-65">({texts.since})</span>
        </div>
        <span className="hidden h-4 w-px bg-white/20 md:inline-block" aria-hidden />
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5">
          {metrics.map((m, idx) => (
            <div key={m.key} className="flex items-baseline gap-1.5">
              {idx > 0 && <span className="mr-3 hidden opacity-30 sm:inline">|</span>}
              <span className="text-xs opacity-70">{m.label}</span>
              <span className="text-base font-bold tabular-nums text-white">{m.value}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Style 2: 3 Luxury Mini Metric Cards (centered compact container)
  if (style === "cards") {
    return (
      <div className="mx-auto max-w-2xl space-y-2.5">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-white/80">
          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
            <AppIcon name="stats" className="h-4 w-4" />
            {texts.title}
          </span>
          <span className="opacity-70">({texts.since})</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          {metrics.map((m) => (
            <div
              key={m.key}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-white/15 bg-white/10 px-3 py-3 text-center backdrop-blur-md transition-colors hover:bg-white/15 sm:flex-row sm:gap-3 sm:px-4"
            >
              <div className="flex items-center gap-2">
                <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white sm:flex">
                  <AppIcon name={m.icon} className="h-4 w-4" />
                </span>
                <span className="text-xs text-white/75 sm:text-sm">{m.label}</span>
              </div>
              <span className="text-lg font-extrabold tracking-tight tabular-nums text-white sm:text-2xl">{m.value}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Style 4: Luminous Digital Counter (centered together)
  if (style === "led") {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center justify-center gap-x-6 gap-y-3 rounded-2xl border border-sky-400/25 bg-gradient-to-r from-slate-950/75 via-slate-900/70 to-slate-950/75 px-5 py-3.5 shadow-[0_0_24px_-8px_rgba(56,189,248,0.45)] backdrop-blur-md sm:flex-row">
        <div className="text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-sky-300 uppercase">
            <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" aria-hidden />
            {texts.title}
          </div>
          <div className="mt-0.5 text-[11px] text-white/60">{texts.since}</div>
        </div>
        <div className="grid w-full grid-cols-3 gap-2 sm:w-auto sm:gap-3">
          {metrics.map((m) => (
            <div
              key={m.key}
              className="rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-2 text-center shadow-inner"
            >
              <div className="text-[10px] text-sky-200/80">{m.label}</div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-white drop-shadow-[0_0_8px_rgba(56,189,248,0.5)] sm:text-lg">
                {m.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Style 1 (default): Frosted Glass Pill Bar (centered together)
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center gap-x-6 gap-y-3 rounded-2xl border border-white/15 bg-white/10 px-5 py-3.5 backdrop-blur-md sm:flex-row">
      <div className="flex items-center gap-2.5 text-center sm:text-left">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white">
          <AppIcon name="stats" className="h-4 w-4" />
        </span>
        <div>
          <div className="text-sm font-semibold text-white">{texts.title}</div>
          <div className="text-xs text-white/65">{texts.since}</div>
        </div>
      </div>
      <div className="grid w-full grid-cols-3 divide-x divide-white/15 sm:w-auto">
        {metrics.map((m) => (
          <div key={m.key} className="px-3 text-center sm:px-5">
            <div className="text-[11px] text-white/70">{m.label}</div>
            <div className="mt-0.5 text-base font-bold tabular-nums text-white sm:text-xl">{m.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
