import Link from "next/link";
import type { CommonTexts } from "@/core/site/label";
import { fillLabel } from "@/core/site/labels";

/** Page numbers to show: always first/last, a window around the current page, gaps as null. */
export function pageWindow(current: number, total: number, radius = 1): (number | null)[] {
  const pages = new Set([1, total]);
  for (let p = current - radius; p <= current + radius; p++) if (p >= 1 && p <= total) pages.add(p);
  const sorted = [...pages].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(p - sorted[i - 1] === 2 ? p - 1 : null);
    out.push(p);
  });
  return out;
}

const base = "flex h-10 min-w-10 items-center justify-center rounded-[var(--radius)] px-3 text-sm font-medium transition-colors";

/**
 * Link-based pagination (works without JavaScript and is crawlable).
 * Mobile shows prev/next with "page x of y"; wider screens add page numbers.
 */
export function Pagination({ page, totalPages, hrefFor, texts }: { page: number; totalPages: number; hrefFor: (page: number) => string; texts: CommonTexts }) {
  if (totalPages <= 1) return null;
  const prev = page > 1 ? hrefFor(page - 1) : null;
  const next = page < totalPages ? hrefFor(page + 1) : null;

  const arrow = (href: string | null, label: string, dir: "prev" | "next") => {
    const content = (
      <>
        {dir === "prev" && <span aria-hidden>‹</span>}
        <span>{label}</span>
        {dir === "next" && <span aria-hidden>›</span>}
      </>
    );
    return href ? (
      <Link href={href} rel={dir} className={`${base} card gap-1.5 hover:bg-[var(--brand)] hover:text-[var(--brand-fg)]`}>
        {content}
      </Link>
    ) : (
      <span aria-disabled className={`${base} card gap-1.5 opacity-40`}>
        {content}
      </span>
    );
  };

  return (
    <nav aria-label="เลือกหน้า" className="mt-8 flex items-center justify-between gap-2 sm:justify-center">
      {arrow(prev, texts.prev, "prev")}

      <span className="text-sm opacity-70 sm:hidden">
        {fillLabel(texts.pageOf, { page, pages: totalPages })}
      </span>

      <ol className="hidden items-center gap-1.5 sm:flex">
        {pageWindow(page, totalPages).map((p, i) =>
          p === null ? (
            <li key={`gap-${i}`} aria-hidden className="px-1 opacity-50">
              …
            </li>
          ) : (
            <li key={p}>
              {p === page ? (
                <span aria-current="page" className={`${base} btn-brand shadow-sm`}>
                  {p}
                </span>
              ) : (
                <Link href={hrefFor(p)} aria-label={`หน้า ${p}`} className={`${base} card hover:bg-[var(--brand)] hover:text-[var(--brand-fg)]`}>
                  {p}
                </Link>
              )}
            </li>
          ),
        )}
      </ol>

      {arrow(next, texts.next, "next")}
    </nav>
  );
}
