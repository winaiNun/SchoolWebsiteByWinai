import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { targetSchoolsWhere } from "@/core/announcements/service";
import { formatThaiDate } from "@/core/thai-date";
import { setAnnouncementPublished } from "./actions";

const fmt = new Intl.NumberFormat("th-TH");

export default function AnnouncementsPage() {
  return (
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
      <Content />
    </Suspense>
  );
}

function stateOf(a: { published: boolean; startsAt: Date | null; endsAt: Date | null }, now: Date) {
  if (!a.published) return { text: "ฉบับร่าง", cls: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" };
  if (a.endsAt && a.endsAt <= now) return { text: "หมดเวลาแล้ว", cls: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400" };
  if (a.startsAt && a.startsAt > now) return { text: "ตั้งเวลาไว้", cls: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300" };
  return { text: "กำลังแสดง", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" };
}

async function Content() {
  await requireSuperAdmin();
  await connection();
  const now = new Date();
  const pdb = platformDb();
  const [list, byKind, seenBy] = await Promise.all([
    pdb.announcement.findMany({ orderBy: [{ published: "desc" }, { priority: "desc" }, { createdAt: "desc" }] }),
    pdb.announcementEvent.groupBy({ by: ["announcementId", "kind"], _count: { _all: true } }),
    pdb.announcementEvent.groupBy({ by: ["announcementId", "schoolId"], where: { kind: "VIEW" } }),
  ]);
  const reach = await Promise.all(list.map((a) => pdb.school.count({ where: targetSchoolsWhere(a) })));
  const count = (id: string, kind: "VIEW" | "CLICK" | "DISMISS") => byKind.find((r) => r.announcementId === id && r.kind === kind)?._count._all ?? 0;
  const schoolsSeen = (id: string) => seenBy.filter((r) => r.announcementId === id).length;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 p-6">
      <Link href="/admin" className="text-sm text-blue-700 underline dark:text-blue-400">
        ← แอดมินใหญ่
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">ประกาศถึงโรงเรียน ({list.length})</h1>
          <p className="text-sm text-zinc-500">แสดงเป็นการ์ดบนหน้าแรกหลังบ้านของโรงเรียนที่ตรงกลุ่มเป้าหมาย สูงสุด 3 ประกาศพร้อมกัน (ลำดับความสำคัญสูงก่อน)</p>
        </div>
        <Link href="/admin/announcements/new" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
          + สร้างประกาศ
        </Link>
      </div>

      {list.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-zinc-300 p-8 text-center text-zinc-500 dark:border-zinc-700">ยังไม่มีประกาศ</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left dark:bg-zinc-900">
              <tr>
                <th className="px-3 py-2">หัวข้อ</th>
                <th className="px-3 py-2">สถานะ</th>
                <th className="px-3 py-2 text-right" title="จำนวนโรงเรียนที่ตรงกลุ่มเป้าหมายตอนนี้">กลุ่มเป้าหมาย</th>
                <th className="px-3 py-2 text-right" title="โรงเรียนที่มีผู้ใช้เห็นแล้ว / จำนวนผู้ใช้ที่เห็น">เห็นแล้ว</th>
                <th className="px-3 py-2 text-right" title="ผู้ใช้ที่กดปุ่ม">กด</th>
                <th className="px-3 py-2 text-right" title="ผู้ใช้ที่กดปิด">ปิด</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {list.map((a, i) => {
                const st = stateOf(a, now);
                return (
                  <tr key={a.id}>
                    <td className="px-3 py-2">
                      <Link href={`/admin/announcements/${a.id}`} className="font-medium hover:underline">
                        {a.title}
                      </Link>
                      <div className="text-xs text-zinc-500">
                        สำคัญ {a.priority}
                        {a.startsAt && ` · เริ่ม ${formatThaiDate(a.startsAt, { short: true, time: true })}`}
                        {a.endsAt && ` · ถึง ${formatThaiDate(a.endsAt, { short: true, time: true })}`}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${st.cls}`}>{st.text}</span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmt.format(reach[i])} โรง</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {fmt.format(schoolsSeen(a.id))} โรง <span className="text-zinc-500">/ {fmt.format(count(a.id, "VIEW"))} คน</span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmt.format(count(a.id, "CLICK"))}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmt.format(count(a.id, "DISMISS"))}</td>
                    <td className="px-3 py-2 text-right">
                      <form action={setAnnouncementPublished}>
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="published" value={a.published ? "0" : "1"} />
                        <button className="whitespace-nowrap text-sm text-blue-700 hover:underline dark:text-blue-400">{a.published ? "หยุดแสดง" : "เผยแพร่"}</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
