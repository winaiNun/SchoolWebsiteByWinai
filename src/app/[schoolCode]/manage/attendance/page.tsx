import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/backoffice/page-header";
import { EmptyState } from "@/components/backoffice/ui";
import { dailyOverview } from "@/core/attendance/daily";
import {
  attendancePct,
  bangkokNowHHMM,
  bangkokToday,
  dailyMeta,
  isIsoDate,
  lastSchoolDays,
  thaiDate,
  type DailyCounts,
} from "@/core/attendance/daily-codes";
import { dailyAccess } from "./access";
import { DateNav } from "./date-nav";

// สารสนเทศมาเรียนรายวัน (เช็คชื่อเข้าแถวโดยครูที่ปรึกษา)

export default function DailyDashboardPage(props: PageProps<"/[schoolCode]/manage/attendance">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

const fmtPct = (p: number | null) => (p === null ? "–" : `${p.toFixed(1)}%`);

function pctTone(p: number | null) {
  if (p === null) return "text-zinc-400 dark:text-zinc-500";
  if (p >= 95) return "text-emerald-700 dark:text-emerald-400";
  if (p >= 90) return "text-amber-700 dark:text-amber-400";
  return "text-red-700 dark:text-red-400";
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/attendance">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const a = await dailyAccess(schoolCode);
  const base = `/${schoolCode}/manage/attendance`;
  const today = bangkokToday();
  // no date chosen: today, or the last school day when today is a weekend/holiday
  const iso = isIsoDate(String(sp.date ?? "")) && String(sp.date) <= today ? String(sp.date) : (lastSchoolDays(today, 1, a.settings.schoolDays)[0] ?? today);

  if (!a.year) {
    return (
      <div className="max-w-3xl">
        <PageHeader title="สารสนเทศมาเรียนรายวัน" />
        <EmptyState icon="student" title="ยังไม่มีปีการศึกษา/รายชื่อนักเรียน" description="นำเข้ารายชื่อจาก DMC ก่อน" />
      </div>
    );
  }

  const o = await dailyOverview(a.tdb, { yearId: a.year.id, iso, settings: a.settings, myRoomIds: a.myRoomIds });
  const isAdmin = a.membership.role === "SCHOOL_ADMIN";
  const canSeeAll = a.allRooms;
  const visibleRoom = (roomId: string) => canSeeAll || a.myRoomIds.has(roomId);
  const pct = attendancePct(o.total);
  const checkedRooms = o.rooms.filter((r) => r.counts).length;
  const unchecked = o.rooms.filter((r) => !r.counts);
  const late = iso === today && bangkokNowHHMM() >= a.settings.remindAfter;
  const myRooms = o.rooms.filter((r) => r.mine);
  const maxTrend = 100;
  const minTrend = Math.max(0, Math.floor(Math.min(...o.trend.map((t) => attendancePct(t.counts) ?? 100), 90) / 5) * 5 - 5);

  const tiles: { label: string; value: string; note?: string; tone: string }[] = [
    { label: "มาเรียน", value: fmtPct(pct), note: `${o.total.present + o.total.late + o.total.activity} จาก ${o.total.total} คนที่เช็คแล้ว`, tone: pctTone(pct) },
    { label: "สาย", value: String(o.total.late), tone: "text-amber-700 dark:text-amber-400" },
    { label: "ขาด", value: String(o.total.absent), tone: "text-red-700 dark:text-red-400" },
    { label: "ลากิจ / ลาป่วย", value: `${o.total.leave} / ${o.total.sick}`, tone: "text-purple-700 dark:text-purple-400" },
    {
      label: "ห้องที่เช็คแล้ว",
      value: `${checkedRooms}/${o.rooms.length}`,
      note: unchecked.length ? `ยังไม่เช็ค ${unchecked.length} ห้อง` : "ครบทุกห้อง",
      tone: unchecked.length ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="สารสนเทศมาเรียนรายวัน"
        description={`ปีการศึกษา ${a.year.year} · จากการเช็คชื่อเข้าแถวของครูที่ปรึกษา · นักเรียน ${o.enrolled.toLocaleString("th-TH")} คน ${o.rooms.length} ห้อง`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={`${base}/check`} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              ✓ เช็คชื่อเข้าแถว
            </Link>
            {isAdmin && (
              <Link
                href={`${base}/settings`}
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                ครูที่ปรึกษา · เวลาเข้าแถว
              </Link>
            )}
          </div>
        }
      />

      <DateNav base={base} iso={iso} today={today} label={thaiDate(iso)} />
      {!o.isSchoolDay && (
        <p className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          วันที่เลือกไม่ใช่วันเรียนตามที่ตั้งไว้
        </p>
      )}

      {myRooms.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm dark:border-blue-900 dark:bg-blue-500/10">
          <span className="font-semibold text-blue-900 dark:text-blue-200">ห้องที่ปรึกษาของคุณ:</span>
          {myRooms.map((r) => (
            <Link
              key={r.id}
              href={`${base}/check?class=${r.id}&date=${iso}`}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${r.counts ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200"}`}
            >
              {r.label} {r.counts ? `✓ มา ${fmtPct(attendancePct(r.counts))}` : "· ยังไม่เช็ค → เช็คเลย"}
            </Link>
          ))}
        </div>
      )}

      {/* headline tiles */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">{t.label}</div>
            <div className={`mt-1 text-2xl font-bold tabular-nums ${t.tone}`}>{t.value}</div>
            {t.note && <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{t.note}</div>}
          </div>
        ))}
      </div>

      {unchecked.length > 0 && (
        <section
          className={`rounded-2xl border p-4 ${late ? "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-500/10" : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"}`}
        >
          <h2 className={`text-sm font-bold ${late ? "text-amber-900 dark:text-amber-200" : ""}`}>
            {late ? `⚠ เลย ${a.settings.remindAfter} น. แล้ว ยังไม่เช็ค ${unchecked.length} ห้อง` : `ยังไม่เช็ค ${unchecked.length} ห้อง`}
          </h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {unchecked.map((r) => (
              <span key={r.id} className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900" title={r.advisors.join(", ") || "ยังไม่มีครูที่ปรึกษา"}>
                <b>{r.label}</b> <span className="text-zinc-500 dark:text-zinc-400">{r.advisors[0] ?? "ไม่มีครูที่ปรึกษา"}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* trend: one series, % at school per school day */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-bold">แนวโน้มมาเรียน {o.trend.length} วันเรียนล่าสุด</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">% มาเรียน (มา + สาย + กิจกรรม) ของห้องที่เช็คแล้ว · แกนเริ่มที่ {minTrend}%</p>
          <div className="mt-3 flex h-40 items-end gap-[2px]" role="img" aria-label="กราฟแท่งแนวโน้มร้อยละมาเรียนรายวัน">
            {o.trend.map((t) => {
              const p = attendancePct(t.counts);
              const h = p === null ? 0 : Math.max(2, ((p - minTrend) / (maxTrend - minTrend)) * 100);
              const isSel = t.iso === iso;
              return (
                <Link
                  key={t.iso}
                  href={`${base}?date=${t.iso}`}
                  className="group relative flex h-full flex-1 items-end"
                  title={`${thaiDate(t.iso, { day: "numeric", month: "short" })} · มา ${fmtPct(p)} · ขาด ${t.counts.absent} · สาย ${t.counts.late} · เช็ค ${t.rooms}/${o.rooms.length} ห้อง`}
                >
                  {p === null ? (
                    <span className="w-full border-b-2 border-dashed border-zinc-300 dark:border-zinc-700" />
                  ) : (
                    <span
                      style={{ height: `${h}%` }}
                      className={`w-full rounded-t-[4px] ${isSel ? "bg-blue-700 dark:bg-blue-400" : "bg-blue-400 group-hover:bg-blue-600 dark:bg-blue-600 dark:group-hover:bg-blue-400"}`}
                    />
                  )}
                </Link>
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>{o.trend[0] ? thaiDate(o.trend[0].iso, { day: "numeric", month: "short" }) : ""}</span>
            <span>{o.trend.at(-1) ? thaiDate(o.trend.at(-1)!.iso, { day: "numeric", month: "short" }) : ""}</span>
          </div>
        </section>

        {/* by grade: table + inline bar (also the table view of the chart) */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-bold">แยกตามระดับชั้น</h2>
          <table className="mt-2 w-full text-sm">
            <thead className="text-xs text-zinc-500 dark:text-zinc-400">
              <tr>
                <th className="py-1 text-left font-medium">ชั้น</th>
                <th className="py-1 text-left font-medium">มาเรียน</th>
                <th className="py-1 text-right font-medium">ขาด</th>
                <th className="py-1 text-right font-medium">สาย</th>
                <th className="py-1 text-right font-medium">ลา/ป่วย</th>
                <th className="py-1 text-right font-medium">เช็คแล้ว</th>
              </tr>
            </thead>
            <tbody>
              {o.grades.map((g) => {
                const p = attendancePct(g.counts);
                return (
                  <tr key={g.grade} className="border-t border-zinc-100 dark:border-zinc-800">
                    <td className="py-1.5 font-semibold">{g.label}</td>
                    <td className="py-1.5">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-24 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <span className="block h-full rounded-full bg-blue-500 dark:bg-blue-400" style={{ width: `${p ?? 0}%` }} />
                        </span>
                        <span className={`tabular-nums ${pctTone(p)}`}>{fmtPct(p)}</span>
                      </div>
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{g.counts.absent || "–"}</td>
                    <td className="py-1.5 text-right tabular-nums">{g.counts.late || "–"}</td>
                    <td className="py-1.5 text-right tabular-nums">{g.counts.leave + g.counts.sick || "–"}</td>
                    <td className={`py-1.5 text-right tabular-nums ${g.checkedRooms < g.rooms ? "text-amber-700 dark:text-amber-400" : "text-zinc-500 dark:text-zinc-400"}`}>
                      {g.checkedRooms}/{g.rooms}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      {/* rooms */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-bold">รายห้อง</h2>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {o.rooms.map((r) => {
            const p = r.counts ? attendancePct(r.counts) : null;
            const inner = (
              <>
                <div className="flex items-center justify-between">
                  <b className="text-sm">{r.label}</b>
                  {r.mine && <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400">★ ของฉัน</span>}
                </div>
                {r.counts ? (
                  <>
                    <div className={`text-lg font-bold tabular-nums ${pctTone(p)}`}>{fmtPct(p)}</div>
                    <RoomCounts c={r.counts} />
                  </>
                ) : (
                  <div className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-400">ยังไม่เช็ค</div>
                )}
                <div className="mt-1 truncate text-[11px] text-zinc-500 dark:text-zinc-400">{r.advisors[0] ?? "ไม่มีครูที่ปรึกษา"}</div>
              </>
            );
            const cls = `block rounded-xl border p-2.5 ${r.counts ? "border-zinc-200 dark:border-zinc-800" : "border-dashed border-amber-300 bg-amber-50/40 dark:border-amber-800 dark:bg-amber-500/5"}`;
            return visibleRoom(r.id) ? (
              <Link key={r.id} href={`${base}/check?class=${r.id}&date=${iso}`} className={`${cls} hover:bg-zinc-50 dark:hover:bg-zinc-800/60`} title={r.checkedBy ? `เช็คโดย ${r.checkedBy}` : undefined}>
                {inner}
              </Link>
            ) : (
              <div key={r.id} className={cls}>
                {inner}
              </div>
            );
          })}
        </div>
      </section>

      {/* follow-up lists */}
      <div className="grid gap-5 lg:grid-cols-3">
        <FollowList
          title={`ไม่มาเรียนวันนี้ (${o.absentToday.filter((x) => visibleRoom(x.roomId)).length})`}
          empty="ไม่มี"
          rows={o.absentToday
            .filter((x) => visibleRoom(x.roomId))
            .map((x) => ({ ...x, tag: dailyMeta(x.status)?.short ?? "", tagCls: dailyMeta(x.status)?.cls ?? "", extra: x.note ?? "" }))}
          schoolCode={schoolCode}
        />
        <FollowList
          title={`ขาดติดต่อกัน 3 วันขึ้นไป (${o.streaks.filter((x) => visibleRoom(x.roomId)).length})`}
          empty="ไม่มี"
          rows={o.streaks.filter((x) => visibleRoom(x.roomId)).map((x) => ({ ...x, tag: `${x.streak} วัน`, tagCls: dailyMeta("A")!.cls, extra: "" }))}
          schoolCode={schoolCode}
        />
        <FollowList
          title={`มาสาย 3 ครั้งขึ้นไปในเดือนนี้ (${o.frequentLate.filter((x) => visibleRoom(x.roomId)).length})`}
          empty="ไม่มี"
          rows={o.frequentLate
            .filter((x) => visibleRoom(x.roomId))
            .map((x) => ({ ...x, tag: `สาย ${x.lateCount}`, tagCls: dailyMeta("L")!.cls, extra: x.absentCount ? `ขาด ${x.absentCount}` : "" }))}
          schoolCode={schoolCode}
        />
      </div>
      {!canSeeAll && <p className="text-xs text-zinc-500 dark:text-zinc-400">รายชื่อนักเรียนแสดงเฉพาะห้องที่คุณเป็นครูที่ปรึกษา · ตัวเลขรวมเป็นของทั้งโรงเรียน</p>}
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        ดูแบบ “ไม่มาเรียน” ย้อนหลังได้ด้วยการเลือกวันที่ · การมาเรียนรายวันใช้ติดตามดูแลนักเรียน ไม่ได้นำไปคิดเวลาเรียนรายวิชา (มส) ซึ่งใช้เช็คชื่อรายวิชา
      </p>
    </div>
  );
}

function RoomCounts({ c }: { c: DailyCounts }) {
  return (
    <div className="flex flex-wrap gap-x-2 text-[11px] text-zinc-600 dark:text-zinc-300">
      <span>
        มา {c.present + c.late + c.activity}/{c.total}
      </span>
      {c.absent > 0 && <span className="text-red-700 dark:text-red-400">ขาด {c.absent}</span>}
      {c.late > 0 && <span className="text-amber-700 dark:text-amber-400">สาย {c.late}</span>}
      {c.leave + c.sick > 0 && <span className="text-purple-700 dark:text-purple-400">ลา {c.leave + c.sick}</span>}
    </div>
  );
}

function FollowList({
  title,
  empty,
  rows,
  schoolCode,
}: {
  title: string;
  empty: string;
  rows: { studentId: string; name: string; room: string; tag: string; tagCls: string; extra: string }[];
  schoolCode: string;
}) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-sm font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{empty}</p>
      ) : (
        <ul className="mt-2 max-h-80 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800">
          {rows.map((r) => (
            <li key={r.studentId} className="flex items-center gap-2 py-1.5 text-sm">
              <span className={`shrink-0 rounded border px-1.5 py-px text-[11px] font-semibold ${r.tagCls}`}>{r.tag}</span>
              <Link href={`/${schoolCode}/manage/students/${r.studentId}`} className="min-w-0 flex-1 truncate hover:underline">
                {r.name}
              </Link>
              <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">{r.room}</span>
              {r.extra && <span className="max-w-[40%] shrink truncate text-xs text-zinc-500 dark:text-zinc-400" title={r.extra}>{r.extra}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
