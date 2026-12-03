"use client";

import { useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/icons/registry";

type Option = { value: string; label: string };

/** Filters that apply as you choose/type (URL stays bookmarkable). Search waits 300 ms after the last key. */
export function StudentFilters({
  years,
  classes,
  statuses,
  value,
}: {
  years: Option[];
  classes: Option[];
  statuses: Option[];
  value: { year: string; class: string; status: string; q: string };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(value.q);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // keep the box in sync when the URL changes elsewhere (back button) — adjust during render, no effect
  const [seenQ, setSeenQ] = useState(value.q);
  if (seenQ !== value.q) {
    setSeenQ(value.q);
    setQ(value.q);
  }

  function apply(patch: Record<string, string>) {
    const u = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) u.set(k, v);
      else u.delete(k);
    }
    u.delete("page"); // new filter → first page
    u.delete("imported");
    if (patch.year !== undefined) u.delete("class"); // rooms belong to a year
    start(() => router.replace(`${pathname}?${u}`, { scroll: false }));
  }

  function onType(v: string) {
    setQ(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => apply({ q: v.trim() }), 300);
  }

  const box = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";
  const filtered = value.class || (value.status && value.status !== "ACTIVE") || value.q;
  return (
    <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-200 bg-white p-3 sm:grid-cols-4 lg:grid-cols-[8rem_10rem_10rem_1fr_auto] dark:border-zinc-800 dark:bg-zinc-900">
      <label className="flex flex-col gap-1 text-xs text-zinc-500">
        ปีการศึกษา
        <select value={value.year} onChange={(e) => apply({ year: e.target.value })} className={box}>
          {years.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-zinc-500">
        ห้อง
        <select value={value.class} onChange={(e) => apply({ class: e.target.value })} className={box}>
          <option value="">ทุกห้อง</option>
          {classes.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-zinc-500">
        สถานะ
        <select value={value.status} onChange={(e) => apply({ status: e.target.value })} className={box}>
          {statuses.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="col-span-2 flex flex-col gap-1 text-xs text-zinc-500 sm:col-span-1 lg:col-span-1">
        ค้นหา
        <span className="relative">
          <AppIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => onType(e.target.value)}
            placeholder="พิมพ์ชื่อ นามสกุล หรือเลขประจำตัว"
            className={`${box} pl-9`}
            aria-busy={pending}
          />
          {pending && <span className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" aria-hidden />}
        </span>
      </label>
      <div className="col-span-2 flex items-end sm:col-span-4 lg:col-span-1">
        {filtered ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              apply({ class: "", status: "", q: "" });
            }}
            className="inline-flex w-full items-center justify-center gap-1 rounded-lg px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 lg:w-auto dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <AppIcon name="close" className="h-4 w-4" /> ล้างตัวกรอง
          </button>
        ) : null}
      </div>
    </div>
  );
}
