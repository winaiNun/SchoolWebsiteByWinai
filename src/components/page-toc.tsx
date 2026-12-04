"use client";

import { useEffect, useState } from "react";
import type { TocItem } from "@/core/content/toc";

/**
 * Table of contents of a content page (P5). Highlights the section being read (IntersectionObserver)
 * when `track` is on — used in the side column, where it stays in view while scrolling.
 */
export function PageToc({ items, title, track = false }: { items: TocItem[]; title: string; track?: boolean }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (!track) return;
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => Boolean(e));
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -65% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items, track]);

  return (
    <nav aria-label={title} className="page-toc">
      <p className="page-toc-title">{title}</p>
      <ol>
        {items.map((i) => (
          <li key={i.id} className={i.level === 3 ? "is-sub" : undefined}>
            <a href={`#${encodeURIComponent(i.id)}`} aria-current={active === i.id ? "location" : undefined} onClick={() => track && setActive(i.id)}>
              {i.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
