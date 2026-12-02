"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppIcon } from "@/components/icons/registry";

/**
 * Live news search: results update while typing (debounced), no submit button.
 * State lives in the URL (?q=&in=&sort=) so results are shareable and the back button works.
 */
export type NewsFilterTexts = { placeholder: string; searchAll: string; searchTitle: string; sortNew: string; sortOld: string; sortPopular: string };

export function NewsFilters({ q, titleOnly, sort, texts }: { q: string; titleOnly: boolean; sort: string; texts: NewsFilterTexts }) {
  const router = useRouter();
  const pathname = usePathname();
  const [text, setText] = useState(q);
  const [inTitle, setInTitle] = useState(titleOnly);
  const [order, setOrder] = useState(sort);
  const [pending, start] = useTransition();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      const p = new URLSearchParams();
      if (text.trim()) p.set("q", text.trim());
      if (inTitle) p.set("in", "title");
      if (order !== "new") p.set("sort", order);
      const qs = p.toString();
      start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    }, 300);
    return () => clearTimeout(t);
  }, [text, inTitle, order, pathname, router]);

  const field = "rounded-[var(--radius)] border border-black/15 bg-[var(--surface)] px-3 py-2 text-sm dark:border-white/15";

  return (
    <div role="search" className="card mb-6 flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
      <label className="relative flex-1">
        <span className="sr-only">ค้นหาข่าว</span>
        <AppIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={texts.placeholder}
          className={`${field} w-full pl-9 pr-9 text-base`}
          autoComplete="off"
        />
        {pending && <span aria-live="polite" className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-current border-t-transparent opacity-50" />}
      </label>
      <div className="flex gap-2">
        <select value={inTitle ? "title" : "all"} onChange={(e) => setInTitle(e.target.value === "title")} className={field} aria-label="ค้นใน">
          <option value="all">{texts.searchAll}</option>
          <option value="title">{texts.searchTitle}</option>
        </select>
        <select value={order} onChange={(e) => setOrder(e.target.value)} className={field} aria-label="เรียงตาม">
          <option value="new">{texts.sortNew}</option>
          <option value="old">{texts.sortOld}</option>
          <option value="popular">{texts.sortPopular}</option>
        </select>
      </div>
    </div>
  );
}
