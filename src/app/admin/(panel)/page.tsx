import { Suspense } from "react";
import Link from "next/link";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { MODULE_KEYS, MODULES } from "@/core/site/modules";
import { quotaBytes } from "@/core/files";
import { formatThaiDate } from "@/core/thai-date";
import { PageHeader } from "@/components/backoffice/page-header";
import { Card, StatCard, Badge } from "@/components/backoffice/ui";
import { btn } from "@/components/backoffice/styles";
import { AppIcon } from "@/components/icons/registry";
import { actionLabel } from "./audit/actions-label";

const fmt = new Intl.NumberFormat("th-TH");
const DAY = 86_400_000;

function size(b: number) {
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(2)} GB`;
  if (b >= 1024 ** 2) return `${(b / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.round(b / 1024)} KB`;
}

export default function OverviewPage() {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
      <Overview />
    </Suspense>
  );
}

async function since(days: number) {
  return new Date(Date.now() - days * DAY);
}

async function Overview() {
  const session = await requireSuperAdmin();
  const pdb = platformDb();
  const monthAgo = await since(30);
  const [schools, byStatus, users, students, posts30, storage, storageBySchool, moduleRows, recentSchools, recentAudit] = await Promise.all([
    pdb.school.count(),
    pdb.school.groupBy({ by: ["status"], _count: true }),
    pdb.membership.count(),
    pdb.student.count({ where: { status: "ACTIVE" } }),
    pdb.post.count({ where: { status: "PUBLISHED", publishedAt: { gte: monthAgo } } }),
    pdb.storedFile.aggregate({ _sum: { size: true } }),
    pdb.storedFile.groupBy({ by: ["schoolId"], _sum: { size: true }, orderBy: { _sum: { size: "desc" } }, take: 5 }),
    pdb.schoolModule.groupBy({ by: ["module", "enabled"], _count: true }),
    pdb.school.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, name: true, code: true, createdAt: true, status: true } }),
    pdb.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, select: { id: true, action: true, createdAt: true, school: { select: { name: true, id: true } } } }),
  ]);
  const names = new Map(
    (await pdb.school.findMany({ where: { id: { in: storageBySchool.map((s) => s.schoolId) } }, select: { id: true, name: true } })).map((s) => [s.id, s.name]),
  );
  const status = (k: string) => byStatus.find((b) => b.status === k)?._count ?? 0;
  const quota = quotaBytes();
  // modules in use: explicit rows override each module's default
  const adoption = MODULE_KEYS.map((k) => {
    const on = moduleRows.find((r) => r.module === k && r.enabled)?._count ?? 0;
    const off = moduleRows.find((r) => r.module === k && !r.enabled)?._count ?? 0;
    const count = MODULES[k].default ? schools - off : on;
    return { key: k, label: MODULES[k].label.replace(/\s*\(.*\)$/, ""), count };
  }).sort((a, b) => b.count - a.count);
  const firstName = session.user.name.split(" ")[0];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`สวัสดี ${firstName}`}
        description={`ภาพรวมแพลตฟอร์ม ณ ${formatThaiDate(new Date(), { time: true })}`}
        actions={
          <Link href="/admin/schools#add-school" className={btn("primary")}>
            <AppIcon name="add" className="h-4 w-4" /> เพิ่มโรงเรียน
          </Link>
        }
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="โรงเรียนทั้งหมด" value={fmt.format(schools)} icon="school" tone="blue" href="/admin/schools" note={`ใช้งาน ${fmt.format(status("ACTIVE"))} · ผ่อนผัน ${fmt.format(status("GRACE"))} · ระงับ ${fmt.format(status("SUSPENDED"))}`} />
        <StatCard label="บัญชีผู้ใช้ในโรงเรียน" value={fmt.format(users)} icon="staff" tone="violet" />
        <StatCard label="นักเรียนที่กำลังศึกษา" value={fmt.format(students)} icon="student" tone="green" />
        <StatCard label="ข่าวเผยแพร่ 30 วันล่าสุด" value={fmt.format(posts30)} icon="news" tone="amber" />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3" title="พื้นที่เก็บไฟล์" icon="folder" description={`รวมทั้งแพลตฟอร์ม ${size(storage._sum.size ?? 0)} · โควตาต่อโรงเรียน ${size(quota)}`}>
          {storageBySchool.length === 0 ? (
            <p className="text-sm text-zinc-500">ยังไม่มีข้อมูล — ให้โรงเรียนกด “ตรวจนับจากที่เก็บจริง” ในหน้าไฟล์และพื้นที่ หรืออัปโหลดไฟล์ใหม่</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {storageBySchool.map((s) => {
                const used = s._sum.size ?? 0;
                const pct = Math.min(100, (used / quota) * 100);
                return (
                  <li key={s.schoolId}>
                    <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                      <Link href={`/admin/schools/${s.schoolId}`} className="min-w-0 truncate font-medium hover:underline">
                        {names.get(s.schoolId) ?? "—"}
                      </Link>
                      <span className="shrink-0 tabular-nums text-zinc-500">
                        {size(used)} · {pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div className={`h-full rounded-full ${pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-blue-500"}`} style={{ width: `${Math.max(pct, 1)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2" title="ระบบย่อยที่โรงเรียนเปิดใช้" icon="modules">
          <ul className="flex flex-col gap-2.5">
            {adoption.map((m) => (
              <li key={m.key} className="flex items-center gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate">{m.label}</span>
                <span className="w-24 shrink-0">
                  <span className="block h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${schools ? (m.count / schools) * 100 : 0}%` }} />
                  </span>
                </span>
                <span className="w-10 shrink-0 text-right tabular-nums text-zinc-500">{fmt.format(m.count)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="โรงเรียนที่เพิ่มล่าสุด"
          icon="school"
          bodyClassName=""
          actions={
            <Link href="/admin/schools" className="text-sm font-medium text-blue-700 hover:underline dark:text-blue-400">
              ดูทั้งหมด
            </Link>
          }
        >
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {recentSchools.map((s) => (
              <li key={s.id}>
                <Link href={`/admin/schools/${s.id}`} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{s.name}</span>
                    <span className="font-mono text-xs text-zinc-500">{s.code}</span>
                  </span>
                  <span className="shrink-0 text-xs text-zinc-500">{formatThaiDate(s.createdAt, { short: true })}</span>
                  <Badge tone={s.status === "ACTIVE" ? "green" : s.status === "GRACE" ? "amber" : "red"}>{s.status === "ACTIVE" ? "ใช้งาน" : s.status === "GRACE" ? "ผ่อนผัน" : "ระงับ"}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title="กิจกรรมล่าสุด"
          icon="clock"
          bodyClassName=""
          actions={
            <Link href="/admin/audit" className="text-sm font-medium text-blue-700 hover:underline dark:text-blue-400">
              ดูทั้งหมด
            </Link>
          }
        >
          {recentAudit.length === 0 ? (
            <p className="px-5 py-6 text-sm text-zinc-500">ยังไม่มีกิจกรรม</p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {recentAudit.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{actionLabel(a.action)}</span>
                    <span className="block truncate text-xs text-zinc-500">{a.school.name}</span>
                  </span>
                  <span className="shrink-0 text-xs text-zinc-500">{formatThaiDate(a.createdAt, { short: true, time: true })}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
