"use client";

import { useEffect, useId, useRef, useState } from "react";
import { bangkokParts, daysInMonth, firstWeekday, formatThaiDate, parseBangkokLocal, TH_MONTHS, TH_WEEKDAYS_SHORT, toBE } from "@/core/thai-date";
import { AppIcon } from "@/components/icons/registry";

type Props = {
  /** Hidden input name; value is "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" (Bangkok time) */
  name: string;
  value?: string | null;
  withTime?: boolean;
  placeholder?: string;
  allowClear?: boolean;
  /** Called with the new value (same format as the hidden input) */
  onChange?: (v: string) => void;
  minYear?: number;
  maxYear?: number;
};

const pad = (n: number) => String(n).padStart(2, "0");

/** Thai calendar picker (พ.ศ., Thai month/day names) with optional time. Reusable anywhere. */
export function ThaiDatePicker({ name, value, withTime = false, placeholder = "เลือกวันที่", allowClear = true, onChange, minYear, maxYear }: Props) {
  const now = bangkokParts(new Date());
  const initial = parseBangkokLocal(value ?? "");
  const init = initial ? bangkokParts(initial) : null;

  const [sel, setSel] = useState(init); // selected date/time parts (or null)
  const [view, setView] = useState({ year: init?.year ?? now.year, month: init?.month ?? now.month });
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // Wide default range: back-dated records from 2000 CE (พ.ศ. 2543), plans up to 10 years ahead.
  // Matches what the server accepts; always includes an already-saved year.
  const yearFrom = Math.min(minYear ?? 2000, init?.year ?? Infinity);
  const yearTo = Math.max(maxYear ?? now.year + 10, init?.year ?? -Infinity);
  const clampYear = (y: number) => Math.min(yearTo, Math.max(yearFrom, y));
  const [yearText, setYearText] = useState(String(toBE(init?.year ?? now.year)));

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !rootRef.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const valueOf = (s: typeof sel) =>
    s ? `${s.year}-${pad(s.month + 1)}-${pad(s.day)}${withTime ? `T${pad(s.hour)}:${pad(s.minute)}` : ""}` : "";

  const commit = (s: typeof sel) => {
    setSel(s);
    onChange?.(valueOf(s));
  };

  const pickDay = (day: number) => {
    const next = { year: view.year, month: view.month, day, hour: sel?.hour ?? (withTime ? now.hour : 0), minute: sel?.minute ?? (withTime ? Math.floor(now.minute / 5) * 5 : 0) };
    commit(next);
    if (!withTime) setOpen(false);
  };

  const goTo = (year: number, month: number) => {
    const y = clampYear(year);
    const m = y !== year ? (year < y ? 0 : 11) : month; // stop at the edges of the range
    setView({ year: y, month: m });
    setYearText(String(toBE(y)));
  };
  const shiftMonth = (d: number) => {
    const m = view.month + d;
    goTo(view.year + Math.floor(m / 12), ((m % 12) + 12) % 12);
  };
  const shiftYear = (d: number) => goTo(view.year + d, view.month);
  /** Typed Buddhist-Era year -> view year (accepts 4-digit พ.ศ.; also tolerates ค.ศ.). */
  const applyYearText = () => {
    const n = Number(yearText.trim());
    if (!Number.isInteger(n)) return setYearText(String(toBE(view.year)));
    const ce = n > 2400 ? n - 543 : n;
    goTo(ce, view.month);
  };

  const label = sel ? formatThaiDate(parseBangkokLocal(valueOf(sel))!, { time: withTime }) : placeholder;
  const lead = firstWeekday(view.year, view.month);
  const days = daysInMonth(view.year, view.month);
  const isToday = (d: number) => view.year === now.year && view.month === now.month && d === now.day;
  const isSel = (d: number) => sel && sel.year === view.year && sel.month === view.month && sel.day === d;
  const select = "rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900";
  const navBtn = "flex h-8 w-7 shrink-0 items-center justify-center rounded-md hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800";

  return (
    <div ref={rootRef} className="relative inline-block w-full max-w-xs">
      <input type="hidden" name={name} value={valueOf(sel)} />
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        className={`flex w-full items-center gap-2 rounded-md border border-zinc-300 bg-white px-3 py-2 text-left dark:border-zinc-700 dark:bg-zinc-900 ${sel ? "" : "text-zinc-400"}`}
      >
        <AppIcon name="calendar" className="h-4 w-4 shrink-0 text-zinc-500" />
        <span className="flex-1 truncate">{label}</span>
      </button>

      {open && (
        <div id={panelId} role="dialog" aria-label="เลือกวันที่" className="absolute left-0 top-full z-30 mt-1 w-[20rem] max-w-[calc(100vw-2rem)] rounded-xl border border-zinc-200 bg-white p-3 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <div className="mb-2 flex items-center gap-1">
            <button type="button" onClick={() => shiftYear(-1)} disabled={view.year <= yearFrom} aria-label="ปีก่อน" className={navBtn}>«</button>
            <button type="button" onClick={() => shiftMonth(-1)} disabled={view.year <= yearFrom && view.month === 0} aria-label="เดือนก่อน" className={navBtn}>‹</button>
            <select aria-label="เดือน" value={view.month} onChange={(e) => goTo(view.year, Number(e.target.value))} className={`${select} min-w-0 flex-1`}>
              {TH_MONTHS.map((m, i) => (
                <option key={m} value={i}>{m}</option>
              ))}
            </select>
            <input
              aria-label="ปี พ.ศ."
              inputMode="numeric"
              value={yearText}
              onChange={(e) => setYearText(e.target.value.replace(/[^\d]/g, "").slice(0, 4))}
              onBlur={applyYearText}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyYearText();
                }
                if (e.key === "ArrowUp") { e.preventDefault(); shiftYear(1); }
                if (e.key === "ArrowDown") { e.preventDefault(); shiftYear(-1); }
              }}
              className={`${select} w-16 text-center tabular-nums`}
            />
            <button type="button" onClick={() => shiftMonth(1)} disabled={view.year >= yearTo && view.month === 11} aria-label="เดือนถัดไป" className={navBtn}>›</button>
            <button type="button" onClick={() => shiftYear(1)} disabled={view.year >= yearTo} aria-label="ปีถัดไป" className={navBtn}>»</button>
          </div>
          <p className="mb-1 text-center text-[11px] text-zinc-400">พิมพ์ปี พ.ศ. ได้ ({toBE(yearFrom)}–{toBE(yearTo)}) · « » เลื่อนทีละปี</p>

          <div className="grid grid-cols-7 text-center text-xs text-zinc-500">
            {TH_WEEKDAYS_SHORT.map((w, i) => (
              <span key={w + i} className={`py-1 ${i === 0 ? "text-red-500" : ""}`}>{w}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center text-sm">
            {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
            {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => pickDay(d)}
                aria-pressed={!!isSel(d)}
                className={`h-9 rounded-md transition-colors ${isSel(d) ? "bg-blue-700 font-semibold text-white" : isToday(d) ? "font-semibold text-blue-700 dark:text-blue-400 ring-1 ring-blue-300" : "hover:bg-zinc-100 dark:hover:bg-zinc-800"}`}
              >
                {d}
              </button>
            ))}
          </div>

          {withTime && (
            <div className="mt-3 flex items-center gap-2 border-t border-zinc-200 pt-3 text-sm dark:border-zinc-700">
              <AppIcon name="clock" className="h-4 w-4 text-zinc-500" />
              <span>เวลา</span>
              <select aria-label="ชั่วโมง" disabled={!sel} value={sel?.hour ?? 0} onChange={(e) => sel && commit({ ...sel, hour: Number(e.target.value) })} className={select}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{pad(h)}</option>)}
              </select>
              :
              <select aria-label="นาที" disabled={!sel} value={sel ? sel.minute - (sel.minute % 5) : 0} onChange={(e) => sel && commit({ ...sel, minute: Number(e.target.value) })} className={select}>
                {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => <option key={m} value={m}>{pad(m)}</option>)}
              </select>
              <span>น.</span>
            </div>
          )}

          <div className="mt-3 flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => {
                const n = bangkokParts(new Date());
                goTo(n.year, n.month);
                commit({ ...n, minute: withTime ? Math.floor(n.minute / 5) * 5 : 0, hour: withTime ? n.hour : 0 });
              }}
              className="rounded-md px-2 py-1 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950"
            >
              {withTime ? "ตอนนี้" : "วันนี้"}
            </button>
            <div className="flex gap-1">
              {allowClear && sel && (
                <button type="button" onClick={() => commit(null)} className="rounded-md px-2 py-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">ล้าง</button>
              )}
              <button type="button" onClick={() => setOpen(false)} className="rounded-md bg-blue-700 px-3 py-1 font-medium text-white hover:bg-blue-800">ตกลง</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
