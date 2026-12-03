"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { RoundStats } from "@/core/students/public";
import { formatThaiDate } from "@/core/thai-date";
import { AppIcon } from "@/components/icons/registry";

export type ExplorerTexts = {
  total: string;
  male: string;
  female: string;
  rooms: string;
  unit: string;
  asOf: string;
  roundName: string;
  roundShort: string;
  pickRound: string;
  compare: string;
  noCompare: string;
  trendTitle: string;
  viewTotal: string;
  viewGender: string;
  allGrades: string;
  chartHint: string;
  byGradeTitle: string;
  tableTitle: string;
  grade: string;
  sum: string;
  roomCount: string;
  change: string;
};

type Metric = "total" | "male" | "female";
const fmt = new Intl.NumberFormat("th-TH");
const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const dateText = (iso: string) => formatThaiDate(new Date(`${iso}T00:00:00Z`));

// Validated categorical pair (dataviz validator, light + dark): ชาย = blue, หญิง = magenta.
// Single-series "รวม" uses the school's readable brand text colour.
const SERIES_VARS =
  "[--s-male:#257de0] [--s-female:#ee7fac] [--s-total:var(--brand-text,var(--brand))] dark:[--s-male:#338ced] dark:[--s-female:#e24d8b] dark:[--s-total:color-mix(in_srgb,var(--brand)_45%,white)]";

