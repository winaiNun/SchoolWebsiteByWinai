"use client";

import { useMemo, useState } from "react";
import {
  compareOrderNumber,
  formatOrderDate,
  toArabicDigits,
  toThaiDigits,
  type PublicOrderItem,
} from "@/core/orders/meta";

export type OrdersBrowserTexts = {
  searchPlaceholder: string;
  allYears: string;
  allCategories: string;
  sortNewest: string;
  sortOldest: string;
  sortNumber: string;
  colNumber: string;
  colDate: string;
  colTitle: string;
  colCategory: string;
  colDoc: string;
  openDoc: string;
  empty: string;
  noMatch: string;
  totalCount: string;
  noteLabel: string;
  prev: string;
  next: string;
};

const PAGE_SIZE = 15;

export function OrdersBrowser({
  items,
  texts,
  defaultThaiYear,
}: {
  items: PublicOrderItem[];
  texts: OrdersBrowserTexts;
  defaultThaiYear: boolean;
}) {
  const [q, setQ] = useState("");
  const [year, setYear] = useState("ALL");
  const [category, setCategory] = useState("ALL");
  const [sort, setSort] = useState<"newest" | "oldest" | "number">("newest");
  const [page, setPage] = useState(1);

  const years = useMemo(() => [...new Set(items.map((i) => i.orderYear))].sort((a, b) => b - a), [items]);
  const categories = useMemo(() => [...new Set(items.map((i) => i.category))], [items]);

  const filtered = useMemo(() => {
    const term = toArabicDigits(q.trim()).toLowerCase();
    const list = items.filter((i) => {
      if (year !== "ALL" && String(i.orderYear) !== year) return false;
      if (category !== "ALL" && i.category !== category) return false;
      if (!term) return true;
      return (
        toArabicDigits(i.orderNumber).toLowerCase().includes(term) ||
        i.title.toLowerCase().includes(term) ||
        (i.note ?? "").toLowerCase().includes(term) ||
        i.category.toLowerCase().includes(term)
      );
    });

    const sorted = [...list];
    if (sort === "oldest") {
      sorted.sort((a, b) => a.orderDate.localeCompare(b.orderDate));
    } else if (sort === "number") {
      sorted.sort((a, b) => b.orderYear - a.orderYear || compareOrderNumber(b.orderNumber, a.orderNumber));
    } else {
      sorted.sort((a, b) => b.orderDate.localeCompare(a.orderDate) || compareOrderNumber(b.orderNumber, a.orderNumber));
    }
    return sorted;
  }, [items, q, year, category, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (items.length === 0) {
    return <p className="card p-10 text-center text-sm opacity-70">{texts.empty}</p>;
  }

  return (
    <div className="space-y-5">
      {/* Search & Filter Bar */}
      <div className="card p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder={texts.searchPlaceholder}
              className="w-full rounded-xl border border-black/15 bg-transparent px-3.5 py-2 text-sm focus:border-[var(--brand)] focus:outline-none dark:border-white/15"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:col-span-7">
            <select
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setPage(1);
              }}
              aria-label={texts.allYears}
              className="rounded-xl border border-black/15 bg-[var(--surface)] px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none dark:border-white/15"
            >
              <option value="ALL">{texts.allYears}</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {defaultThaiYear ? toThaiDigits(y) : y}
                </option>
              ))}
            </select>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              aria-label={texts.allCategories}
              className="rounded-xl border border-black/15 bg-[var(--surface)] px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none dark:border-white/15"
            >
              <option value="ALL">{texts.allCategories}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as "newest" | "oldest" | "number");
                setPage(1);
              }}
              aria-label={texts.sortNewest}
              className="col-span-2 rounded-xl border border-black/15 bg-[var(--surface)] px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none sm:col-span-1 dark:border-white/15"
            >
              <option value="newest">{texts.sortNewest}</option>
              <option value="oldest">{texts.sortOldest}</option>
              <option value="number">{texts.sortNumber}</option>
            </select>
          </div>
        </div>
        <p className="mt-3 text-xs opacity-65">
          {texts.totalCount.replace("{count}", defaultThaiYear ? toThaiDigits(filtered.length) : String(filtered.length))}
        </p>
      </div>

      {filtered.length === 0 ? (
        <p className="card p-10 text-center text-sm opacity-70">{texts.noMatch}</p>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="card hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-black/10 bg-black/[0.02] text-xs opacity-75 dark:border-white/10 dark:bg-white/[0.03]">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">{texts.colNumber}</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">{texts.colDate}</th>
                    <th className="px-4 py-3 font-semibold">{texts.colTitle}</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">{texts.colCategory}</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">{texts.colDoc}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/10">
                  {pageItems.map((o) => {
                    const displayNum = o.useThaiNumerals ? toThaiDigits(o.orderNumber) : o.orderNumber;
                    const displayDate = formatOrderDate(o.orderDate, o.useThaiNumerals);
                    return (
                      <tr key={o.id} className="align-top transition hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                        <td className="whitespace-nowrap px-4 py-3.5 font-bold text-[var(--brand-text,var(--brand))]">
                          {displayNum}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs opacity-80">{displayDate}</td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium leading-snug">{o.title}</p>
                          {o.note && (
                            <p className="mt-1 text-xs opacity-70">
                              <span className="font-semibold">{texts.noteLabel}:</span> {o.note}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className="inline-block rounded-full bg-black/5 px-2.5 py-0.5 text-xs dark:bg-white/10">
                            {o.category}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <a
                            href={o.docUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-brand inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold shadow-sm"
                          >
                            {texts.openDoc} <span aria-hidden>↗</span>
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Stacked Cards */}
          <ul className="flex flex-col gap-3 md:hidden">
            {pageItems.map((o) => {
              const displayNum = o.useThaiNumerals ? toThaiDigits(o.orderNumber) : o.orderNumber;
              const displayDate = formatOrderDate(o.orderDate, o.useThaiNumerals);
              return (
                <li key={o.id} className="card flex flex-col gap-2.5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="rounded-full bg-[var(--brand)]/10 px-2.5 py-0.5 font-bold text-[var(--brand-text,var(--brand))]">
                      {texts.colNumber} {displayNum}
                    </span>
                    <span className="opacity-70">{displayDate}</span>
                  </div>
                  <p className="font-semibold leading-snug">{o.title}</p>
                  {o.note && (
                    <p className="text-xs opacity-75">
                      <span className="font-semibold">{texts.noteLabel}:</span> {o.note}
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-xs dark:bg-white/10">{o.category}</span>
                    <a
                      href={o.docUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-brand inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                    >
                      {texts.openDoc} <span aria-hidden>↗</span>
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-black/15 px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:border-white/15"
              >
                {texts.prev}
              </button>
              <span className="px-2 text-xs opacity-75">
                {defaultThaiYear ? `${toThaiDigits(safePage)} / ${toThaiDigits(totalPages)}` : `${safePage} / ${totalPages}`}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-black/15 px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:border-white/15"
              >
                {texts.next}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
