"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

export type StaffSpotlightItem = {
  id: string;
  name: string;
  initials: string;
  position: string;
  major: string | null;
  photo: string | null;
  isNew: boolean;
};

/**
 * Studio Profile Spotlight Card (3rd column of StaffStatsSection).
 * Seamless soft top gradient (no hard cut line behind the portrait) + smooth fade transition.
 */
export function StaffSpotlightCard({
  items,
  directoryHref,
  texts,
}: {
  items: StaffSpotlightItem[];
  directoryHref: string;
  texts: { badgeNew: string; badgeRandom: string; shuffle: string; seeDirectory: string };
}) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = items.length;

  const pickNext = useCallback(
    (random: boolean) => {
      if (count <= 1) return;
      setIdx((cur) => {
        if (!random) return (cur + 1) % count;
        let next = Math.floor(Math.random() * count);
        if (next === cur) next = (cur + 1) % count;
        return next;
      });
    },
    [count],
  );

  useEffect(() => {
    if (count <= 1 || paused) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") pickNext(false);
    }, 6500);
    return () => clearInterval(t);
  }, [count, paused, pickNext]);

  if (count === 0) return null;
  const person = items[idx % count];

  return (
    <div
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      className="card relative isolate flex h-full flex-col overflow-hidden p-4 sm:p-5"
    >
      {/* Seamless soft radial/top glow — zero hard line behind the face */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-56 bg-gradient-to-b from-[var(--brand)]/14 via-[var(--brand)]/5 to-transparent"
      />

      {/* Top row: badge + shuffle button */}
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${
            person.isNew
              ? "bg-amber-300 text-amber-950"
              : "bg-[var(--brand)] text-[var(--brand-fg,#fff)]"
          }`}
        >
          <span aria-hidden>{person.isNew ? "★" : "✦"}</span>
          {person.isNew ? texts.badgeNew : texts.badgeRandom}
        </span>

        {count > 1 && (
          <button
            type="button"
            onClick={() => pickNext(true)}
            aria-label={texts.shuffle}
            title={texts.shuffle}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/5 text-sm transition hover:bg-black/10 active:scale-95 dark:bg-white/10 dark:hover:bg-white/20"
          >
            ↻
          </button>
        )}
      </div>

      {/* Smoothly fading portrait + details */}
      <div
        key={`${person.id}-${idx}`}
        className="staff-spotlight-fade mt-4 flex flex-1 flex-col items-center text-center"
      >
        <div className="mb-3.5 h-44 w-44 shrink-0 overflow-hidden rounded-full bg-zinc-100 shadow-lg ring-4 ring-white/90 dark:bg-zinc-800 dark:ring-zinc-800/90">
          {person.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- staff portrait
            <img
              src={person.photo}
              alt={person.name}
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[var(--brand)]/15 text-4xl font-bold text-[var(--brand-text,var(--brand))]">
              {person.initials}
            </div>
          )}
        </div>

        <p className="w-full truncate text-lg font-bold leading-snug">{person.name}</p>
        <p className="mt-0.5 w-full truncate text-sm opacity-80">{person.position}</p>
        {person.major && (
          <span className="mt-2 inline-block max-w-full truncate rounded-full bg-black/5 px-3 py-0.5 text-xs opacity-75 dark:bg-white/10">
            {person.major}
          </span>
        )}
      </div>

      <div className="mt-4 text-center">
        <Link
          href={directoryHref}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-text,var(--brand))] hover:underline"
        >
          {texts.seeDirectory} <span aria-hidden>→</span>
        </Link>
      </div>
    </div>
  );
}
