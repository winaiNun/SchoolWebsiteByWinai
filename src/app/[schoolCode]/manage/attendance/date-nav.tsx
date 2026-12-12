"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays } from "@/core/attendance/daily-codes";

/** ‹ date › picker for the daily dashboard (no future dates). */
export function DateNav({ base, iso, today, label }: { base: string; iso: string; today: string; label: string }) {
  const router = useRouter();
  const btn = "rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={`${base}?date=${addDays(iso, -1)}`} className={btn} aria-label="วันก่อนหน้า">
        ‹
      </Link>
      <input
        type="date"
        value={iso}
        max={today}
        onChange={(e) => e.target.value && router.push(`${base}?date=${e.target.value}`)}
        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
      />
      {iso < today ? (
        <Link href={`${base}?date=${addDays(iso, 1)}`} className={btn} aria-label="วันถัดไป">
          ›
        </Link>
      ) : (
        <span className={`${btn} opacity-40`} aria-hidden>
          ›
        </span>
      )}
      {iso !== today && (
        <Link href={base} className="text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400">
          วันนี้
        </Link>
      )}
      <span className="font-semibold">{label}</span>
    </div>
  );
}
