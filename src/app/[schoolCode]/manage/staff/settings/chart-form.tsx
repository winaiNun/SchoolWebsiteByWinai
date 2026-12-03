"use client";

import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { AppIcon } from "@/components/icons/registry";
import { CHART_TIERS, MAX_COLUMNS, type ChartRow } from "@/core/staff/meta";
import type { StaffState } from "../actions";

/** Rows of the org chart: order (up/down), on/off, and how many cards per row. */
export function ChartForm({ action, initial, counts }: { action: (p: StaffState, f: FormData) => Promise<StaffState>; initial: ChartRow[]; counts: Record<string, number> }) {
  const [state, run, pending] = useActionState(action, {});
  const [rows, setRows] = useState(initial);
  const move = (i: number, d: number) =>
    setRows((r) => {
      const n = [...r];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  const btn = "flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800";

  return (
    <form onSubmit={submitWithoutReset(run)} className="flex flex-col gap-3">
      <ol className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <li key={r.tier} className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 ${r.enabled ? "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" : "border-dashed border-zinc-300 opacity-70 dark:border-zinc-700"}`}>
            <input type="hidden" name="tier" value={r.tier} />
            <span className="flex gap-0.5">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={btn} aria-label="เลื่อนขึ้น">
                <AppIcon name="chevron" className="h-4 w-4 -rotate-90" />
              </button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === rows.length - 1} className={btn} aria-label="เลื่อนลง">
                <AppIcon name="chevron" className="h-4 w-4 rotate-90" />
              </button>
            </span>
            <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
              <input type="checkbox" name={`on_${r.tier}`} checked={r.enabled} onChange={(e) => setRows((x) => x.map((y) => (y.tier === r.tier ? { ...y, enabled: e.target.checked } : y)))} className="h-4 w-4" />
              แถว {i + 1}: {CHART_TIERS[r.tier].admin}
              <span className="text-xs font-normal text-zinc-500">({counts[r.tier] ?? 0} คน)</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              คอลัมน์ต่อแถว
              <select
                name={`cols_${r.tier}`}
                value={r.columns}
                onChange={(e) => setRows((x) => x.map((y) => (y.tier === r.tier ? { ...y, columns: Number(e.target.value) } : y)))}
                className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                {Array.from({ length: MAX_COLUMNS }, (_, n) => n + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <span aria-hidden className="hidden w-28 gap-0.5 sm:flex">
              {Array.from({ length: r.columns }, (_, n) => (
                <span key={n} className="h-4 flex-1 rounded-sm bg-blue-200 dark:bg-blue-900" />
              ))}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-zinc-500">บนมือถือจะลดเหลือ 1–2 คอลัมน์อัตโนมัติ · ชื่อแถวบนเว็บแก้ได้ที่เมนู “ข้อความและสีหัวข้อ” กลุ่ม “บุคลากร”</p>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          <AppIcon name="check" className="h-4 w-4" /> {pending ? "กำลังบันทึก…" : "บันทึกผังโครงสร้าง"}
        </button>
        {state.ok && <span role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{state.ok}</span>}
      </div>
    </form>
  );
}
