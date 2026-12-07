"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { bangkokTodayIso } from "@/core/site/layout";
import {
  isPopupScheduledNow,
  parseYoutubeUrl,
  POPUP_ASPECT_RATIOS,
  type PublicPopupItem,
} from "@/core/popups/meta";

type Props = {
  schoolCode: string;
  items: PublicPopupItem[];
  texts: {
    close: string;
    hideToday: string;
    districtBadge: string;
    openLink: string;
    prev: string;
    next: string;
  };
};

export function WelcomePopupModal({ schoolCode, items, texts }: Props) {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [playYt, setPlayYt] = useState(false);

  const visibleItems = useMemo(() => {
    const today = bangkokTodayIso();
    return items.filter((it) => isPopupScheduledNow(it.startsAt, it.endsAt, today));
  }, [items]);

  const storageDailyKey = `welcome_popup_daily_${schoolCode}_${bangkokTodayIso()}`;
  const storageSessionKey = `welcome_popup_session_${schoolCode}`;

  useEffect(() => {
    if (!visibleItems.length) return;
    const primaryFreq = visibleItems[0].frequency;
    try {
      if (primaryFreq === "daily" && localStorage.getItem(storageDailyKey) === "1") return;
      if (primaryFreq === "session" && sessionStorage.getItem(storageSessionKey) === "1") return;
    } catch {
      // storage blocked in private mode
    }
    const timer = window.setTimeout(() => setOpen(true), 450);
    return () => window.clearTimeout(timer);
  }, [visibleItems, storageDailyKey, storageSessionKey]);

  const currentItem = visibleItems.length ? visibleItems[idx % visibleItems.length] : null;

  const closeNormal = useCallback(() => {
    try {
      if (currentItem?.frequency === "session") sessionStorage.setItem(storageSessionKey, "1");
      if (currentItem?.frequency === "daily") localStorage.setItem(storageDailyKey, "1");
    } catch {
      // ignore
    }
    setOpen(false);
  }, [currentItem, storageDailyKey, storageSessionKey]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeNormal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeNormal]);

  if (!open || !currentItem) return null;

  const item = currentItem;
  const ratio = POPUP_ASPECT_RATIOS[item.aspectRatio] ?? POPUP_ASPECT_RATIOS["4:5"];
  const yt = item.mediaKind === "YOUTUBE" ? parseYoutubeUrl(item.youtubeUrl) : null;

  const hideToday = () => {
    try {
      localStorage.setItem(storageDailyKey, "1");
      sessionStorage.setItem(storageSessionKey, "1");
    } catch {
      // ignore
    }
    setOpen(false);
  };

  const go = (delta: number) => {
    setPlayYt(false);
    setIdx((prev) => (prev + delta + visibleItems.length) % visibleItems.length);
  };

  const isTall = item.aspectRatio === "9:16" || item.aspectRatio === "4:5";

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeNormal();
      }}
    >
      <div
        className={`relative flex w-full flex-col overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 ${ratio.maxWidth} max-h-[92dvh]`}
      >
        {/* Top bar: close button + optional district badge */}
        <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-2">
          {item.fromDistrict && (
            <span className="rounded-full bg-indigo-600/90 px-2.5 py-1 text-[11px] font-semibold text-white shadow backdrop-blur">
              {texts.districtBadge}
            </span>
          )}
          <button
            type="button"
            onClick={closeNormal}
            aria-label={texts.close}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white shadow-md backdrop-blur transition hover:scale-105 hover:bg-black/85"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Media area */}
        <div
          className={`relative w-full overflow-hidden bg-zinc-950 ${ratio.css} ${
            isTall ? "max-h-[72dvh]" : "max-h-[75dvh]"
          }`}
        >
          {item.mediaKind === "IMAGE" && item.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- school uploaded popup poster
            <img
              src={item.imageUrl}
              alt={item.title}
              className={`h-full w-full ${item.aspectRatio === "auto" ? "max-h-[72dvh] object-contain" : "object-cover"}`}
            />
          )}

          {item.mediaKind === "VIDEO" && item.videoUrl && (
            <video
              src={item.videoUrl}
              poster={item.imageUrl ?? undefined}
              autoPlay
              muted
              loop
              playsInline
              controls
              className="h-full w-full object-cover"
            />
          )}

          {item.mediaKind === "YOUTUBE" && yt && (
            playYt ? (
              <iframe
                src={`https://www.youtube.com/embed/${yt.id}?autoplay=1&rel=0&playsinline=1`}
                title={item.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            ) : (
              <button
                type="button"
                onClick={() => setPlayYt(true)}
                className="group relative flex h-full w-full items-center justify-center bg-zinc-950"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- YouTube lite thumbnail */}
                <img
                  src={item.imageUrl || `https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg`}
                  alt={item.title}
                  className="h-full w-full object-cover opacity-90 transition group-hover:scale-[1.02] group-hover:opacity-100"
                />
                <span className="absolute flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white shadow-xl ring-4 ring-white/30 transition group-hover:scale-110">
                  <svg className="ml-1 h-7 w-7 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
              </button>
            )
          )}

          {/* Multi-slide arrows */}
          {visibleItems.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label={texts.prev}
                className="absolute left-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/80"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label={texts.next}
                className="absolute right-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/80"
              >
                ›
              </button>
            </>
          )}
        </div>

        {/* Footer controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">{item.title}</p>
            {visibleItems.length > 1 && (
              <div className="mt-1 flex items-center gap-1.5">
                {visibleItems.map((v, i) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setPlayYt(false);
                      setIdx(i);
                    }}
                    aria-label={`${i + 1}`}
                    className={`h-1.5 rounded-full transition-all ${
                      i === idx % visibleItems.length ? "w-5 bg-[var(--brand)]" : "w-1.5 bg-zinc-300 dark:bg-zinc-600"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {item.linkUrl && (
              <a
                href={item.linkUrl}
                target={item.linkUrl.startsWith("http") ? "_blank" : undefined}
                rel={item.linkUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                onClick={closeNormal}
                className="rounded-lg bg-[var(--brand)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-fg,#fff)] shadow-sm transition hover:opacity-90"
              >
                {item.linkLabel || texts.openLink}
              </a>
            )}
            <button
              type="button"
              onClick={hideToday}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {texts.hideToday}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