/** Interactive student statistics (PLAN §19.5): round picker, comparison, trend + per-grade charts, table. Numbers only. */
export function StudentStatsExplorer({
  rounds,
  texts: t,
  gradeNames,
  initialRound,
}: {
  rounds: RoundStats[];
  texts: ExplorerTexts;
  gradeNames: Record<string, string>;
  /** "2569-1" from ?r= */
  initialRound?: string;
}) {
  const last = rounds.length - 1;
  const start = Math.max(0, rounds.findIndex((x) => `${x.year}-${x.round}` === initialRound));
  const [sel, setSel] = useState(initialRound ? start : last);
  const [cmp, setCmp] = useState((initialRound ? start : last) - 1); // -1 = no comparison
  const [view, setView] = useState<"total" | "gender">("total");
  const [grade, setGrade] = useState("");

  // ?r=2569-1 keeps the chosen round in the address (shareable)
  function choose(i: number) {
    setSel(i);
    if (cmp >= i || cmp === sel - 1) setCmp(i - 1); // keep "previous round" following the selection
    const u = new URL(window.location.href);
    if (i === last) u.searchParams.delete("r");
    else u.searchParams.set("r", `${rounds[i].year}-${rounds[i].round}`);
    window.history.replaceState(null, "", u);
  }

  const name = (r: RoundStats) => fill(t.roundName, { year: r.year, round: r.round });
  const short = (r: RoundStats) => fill(t.roundShort, { year: r.year, round: r.round });
  const cur = rounds[sel];
  const base = cmp >= 0 ? rounds[cmp] : undefined;
  const grades = useMemo(() => [...new Set(rounds.flatMap((r) => r.byGrade.map((g) => g.grade)))], [rounds]);
  const pick = (r: RoundStats, m: Metric) => (grade ? (r.byGrade.find((g) => g.grade === grade)?.[m] ?? 0) : r[m]);

  const series =
    view === "total"
      ? [{ key: "total", name: grade ? `${t.total} · ${gradeNames[grade] ?? grade}` : t.total, color: "var(--s-total)", values: rounds.map((r) => pick(r, "total")) }]
      : [
          { key: "male", name: t.male, color: "var(--s-male)", values: rounds.map((r) => pick(r, "male")) },
          { key: "female", name: t.female, color: "var(--s-female)", values: rounds.map((r) => pick(r, "female")) },
        ];

  const select =
    "w-full appearance-none rounded-full border border-[color-mix(in_srgb,currentColor_20%,transparent)] bg-transparent py-2 pl-4 pr-9 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] [&>option]:text-zinc-900";

  return (
    <div className={`flex flex-col gap-5 ${SERIES_VARS}`}>
      {/* Filters: one row above everything they control */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium opacity-80">
          {t.pickRound}
          <span className="relative">
            <select value={sel} onChange={(e) => choose(Number(e.target.value))} className={select}>
              {rounds.map((r, i) => (
                <option key={r.id} value={i}>
                  {name(r)}
                </option>
              ))}
            </select>
            <AppIcon name="chevron" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 opacity-60" />
          </span>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium opacity-80">
          {t.compare}
          <span className="relative">
            <select value={cmp} onChange={(e) => setCmp(Number(e.target.value))} className={select}>
              <option value={-1}>{t.noCompare}</option>
              {rounds.map((r, i) =>
                i === sel ? null : (
                  <option key={r.id} value={i}>
                    {name(r)}
                  </option>
                ),
              )}
            </select>
            <AppIcon name="chevron" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 opacity-60" />
          </span>
        </label>
        <p className="flex items-center gap-1.5 text-sm opacity-70 sm:pb-2">
          <AppIcon name="calendar" className="h-4 w-4" />
          {fill(t.asOf, { date: dateText(cur.dataDate) })}
        </p>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi tone="brand" icon="student" text={t.total} value={cur.total} before={base?.total} unit={t.unit} vs={base && short(base)} />
        <Kpi tone="male" icon="person" text={t.male} value={cur.male} before={base?.male} unit={t.unit} vs={base && short(base)} />
        <Kpi tone="female" icon="person" text={t.female} value={cur.female} before={base?.female} unit={t.unit} vs={base && short(base)} />
        <Kpi tone="rooms" icon="building" text={t.rooms} value={cur.rooms} before={base?.rooms} vs={base && short(base)} />
      </div>

      {/* Trend */}
      <section className="card p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{t.trendTitle}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label={t.trendTitle} className="inline-flex rounded-full bg-[color-mix(in_srgb,currentColor_8%,transparent)] p-1 text-sm">
              {(["total", "gender"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={view === v}
                  onClick={() => setView(v)}
                  className={`rounded-full px-3.5 py-1 font-medium transition ${view === v ? "bg-[var(--brand)] text-[var(--brand-fg,#fff)] shadow-sm" : "opacity-75 hover:opacity-100"}`}
                >
                  {v === "total" ? t.viewTotal : t.viewGender}
                </button>
              ))}
            </div>
            <span className="relative">
              <select value={grade} onChange={(e) => setGrade(e.target.value)} aria-label={t.grade} className={`${select} py-1.5`}>
                <option value="">{t.allGrades}</option>
                {grades.map((g) => (
                  <option key={g} value={g}>
                    {gradeNames[g] ?? g}
                  </option>
                ))}
              </select>
              <AppIcon name="chevron" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 opacity-60" />
            </span>
          </div>
        </div>
        {series.length > 1 && (
          <ul className="mb-2 flex flex-wrap gap-4 text-sm">
            {series.map((s) => (
              <li key={s.key} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                {s.name}
              </li>
            ))}
          </ul>
        )}
        <LineChart
          labels={rounds.map(short)}
          titles={rounds.map(name)}
          series={series}
          selected={sel}
          compare={cmp}
          unit={t.unit}
          onSelect={choose}
        />
        <p className="mt-2 text-xs opacity-60">{t.chartHint}</p>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Per grade, selected round (with comparison marks) */}
        <section className="card p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t.byGradeTitle}</h2>
            <ul className="flex gap-3 text-sm">
              <li className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--s-male)]" />
                {t.male}
              </li>
              <li className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--s-female)]" />
                {t.female}
              </li>
              {base && (
                <li className="flex items-center gap-1.5">
                  <span className="h-3 w-0.5 bg-current opacity-70" />
                  {short(base)}
                </li>
              )}
            </ul>
          </div>
          <GradeBars cur={cur} base={base} gradeNames={gradeNames} t={t} />
        </section>

        {/* Table view (also the accessible version of both charts) */}
        <section className="card overflow-hidden">
          <h2 className="px-4 pt-4 text-lg font-bold sm:px-5">{t.tableTitle}</h2>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full text-sm">
              <thead className="border-b border-[color-mix(in_srgb,currentColor_12%,transparent)] text-xs uppercase opacity-70">
                <tr>
                  <th className="px-4 py-2 text-left font-semibold sm:pl-5">{t.grade}</th>
                  <th className="px-2 py-2 text-right font-semibold">{t.roomCount}</th>
                  <th className="px-2 py-2 text-right font-semibold">{t.male}</th>
                  <th className="px-2 py-2 text-right font-semibold">{t.female}</th>
                  <th className="px-2 py-2 text-right font-semibold">{t.sum}</th>
                  {base && <th className="px-4 py-2 text-right font-semibold sm:pr-5">{t.change}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[color-mix(in_srgb,currentColor_7%,transparent)]">
                {cur.byGrade.map((g) => {
                  const b = base?.byGrade.find((x) => x.grade === g.grade);
                  return (
                    <tr key={g.grade} className="hover:bg-[color-mix(in_srgb,currentColor_4%,transparent)]">
                      <td className="px-4 py-2 font-medium sm:pl-5">{gradeNames[g.grade] ?? g.grade}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{fmt.format(g.rooms)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{fmt.format(g.male)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{fmt.format(g.female)}</td>
                      <td className="px-2 py-2 text-right font-semibold tabular-nums">{fmt.format(g.total)}</td>
                      {base && (
                        <td className="px-4 py-2 text-right sm:pr-5">
                          <Change d={g.total - (b?.total ?? 0)} />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-[color-mix(in_srgb,currentColor_14%,transparent)] font-bold">
                <tr>
                  <td className="px-4 py-2 sm:pl-5">{t.sum}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmt.format(cur.rooms)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmt.format(cur.male)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmt.format(cur.female)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmt.format(cur.total)}</td>
                  {base && (
                    <td className="px-4 py-2 text-right sm:pr-5">
                      <Change d={cur.total - base.total} />
                    </td>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

function Change({ d }: { d: number }) {
  const cls = d > 0 ? "text-emerald-700 dark:text-emerald-400" : d < 0 ? "text-rose-700 dark:text-rose-400" : "opacity-60";
  return (
    <span className={`whitespace-nowrap tabular-nums ${cls}`}>
      <span aria-hidden className="mr-0.5 text-[10px]">{d > 0 ? "▲" : d < 0 ? "▼" : ""}</span>
      {d > 0 ? "+" : d < 0 ? "−" : ""}
      {fmt.format(Math.abs(d))}
    </span>
  );
}

const KPI_TONE = {
  brand: { bar: "bg-[var(--brand)]", chip: "bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-[var(--brand-text,var(--brand))]" },
  male: { bar: "bg-sky-500", chip: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300" },
  female: { bar: "bg-pink-500", chip: "bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300" },
  rooms: { bar: "bg-amber-500", chip: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
} as const;

function Kpi({ tone, icon, text, value, before, unit, vs }: { tone: keyof typeof KPI_TONE; icon: "student" | "person" | "building"; text: string; value: number; before?: number; unit?: string; vs?: string }) {
  return (
    <div className="card relative flex flex-col gap-2 overflow-hidden p-4">
      <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${KPI_TONE[tone].bar}`} />
      <span className="flex items-center gap-2 text-sm opacity-80">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${KPI_TONE[tone].chip}`}>
          <AppIcon name={icon} className="h-4 w-4" />
        </span>
        <span className="truncate">{text}</span>
      </span>
      <p className="text-3xl font-bold tabular-nums sm:text-4xl">
        {fmt.format(value)}
        {unit && <span className="ml-1 text-sm font-normal opacity-70">{unit}</span>}
      </p>
      {before !== undefined && (
        <p className="flex flex-wrap items-center gap-1 text-xs">
          <Change d={value - before} />
          <span className="opacity-60">· {vs}</span>
        </p>
      )}
    </div>
  );
}

/* ---------- Line chart (crosshair + tooltip, click selects a round) ---------- */

function niceStep(range: number, count: number) {
  const raw = range / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

function LineChart({
  labels,
  titles,
  series,
  selected,
  compare,
  unit,
  onSelect,
}: {
  labels: string[];
  titles: string[];
  series: { key: string; name: string; color: string; values: number[] }[];
  selected: number;
  compare: number;
  unit: string;
  onSelect: (i: number) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const clipId = useId();
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = labels.length;
  const h = w < 480 ? 230 : 280;
  const direct = series.length > 1 && w >= 480; // direct end labels when there is room
  const m = { l: 44, r: direct ? 64 : 18, t: 14, b: 30 };
  const iw = w - m.l - m.r;
  const ih = h - m.t - m.b;
  const all = series.flatMap((s) => s.values);
  const lo0 = Math.min(...all);
  const hi0 = Math.max(...all);
  const step = niceStep(Math.max(hi0 - lo0, hi0 * 0.1, 4), 4);
  const lo = Math.max(0, Math.floor((lo0 - step * 0.5) / step) * step);
  const hi = Math.ceil((hi0 + step * 0.3) / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v);
  const x = (i: number) => m.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => m.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 64))));
  const band = n === 1 ? iw : iw / (n - 1);

  const nearest = (clientX: number) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return null;
    const px = clientX - r.left;
    return Math.max(0, Math.min(n - 1, Math.round(n === 1 ? 0 : ((px - m.l) / iw) * (n - 1))));
  };

  const hv = hover ?? null;
  // tooltip sits beside the crosshair (right of it on the left half, left of it on the right half)
  const tipRight = hv !== null && x(hv) > w / 2;

  return (
    <div ref={wrap} className="relative select-none" onPointerLeave={() => setHover(null)}>
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className="block max-w-full touch-pan-y"
        role="img"
        aria-label={series.map((s) => `${s.name}: ${s.values.map((v, i) => `${labels[i]} ${fmt.format(v)}`).join(", ")}`).join(" · ")}
        onPointerMove={(e) => setHover(nearest(e.clientX))}
        onPointerDown={(e) => setHover(nearest(e.clientX))}
        onClick={(e) => {
          const i = nearest(e.clientX);
          if (i !== null) onSelect(i);
        }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={m.l - 8} y={0} width={iw + 16} height={h} />
          </clipPath>
        </defs>
        {/* selected round band */}
        <rect x={x(selected) - Math.min(band / 2, 28)} y={m.t} width={Math.min(band, 56)} height={ih} rx={8} className="fill-[var(--brand)]" opacity={0.1} />
        {/* grid + y axis */}
        {ticks.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={m.l + iw} y1={y(v)} y2={y(v)} stroke="currentColor" opacity={0.09} />
            <text x={m.l - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-current text-[11px] tabular-nums" opacity={0.6}>
              {fmt.format(v)}
            </text>
          </g>
        ))}
        {/* x labels */}
        {labels.map((l, i) =>
          i % every === 0 || i === n - 1 || i === selected ? (
            <text
              key={i}
              x={x(i)}
              y={h - 8}
              textAnchor="middle"
              className={`fill-current text-[11px] ${i === selected ? "font-bold" : ""}`}
              opacity={i === selected ? 1 : 0.6}
            >
              {l}
            </text>
          ) : null,
        )}
        {/* comparison round */}
        {compare >= 0 && compare !== selected && <line x1={x(compare)} x2={x(compare)} y1={m.t} y2={m.t + ih} stroke="currentColor" strokeDasharray="4 4" opacity={0.45} />}
        {/* crosshair */}
        {hv !== null && <line x1={x(hv)} x2={x(hv)} y1={m.t} y2={m.t + ih} stroke="currentColor" opacity={0.25} />}
        <g clipPath={`url(#${clipId})`}>
          {series.map((s) => (
            <g key={s.key}>
              <path
                d={s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {s.values.map((v, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(v)}
                  r={i === selected || i === hv ? 6 : 4}
                  fill={s.color}
                  stroke="var(--surface, white)"
                  strokeWidth={2}
                />
              ))}
            </g>
          ))}
        </g>
        {direct &&
          series.map((s) => (
            <text key={s.key} x={x(n - 1) + 10} y={y(s.values[n - 1])} dy="0.32em" className="fill-current text-xs font-medium">
              {s.name}
            </text>
          ))}
      </svg>
      {hv !== null && (
        <div
          className={`pointer-events-none absolute top-1 z-10 min-w-36 rounded-xl bg-zinc-900/95 px-3 py-2 text-xs text-white shadow-lg dark:bg-zinc-100/95 dark:text-zinc-900 ${tipRight ? "-translate-x-full" : ""}`}
          style={{ left: x(hv) + (tipRight ? -12 : 12) }}
        >
          <p className="mb-1 font-semibold">{titles[hv]}</p>
          {series.map((s) => {
            const d = hv > 0 ? s.values[hv] - s.values[hv - 1] : null;
            return (
              <p key={s.key} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                  {s.name}
                </span>
                <span className="tabular-nums">
                  <b>{fmt.format(s.values[hv])}</b> {unit}
                  {d !== null && d !== 0 && <span className="ml-1 opacity-70">({d > 0 ? "+" : "−"}{fmt.format(Math.abs(d))})</span>}
                </span>
              </p>
            );
          })}
        </div>
      )}
      {/* keyboard access: one button per round */}
      <div className="sr-only">
        {titles.map((tt, i) => (
          <button key={i} type="button" onClick={() => onSelect(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
            {tt}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Per-grade stacked bars (male | female), comparison tick ---------- */

function GradeBars({ cur, base, gradeNames, t }: { cur: RoundStats; base?: RoundStats; gradeNames: Record<string, string>; t: ExplorerTexts }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...cur.byGrade.map((g) => g.total), ...(base?.byGrade.map((g) => g.total) ?? []));
  return (
    <ul className="flex flex-col gap-2.5">
      {cur.byGrade.map((g) => {
        const b = base?.byGrade.find((x) => x.grade === g.grade);
        const open = hover === g.grade;
        return (
          <li
            key={g.grade}
            className="relative grid grid-cols-[3rem_1fr_3.25rem] items-center gap-2 text-sm"
            onPointerEnter={() => setHover(g.grade)}
            onPointerLeave={() => setHover(null)}
            onClick={() => setHover(open ? null : g.grade)}
          >
            <span className="font-medium">{gradeNames[g.grade] ?? g.grade}</span>
            <span className="relative flex h-6 items-center">
              <span className="flex h-full gap-0.5" style={{ width: `${(g.total / max) * 100}%` }}>
                {g.male > 0 && <span className="h-full rounded-l-[4px] bg-[var(--s-male)]" style={{ width: `${(g.male / g.total) * 100}%` }} />}
                {g.female > 0 && <span className="h-full flex-1 rounded-r-[4px] bg-[var(--s-female)]" />}
              </span>
              {b && <span aria-hidden className="absolute top-[-3px] h-[30px] w-0.5 rounded bg-current opacity-70" style={{ left: `calc(${(b.total / max) * 100}% - 1px)` }} />}
            </span>
            <span className="text-right font-semibold tabular-nums">{fmt.format(g.total)}</span>
            {open && (
              <span className="pointer-events-none absolute bottom-full left-12 z-10 mb-1 whitespace-nowrap rounded-xl bg-zinc-900/95 px-3 py-1.5 text-xs text-white shadow-lg dark:bg-zinc-100/95 dark:text-zinc-900">
                <b>{gradeNames[g.grade] ?? g.grade}</b> · {t.male} {fmt.format(g.male)} · {t.female} {fmt.format(g.female)} · {t.roomCount} {fmt.format(g.rooms)}
                {b && (
                  <>
                    {" "}
                    · {fill(t.roundShort, { year: base!.year, round: base!.round })} {fmt.format(b.total)}
                  </>
                )}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
