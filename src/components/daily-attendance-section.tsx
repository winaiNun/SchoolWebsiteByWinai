import type { Site } from "@/core/site/data";
import { label } from "@/core/site/label";
import { getPublicDaily } from "@/core/attendance/public";
import { attendancePct, dateValue } from "@/core/attendance/daily-codes";
import { formatThaiDate } from "@/core/thai-date";
import { LabelHeading } from "@/components/label-heading";
import { AppIcon, type IconName } from "@/components/icons/registry";

const fmt = new Intl.NumberFormat("th-TH");

/** Progress ring (SVG) — white on the brand card. */
function Ring({ pct }: { pct: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" className="h-36 w-36 shrink-0 -rotate-90 sm:h-40 sm:w-40" aria-hidden>
      <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="10" />
      <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
    </svg>
  );
}

function Tile({ icon, title, value, unit, bar, chip }: { icon: IconName; title: string; value: number; unit: string; bar: string; chip: string }) {
  return (
    <div className="card relative flex flex-col justify-between gap-2 overflow-hidden p-4">
      <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${bar}`} />
      <span className="flex items-center gap-2 text-sm opacity-80">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${chip}`}>
          <AppIcon name={icon} className="h-4 w-4" />
        </span>
        {title}
      </span>
      <p className="text-3xl font-bold tabular-nums">
        {fmt.format(value)} <span className="text-sm font-normal opacity-70">{unit}</span>
      </p>
    </div>
  );
}

/**
 * "การมาเรียนวันนี้" home section — school / grade totals from the homeroom line-up check.
 * Numbers only (no names, no rooms). Hidden until something was checked.
 */
export async function DailyAttendanceSection({ site }: { site: Site }) {
  const d = await getPublicDaily(site.school.id);
  if (!d || d.total.total === 0) return null;
  const pct = attendancePct(d.total) ?? 0;
  const unit = label(site, "dailyAttendance.unit");
  const atSchool = d.total.present + d.total.activity;
  const trendPcts = d.trend.map((t) => ({ iso: t.iso, pct: attendancePct(t.counts) }));
  const floor = Math.max(0, Math.floor(Math.min(...trendPcts.map((t) => t.pct ?? 100), 90) / 5) * 5 - 5);
  const dateText = formatThaiDate(dateValue(d.iso));

  return (
    <section>
      <LabelHeading
        site={site}
        labelKey="dailyAttendance.title"
        className="mb-4"
        action={<span className="text-sm opacity-70">{label(site, "dailyAttendance.asOf", { date: dateText })}</span>}
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* headline: ring + % on the school colour, 2×2 on large screens */}
        <div className="relative isolate flex flex-col gap-4 overflow-hidden rounded-[var(--radius)] bg-gradient-to-br from-[var(--brand)] to-[var(--brand-dark,var(--brand))] p-5 text-[var(--brand-fg,#fff)] shadow-sm sm:col-span-2 lg:row-span-2 lg:p-6">
          <span aria-hidden className="absolute -right-10 -top-10 -z-10 h-40 w-40 rounded-full bg-white/10" />
          <span aria-hidden className="absolute -bottom-16 right-16 -z-10 h-40 w-40 rounded-full bg-white/5" />
          <div className="flex flex-wrap items-center gap-5">
            <div className="relative">
              <Ring pct={pct} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-bold leading-none tabular-nums sm:text-5xl">{pct.toFixed(1)}</span>
                <span className="text-sm opacity-80">%</span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-medium opacity-90">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20">
                  <AppIcon name="checklist" className="h-4 w-4" />
                </span>
                {label(site, "dailyAttendance.rate")}
              </p>
              <p className="mt-2 text-sm opacity-90">{label(site, "dailyAttendance.ofChecked", { count: fmt.format(d.total.total) })}</p>
              <p className="mt-1 text-xs opacity-75">{label(site, "dailyAttendance.roomsChecked", { checked: d.roomsChecked, total: d.roomsTotal })}</p>
            </div>
          </div>
          {trendPcts.length > 1 && (
            <div>
              <div className="flex h-16 items-end gap-1" role="img" aria-label={trendPcts.map((t) => `${formatThaiDate(dateValue(t.iso))} ${t.pct ?? "-"}%`).join(", ")}>
                {trendPcts.map((t) => (
                  <span
                    key={t.iso}
                    title={`${formatThaiDate(dateValue(t.iso))} · ${t.pct ?? "-"}%`}
                    style={{ height: `${t.pct === null ? 4 : Math.max(6, ((t.pct - floor) / (100 - floor)) * 100)}%` }}
                    className={`flex-1 rounded-t-[4px] ${t.iso === d.iso ? "bg-white" : "bg-white/40"}`}
                  />
                ))}
              </div>
              <p className="mt-1 text-xs opacity-80">{label(site, "dailyAttendance.trend", { count: trendPcts.length })}</p>
            </div>
          )}
        </div>

        <Tile icon="approved" title={label(site, "dailyAttendance.present")} value={atSchool} unit={unit} bar="bg-emerald-500" chip="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" />
        <Tile icon="clock" title={label(site, "dailyAttendance.late")} value={d.total.late} unit={unit} bar="bg-amber-500" chip="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" />
        <Tile icon="health" title={label(site, "dailyAttendance.leave")} value={d.total.leave + d.total.sick} unit={unit} bar="bg-violet-500" chip="bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300" />
        <Tile icon="alert" title={label(site, "dailyAttendance.absent")} value={d.total.absent} unit={unit} bar="bg-rose-500" chip="bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300" />

        {d.grades.length > 1 && (
          <div className="card p-4 sm:col-span-2 lg:col-span-4">
            <p className="mb-3 text-sm font-semibold opacity-80">{label(site, "dailyAttendance.byGrade")}</p>
            <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              {d.grades.map((g) => {
                const p = attendancePct(g.counts) ?? 0;
                return (
                  <div key={g.grade} className="flex items-center gap-3 text-sm">
                    <span className="w-16 shrink-0 truncate font-medium">{g.label}</span>
                    <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <span className="block h-full rounded-full bg-[var(--brand)]" style={{ width: `${p}%` }} />
                    </span>
                    <span className="w-14 shrink-0 text-right tabular-nums">{p.toFixed(1)}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
