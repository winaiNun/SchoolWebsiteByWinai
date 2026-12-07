"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FAQ_DEFAULT_CATEGORIES, type PublicFaqItem } from "@/core/faq/meta";

export type FaqBoardTexts = {
  searchPlaceholder: string;
  allCategories: string;
  empty: string;
  noResult: string;
  districtBadge: string;
  pinnedBadge: string;
  askButton: string;
  askTitle: string;
  askHint: string;
  namePlaceholder: string;
  questionPlaceholder: string;
  submitButton: string;
  submitting: string;
  submittedOk: string;
  seeAll: string;
};

type Props = {
  schoolCode: string;
  items: PublicFaqItem[];
  texts: FaqBoardTexts;
  /** Compact mode for homepage section (shows top N items + link to full /faq page) */
  compact?: boolean;
};

export function FaqBoard({ schoolCode, items, texts, compact = false }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("ALL");
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);
  const [showAsk, setShowAsk] = useState(false);

  // Visitor question form state
  const [askName, setAskName] = useState("");
  const [askCat, setAskCat] = useState<string>(FAQ_DEFAULT_CATEGORIES[0]);
  const [askQ, setAskQ] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [sending, setSending] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [askSuccess, setAskSuccess] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) if (it.category) set.add(it.category);
    return Array.from(set);
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((it) => {
      if (category !== "ALL" && it.category !== category) return false;
      if (!q) return true;
      return (
        it.question.toLowerCase().includes(q) ||
        it.answer.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q)
      );
    });
    return compact ? list.slice(0, 6) : list;
  }, [items, category, query, compact]);

  async function handleAskSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAskError(null);
    setSending(true);
    try {
      const res = await fetch(`/${schoolCode}/faq/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          askedByName: askName,
          category: askCat,
          question: askQ,
          website: honeypot,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || data.error) {
        setAskError(data.error || "ส่งคำถามไม่สำเร็จ กรุณาลองใหม่");
      } else {
        setAskSuccess(true);
        setAskQ("");
        setAskName("");
      }
    } catch {
      setAskError("เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Top toolbar: search + ask button */}
      {!compact && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={texts.searchPlaceholder}
              className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm shadow-sm focus:border-[var(--brand)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAsk((v) => !v);
              setAskSuccess(false);
              setAskError(null);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-fg,#fff)] shadow-sm transition hover:opacity-90"
          >
            <span>+ {texts.askButton}</span>
          </button>
        </div>
      )}

      {/* Category pills */}
      {!compact && categories.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory("ALL")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              category === "ALL"
                ? "bg-[var(--brand)] text-[var(--brand-fg,#fff)] shadow-sm"
                : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            {texts.allCategories} ({items.length})
          </button>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                category === c
                  ? "bg-[var(--brand)] text-[var(--brand-fg,#fff)] shadow-sm"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {/* Visitor question submission box (moderated) */}
      {showAsk && (
        <form
          onSubmit={handleAskSubmit}
          className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 shadow-sm sm:p-5 dark:border-zinc-700 dark:bg-zinc-900/80"
        >
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">{texts.askTitle}</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{texts.askHint}</p>
          </div>

          {askSuccess ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              {texts.submittedOk}
            </div>
          ) : (
            <>
              {/* Honeypot field hidden from humans */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={askName}
                  onChange={(e) => setAskName(e.target.value)}
                  maxLength={80}
                  placeholder={texts.namePlaceholder}
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
                <select
                  value={askCat}
                  onChange={(e) => setAskCat(e.target.value)}
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                >
                  {FAQ_DEFAULT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <textarea
                required
                minLength={8}
                maxLength={300}
                rows={3}
                value={askQ}
                onChange={(e) => setAskQ(e.target.value)}
                placeholder={texts.questionPlaceholder}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={sending}
                  className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-fg,#fff)] hover:opacity-90 disabled:opacity-60"
                >
                  {sending ? texts.submitting : texts.submitButton}
                </button>
                {askError && <p className="text-sm text-red-600 dark:text-red-400">{askError}</p>}
              </div>
            </>
          )}
        </form>
      )}

      {/* FAQ Accordion List */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          {texts.empty}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          {texts.noResult}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filtered.map((it) => {
            const isOpen = openId === it.id;
            return (
              <div
                key={it.id}
                className={`overflow-hidden rounded-2xl border transition-colors ${
                  isOpen
                    ? "border-[var(--brand)]/50 bg-white shadow-sm dark:border-[var(--brand)]/50 dark:bg-zinc-900"
                    : "border-zinc-200 bg-white/90 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : it.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {it.category}
                      </span>
                      {it.pinned && (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          {texts.pinnedBadge}
                        </span>
                      )}
                      {it.fromDistrict && (
                        <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {texts.districtBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold leading-snug text-zinc-900 sm:text-base dark:text-zinc-100">
                      {it.question}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 transition-transform duration-200 dark:border-zinc-700 dark:text-zinc-400 ${
                      isOpen ? "rotate-180 border-[var(--brand)]/40 text-[var(--brand)]" : ""
                    }`}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </span>
                </button>
                {isOpen && (
                  <div className="border-t border-zinc-100 bg-zinc-50/60 px-4 py-3.5 text-sm leading-relaxed whitespace-pre-line text-zinc-700 sm:px-5 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-300">
                    {it.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setShowAsk((v) => !v);
              setAskSuccess(false);
            }}
            className="text-xs font-semibold text-[var(--brand-text,var(--brand))] hover:underline"
          >
            + {texts.askButton}
          </button>
          <Link
            href={`/${schoolCode}/faq`}
            className="text-xs font-semibold text-[var(--brand-text,var(--brand))] hover:underline"
          >
            {texts.seeAll} →
          </Link>
        </div>
      )}
    </div>
  );
}
