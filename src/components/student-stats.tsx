import type { Site } from "@/core/site/data";
import { label } from "@/core/site/label";
import { getStudentStats } from "@/core/students/public";
import { gradeLabel } from "@/core/students/grades";
import { formatThaiDate } from "@/core/thai-date";
import { LabelHeading } from "@/components/label-heading";
import { AppIcon, type IconName } from "@/components/icons/registry";

const fmt = new Intl.NumberFormat("th-TH");

/** "สารสนเทศนักเรียน" page section (PLAN §19.5): totals and a grade × gender table. Nothing per person. */
export async function StudentStatsSection({ site }: { site: Site }) {
  const s = await getStudentStats(site.school.id);
  if (!s || s.total === 0) return null;
  const unit = label(site, "studentStats.unit");
  const tiles: { text: string; value: number; icon: IconName; withUnit: boolean }[] = [
    { text: label(site, "studentStats.total"), value: s.total, icon: "student", withUnit: true },
    { text: label(site, "studentStats.male"), value: s.male, icon: "person", withUnit: true },
    { text: label(site, "studentStats.female"), value: s.female, icon: "person", withUnit: true },
    { text: label(site, "studentStats.rooms"), value: s.rooms, icon: "building", withUnit: false },
  ];
  const th = "px-3 py-2 text-right font-semibold first:text-left";
  const td = "px-3 py-2 text-right tabular-nums first:text-left";

  return (
    <section>
      <LabelHeading
        site={site}
        labelKey="studentStats.title"
        className="mb-4"
        action={<span className="text-sm opacity-70">{label(site, "studentStats.asOf", { date: formatThaiDate(s.dataDate) })}</span>}
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((t, i) => (
          <div key={t.text} className={`card flex items-center gap-3 p-4 ${i === 0 ? "ring-1 ring-[color-mix(in_srgb,var(--brand)_35%,transparent)]" : ""}`}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-[var(--brand-text,var(--brand))]">
              <AppIcon name={t.icon} className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-bold leading-tight tabular-nums">
                {fmt.format(t.value)}
                {t.withUnit && <span className="ml-1 text-sm font-normal opacity-70">{unit}</span>}
              </span>
              <span className="block truncate text-sm opacity-70">{t.text}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="card mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-[color-mix(in_srgb,currentColor_12%,transparent)]">
            <tr>
              <th className={th}>{label(site, "studentStats.grade")}</th>
              <th className={th}>{label(site, "studentStats.roomCount")}</th>
              <th className={th}>{label(site, "studentStats.male")}</th>
              <th className={th}>{label(site, "studentStats.female")}</th>
              <th className={th}>{label(site, "studentStats.sum")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[color-mix(in_srgb,currentColor_8%,transparent)]">
            {s.byGrade.map((g) => (
              <tr key={g.grade}>
                <td className={td}>{gradeLabel(g.grade)}</td>
                <td className={td}>{fmt.format(g.rooms)}</td>
                <td className={td}>{fmt.format(g.male)}</td>
                <td className={td}>{fmt.format(g.female)}</td>
                <td className={`${td} font-semibold`}>{fmt.format(g.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-[color-mix(in_srgb,currentColor_15%,transparent)] font-bold">
            <tr>
              <td className={td}>{label(site, "studentStats.sum")}</td>
              <td className={td}>{fmt.format(s.rooms)}</td>
              <td className={td}>{fmt.format(s.male)}</td>
              <td className={td}>{fmt.format(s.female)}</td>
              <td className={td}>{fmt.format(s.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
