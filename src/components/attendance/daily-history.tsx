import { DAILY_CODES, countCodes, dailyMeta, attendancePct, dateValue, isoWeekday } from "@/core/attendance/daily-codes";

/**
 * Month-by-month daily (line-up) attendance of one student, from the compact month strings.
 * Server component; `months` = [firstDayIso, 31-char string | undefined][] newest first.
 */
export function DailyHistory({ months, schoolDays }: { months: [string, string | undefined][]; schoolDays: number[] }) {
  const all = months.map(([, d]) => (d ?? "").trimEnd()).join("");
  const total = countCodes(all);
  const pct = attendancePct(total);
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <span>
          มาเรียน <b className="tabular-nums">{pct === null ? "–" : `${pct}%`}</b>
        </span>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          ขาด {total.absent} · สาย {total.late} · ลา {total.leave} · ป่วย {total.sick} (จาก {total.total} วันที่เช็ค)
        </span>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {months.map(([m, days]) => {
          const y = Number(m.slice(0, 4));
          const mo = Number(m.slice(5, 7));
          const len = new Date(Date.UTC(y, mo, 0)).getUTCDate();
          return (
            <div key={m} className="flex items-center gap-2">
              <span className="w-16 shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
                {dateValue(m).toLocaleDateString("th-TH", { month: "short", year: "2-digit", timeZone: "UTC" })}
              </span>
              <div className="flex flex-wrap gap-[2px]">
                {Array.from({ length: len }, (_, i) => {
                  const iso = `${m.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;
                  const c = days?.charAt(i) ?? ".";
                  const meta = dailyMeta(c);
                  const off = !schoolDays.includes(isoWeekday(iso));
                  return (
                    <span
                      key={i}
                      title={`${i + 1} · ${meta ? meta.label : off ? "วันหยุด" : "ยังไม่เช็ค"}`}
                      className={`flex h-4 w-4 items-center justify-center rounded-[3px] border text-[8px] font-bold ${meta ? meta.cls : off ? "border-transparent bg-zinc-50 dark:bg-zinc-900" : "border-zinc-200 dark:border-zinc-700"}`}
                    >
                      {meta && c !== "P" ? meta.short.slice(0, 1) : ""}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
        {DAILY_CODES.map((d) => {
          const m = dailyMeta(d.code)!;
          return (
            <span key={d.code} className="inline-flex items-center gap-1">
              <span className={`inline-block h-3 w-3 rounded-[3px] border ${m.cls}`} />
              {m.short}
            </span>
          );
        })}
      </div>
    </div>
  );
}
