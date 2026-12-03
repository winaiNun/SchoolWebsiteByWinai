import Link from "next/link";
import { AppIcon } from "@/components/icons/registry";

const fmt = new Intl.NumberFormat("th-TH");

/** Page numbers to show: 1 … 4 5 [6] 7 8 … 20 */
function windowed(page: number, pages: number): (number | "gap")[] {
  const set = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  if (page <= 3) [2, 3, 4].forEach((p) => p <= pages && set.add(p));
  if (page >= pages - 2) [pages - 1, pages - 2, pages - 3].forEach((p) => p >= 1 && set.add(p));
  const list = [...set].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  list.forEach((p, i) => {
    if (i && p - list[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

/**
 * Back-office table footer: "แสดง 1–50 จาก 598", rows-per-page, numbered pages (prev/next only on phones).
 * Plain links — works without JavaScript and keeps every page bookmarkable.
 */
export function TablePager({
  page,
  pages,
  total,
  size,
  sizes = [25, 50, 100],
  hrefFor,
}: {
  page: number;
  pages: number;
  total: number;
  size: number;
  sizes?: number[];
  hrefFor: (page: number, size?: number) => string;
}) {
  const from = total === 0 ? 0 : (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  const cell = "inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm tabular-nums";
  const idle = `${cell} text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800`;
  const off = `${cell} text-zinc-300 dark:text-zinc-700`;
  return (
    <div className="flex flex-col gap-3 border-t border-zinc-100 px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-zinc-600 dark:text-zinc-400">
        <span>
          แสดง <b className="text-zinc-900 dark:text-zinc-100">{fmt.format(from)}–{fmt.format(to)}</b> จาก {fmt.format(total)}
        </span>
        <span className="flex items-center gap-1">
          แถวละ
          {sizes.map((s) =>
            s === size ? (
              <span key={s} className="rounded-md bg-zinc-900 px-2 py-0.5 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
                {s}
              </span>
            ) : (
              <Link key={s} href={hrefFor(1, s)} scroll={false} className="rounded-md px-2 py-0.5 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800">
                {s}
              </Link>
            ),
          )}
        </span>
      </div>
      {pages > 1 && (
        <nav aria-label="เปลี่ยนหน้า" className="flex items-center justify-between gap-1 sm:justify-end">
          {page > 1 ? (
            <Link href={hrefFor(page - 1)} className={idle} aria-label="หน้าก่อน">
              <AppIcon name="back" className="h-4 w-4" />
            </Link>
          ) : (
            <span className={off} aria-hidden>
              <AppIcon name="back" className="h-4 w-4" />
            </span>
          )}
          <span className="px-2 tabular-nums text-zinc-600 sm:hidden dark:text-zinc-400">
            หน้า {page} / {pages}
          </span>
          {windowed(page, pages).map((p, i) =>
            p === "gap" ? (
              <span key={`g${i}`} className="hidden px-1 text-zinc-400 sm:inline">
                …
              </span>
            ) : p === page ? (
              <span key={p} aria-current="page" className={`${cell} hidden bg-blue-700 font-semibold text-white sm:inline-flex dark:bg-blue-600`}>
                {p}
              </span>
            ) : (
              <Link key={p} href={hrefFor(p)} className={`${idle} hidden sm:inline-flex`}>
                {p}
              </Link>
            ),
          )}
          {page < pages ? (
            <Link href={hrefFor(page + 1)} className={idle} aria-label="หน้าถัดไป">
              <AppIcon name="next" className="h-4 w-4" />
            </Link>
          ) : (
            <span className={off} aria-hidden>
              <AppIcon name="next" className="h-4 w-4" />
            </span>
          )}
        </nav>
      )}
    </div>
  );
}
