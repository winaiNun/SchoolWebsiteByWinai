"use client";

import { useEffect, useState } from "react";
import type { NewsStatLabels } from "@/core/site/label";

type Stats = { views: number; likes: number; liked: boolean };
const fmt = new Intl.NumberFormat("th-TH");

// One in-flight "count a view" request per post, shared by every mount
// (React runs effects twice in development; the second run must wait for the first).
const viewRequests = new Map<string, Promise<unknown>>();

function countViewOnce(statsUrl: string, postId: string) {
  const pending = viewRequests.get(postId);
  if (pending) return pending;
  const key = `viewed:${postId}`;
  let seen = false;
  try {
    seen = sessionStorage.getItem(key) === "1";
    if (!seen) sessionStorage.setItem(key, "1");
  } catch {
    // storage blocked: still count, just without de-duplication across reloads
  }
  const req = seen
    ? Promise.resolve()
    : fetch(statsUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "view" }) }).catch(() => {});
  viewRequests.set(postId, req);
  return req;
}

/** View counter + like button. Counts one view per post per browser session. */
export function PostStats({ statsUrl, postId, initial, labels }: { statsUrl: string; postId: string; initial: { views: number; likes: number }; labels: NewsStatLabels }) {
  const [stats, setStats] = useState<Stats>({ ...initial, liked: false });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await countViewOnce(statsUrl, postId);
      const res = await fetch(statsUrl, { cache: "no-store" }).catch(() => null);
      if (res?.ok && !cancelled) setStats(await res.json());
    })();
    return () => {
      cancelled = true;
    };
  }, [statsUrl, postId]);

  async function toggleLike() {
    if (busy) return;
    setBusy(true);
    const flip = (s: Stats) => ({ ...s, liked: !s.liked, likes: s.likes + (s.liked ? -1 : 1) });
    setStats(flip); // optimistic
    const res = await fetch(statsUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "like" }) }).catch(() => null);
    if (res?.ok) setStats(await res.json());
    else setStats(flip); // roll back
    setBusy(false);
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="flex items-center gap-1.5 px-2 py-1.5 opacity-70" title={labels.views}>
        <span className="sr-only">{labels.views}</span>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        {fmt.format(stats.views)}
      </span>
      <button
        type="button"
        onClick={toggleLike}
        aria-pressed={stats.liked}
        aria-label={`${stats.liked ? labels.liked : labels.like} ${fmt.format(stats.likes)}`}
        title={stats.liked ? labels.liked : labels.like}
        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition-colors ${
          stats.liked
            ? "border-rose-500 bg-rose-50 text-rose-600 dark:text-rose-400 dark:bg-rose-950"
            : "border-black/15 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
        }`}
      >
        <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${stats.liked ? "scale-110" : ""}`} fill={stats.liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8} aria-hidden>
          <path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.8 5c2 0 3.4 1.1 4.2 2.4h2C13.8 6.1 15.2 5 17.2 5c3.5 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z" />
        </svg>
        {fmt.format(stats.likes)}
      </button>
    </div>
  );
}
