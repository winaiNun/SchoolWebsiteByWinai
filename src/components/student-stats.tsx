import Link from "next/link";
import type { Site } from "@/core/site/data";
import { label } from "@/core/site/label";
import { getStudentRounds } from "@/core/students/public";
import { formatThaiDate } from "@/core/thai-date";
import { LabelHeading } from "@/components/label-heading";
import { AppIcon } from "@/components/icons/registry";

const fmt = new Intl.NumberFormat("th-TH");

/** Signed change badge: +12 / −3 / 0 */
function Delta({ now, before, suffix, onBrand }: { now: number; before?: number; suffix: string; onBrand?: boolean }) {
  if (before === undefined) return null;
  const d = now - before;
  const tone = onBrand
    ? "bg-white/20 text-[var(--brand-fg)]"
    : d > 0
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
      : d < 0
        ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
        : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
  return (
    <span className={`inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
      <span aria-hidden>{d > 0 ? "▲" : d < 0 ? "▼" : "•"}</span>
      {d > 0 ? "+" : d < 0 ? "−" : ""}
      {fmt.format(Math.abs(d))} {suffix}
    </span>
  );
}

/** Decorative trend line of totals (the full chart lives on the stats page). */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const w = 240;
  const h = 56;
  // scale against the size of the school, so a change of a few students looks small (not a cliff)
  const max = Math.max(...values) * 1.03;
  const min = Math.max(0, Math.min(...values) - Math.max(...values) * 0.25);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 6 - ((v - min) / span) * (h - 12)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-14 w-full overflow-visible" aria-hidden>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill="currentColor" opacity="0.14" />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r="4" fill="currentColor" stroke="var(--brand)" strokeWidth="2" />
    </svg>
  );
}

/** "สารสนเทศนักเรียน" home/about section (PLAN §19.5): latest round at a glance + link to the full stats page. Numbers only. */
export async function StudentStatsSection({ site }: { site: Site }) {
  const rounds = await getStudentRounds(site.school.id);
  const s = rounds.at(-1);
  if (!s || s.total === 0) return null;
  const prev = rounds.at(-2);
  const unit = label(site, "studentStats.unit");
  const vsPrev = label(site, "studentStats.vsPrev");
  const malePct = Math.round((s.male / s.total) * 100);
  const recent = rounds.slice(-8);
  const href = `/${site.school.code}/student-stats`;

  const small = "card relative flex flex-col justify-between gap-2 overflow-hidden p-4";
  return (
    <section>
      <LabelHeading
        site={site}
        labelKey="studentStats.title"
        className="mb-4"
        action={<span className="text-sm opacity-70">{label(site, "studentStats.asOf", { date: formatThaiDate(new Date(`${s.dataDate}T00:00:00Z`)) })}</span>}
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total: brand gradient, spans 2×2 on large screens */}
        <div className="relative isolate flex flex-col justify-between gap-4 overflow-hidden rounded-[var(--radius)] bg-gradient-to-br from-[var(--brand)] to-[var(--brand-dark,var(--brand))] p-5 text-[var(--brand-fg,#fff)] shadow-sm sm:col-span-2 lg:row-span-2 lg:p-6">
          <span aria-hidden className="absolute -right-10 -top-10 -z-10 h-40 w-40 rounded-full bg-white/10" />
          <span aria-hidden className="absolute -bottom-16 right-16 -z-10 h-40 w-40 rounded-full bg-white/5" />
          <div className="flex items-start justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-medium opacity-90">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                <AppIcon name="student" className="h-5 w-5" />
              </span>
              {label(site, "studentStats.total")}
            </span>
            <Delta now={s.total} before={prev?.total} suffix={vsPrev} onBrand />
          </div>
          <p className="text-5xl font-bold leading-none tabular-nums sm:text-6xl">
            {fmt.format(s.total)}
            <span className="ml-2 text-lg font-medium opacity-80">{unit}</span>
          </p>
          {recent.length > 1 && (
            <div>
              <Sparkline values={recent.map((r) => r.total)} />
              <p className="mt-1 text-xs opacity-80">{label(site, "studentStats.trend", { count: recent.length })}</p>
            </div>
          )}
        </div>

        <div className={small}>
          <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-sky-500" />
          <span className="flex items-center gap-2 text-sm opacity-80">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
              <AppIcon name="person" className="h-4 w-4" />
            </span>
            {label(site, "studentStats.male")}
          </span>
          <p className="text-3xl font-bold tabular-nums">
            {fmt.format(s.male)} <span className="text-sm font-normal opacity-70">{unit}</span>
          </p>
          <Delta now={s.male} before={prev?.male} suffix={vsPrev} />
        </div>

        <div className={small}>
          <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-pink-500" />
          <span className="flex items-center gap-2 text-sm opacity-80">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300">
              <AppIcon name="person" className="h-4 w-4" />
            </span>
            {label(site, "studentStats.female")}
          </span>
          <p className="text-3xl font-bold tabular-nums">
            {fmt.format(s.female)} <span className="text-sm font-normal opacity-70">{unit}</span>
          </p>
          <Delta now={s.female} before={prev?.female} suffix={vsPrev} />
        </div>

        <div className={small}>
          <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
          <span className="flex items-center gap-2 text-sm opacity-80">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
              <AppIcon name="building" className="h-4 w-4" />
            </span>
            {label(site, "studentStats.rooms")}
          </span>
          <p className="text-3xl font-bold tabular-nums">{fmt.format(s.rooms)}</p>
          <Delta now={s.rooms} before={prev?.rooms} suffix={vsPrev} />
        </div>

        <div className={small}>
          <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-violet-500" />
          <span className="text-sm opacity-80">{label(site, "studentStats.ratio")}</span>
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`${label(site, "studentStats.male")} ${malePct}% ${label(site, "studentStats.female")} ${100 - malePct}%`}>
            <span className="rounded-l-full bg-sky-500" style={{ width: `${malePct}%` }} />
            <span className="flex-1 rounded-r-full bg-pink-500" />
          </div>
          <div className="flex justify-between text-sm tabular-nums">
            <span>
              {label(site, "studentStats.male")} <b>{malePct}%</b>
            </span>
            <span>
              {label(site, "studentStats.female")} <b>{100 - malePct}%</b>
            </span>
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-center sm:justify-end">
        <Link
          href={href}
          className="group inline-flex items-center gap-2 rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-[var(--brand-fg,#fff)] shadow-sm transition hover:shadow-md hover:brightness-110"
        >
          <AppIcon name="stats" className="h-4 w-4" />
          {label(site, "studentStats.more")}
          <AppIcon name="next" className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  );
}
