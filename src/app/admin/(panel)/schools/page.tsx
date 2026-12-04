import { Suspense } from "react";
import Link from "next/link";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { PageHeader } from "@/components/backoffice/page-header";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { CreateSchoolForm } from "./create-school-form";
import { AFFILIATIONS, isAffiliation } from "@/core/school-info/meta";
import type { Prisma } from "@/generated/prisma/client";

const STATUS_LABEL = { ACTIVE: "ใช้งาน", GRACE: "ผ่อนผัน", SUSPENDED: "ระงับ" } as const;

const select = "h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const STATUS_TONE = { ACTIVE: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300", GRACE: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300", SUSPENDED: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300" } as const;
const fmt = new Intl.NumberFormat("th-TH");

export default function SchoolsPage({ searchParams }: PageProps<"/admin/schools">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
      <AdminContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminContent({ searchParams }: { searchParams: PageProps<"/admin/schools">["searchParams"] }) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = one("q").trim().slice(0, 100);
  const province = /^\d{2}$/.test(one("province")) ? Number(one("province")) : null;
  const affiliation = isAffiliation(one("affiliation")) ? one("affiliation") : "";
  const area = /^[0-9a-f-]{36}$/i.test(one("area")) ? one("area") : "";

  const where: Prisma.SchoolWhereInput = {
    ...(q && { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { startsWith: q } }] }),
    ...(province && { provinceCode: province }),
    ...(affiliation && { affiliation: affiliation as keyof typeof AFFILIATIONS }),
    ...(area && { educationAreaId: area }),
  };
  const pdb = platformDb();
  const [schools, total, usedProvinces, areas, byStatus, users, openAnnouncements] = await Promise.all([
    pdb.school.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { memberships: true } },
        province: { select: { nameTh: true } },
        educationArea: { select: { name: true } },
      },
    }),
    pdb.school.count(),
    pdb.province.findMany({ where: { schools: { some: {} } }, orderBy: { nameTh: "asc" }, select: { code: true, nameTh: true } }),
    pdb.educationArea.findMany({ where: { schools: { some: {} } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    pdb.school.groupBy({ by: ["status"], _count: true }),
    pdb.membership.count(),
    pdb.announcement.count({ where: { OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] } }),
  ]);
  const filtered = Boolean(q || province || affiliation || area);
  const statusCount = (k: string) => byStatus.find((b) => b.status === k)?._count ?? 0;
  const stats: { label: string; value: number; icon: IconName; tone: string }[] = [
    { label: "โรงเรียนทั้งหมด", value: total, icon: "school", tone: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
    { label: "ใช้งานอยู่", value: statusCount("ACTIVE"), icon: "check", tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
    { label: "ผ่อนผัน / ระงับ", value: statusCount("GRACE") + statusCount("SUSPENDED"), icon: "alert", tone: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
    { label: "บัญชีผู้ใช้ในโรงเรียน", value: users, icon: "staff", tone: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" },
  ];

  return (
    <div>
      <PageHeader
        title="โรงเรียนทั้งหมด"
        description={`ประกาศที่กำลังแสดง ${fmt.format(openAnnouncements)} รายการ · จัดการโรงเรียน สังกัด และสถานะการใช้งาน`}
        actions={
          <a href="#add-school" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">
            <AppIcon name="add" className="h-4 w-4" /> เพิ่มโรงเรียน
          </a>
        }
      />

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((st) => (
          <div key={st.label} className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${st.tone}`}>
              <AppIcon name={st.icon} className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-bold leading-tight tabular-nums">{fmt.format(st.value)}</span>
              <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{st.label}</span>
            </span>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <form className="flex flex-wrap items-center gap-2 border-b border-zinc-100 p-4 dark:border-zinc-800">
          <div className="relative min-w-48 flex-1">
            <AppIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input name="q" defaultValue={q} placeholder="ค้นชื่อหรือรหัสโรงเรียน" className={`${select} w-full pl-9`} />
          </div>
          <select name="province" defaultValue={province ?? ""} className={select} aria-label="จังหวัด">
            <option value="">ทุกจังหวัด</option>
            {usedProvinces.map((p) => (
              <option key={p.code} value={p.code}>
                {p.nameTh}
              </option>
            ))}
          </select>
          <select name="affiliation" defaultValue={affiliation} className={select} aria-label="สังกัด">
            <option value="">ทุกสังกัด</option>
            {Object.entries(AFFILIATIONS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select name="area" defaultValue={area} className={select} aria-label="เขตพื้นที่">
            <option value="">ทุกเขตพื้นที่</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <button className="h-10 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white">กรอง</button>
          {filtered && (
            <Link href="/admin/schools" className="px-2 text-sm text-blue-700 hover:underline dark:text-blue-400">
              ล้างตัวกรอง
            </Link>
          )}
        </form>
        <p className="px-4 pt-3 text-xs text-zinc-500 dark:text-zinc-400">{filtered ? `พบ ${fmt.format(schools.length)} จาก ${fmt.format(total)} โรงเรียน` : `${fmt.format(total)} โรงเรียน`}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-zinc-500 dark:text-zinc-400">
              <tr className="border-b border-zinc-100 dark:border-zinc-800">
                <th className="px-4 py-3 font-medium">โรงเรียน</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">จังหวัด</th>
                <th className="hidden px-4 py-3 font-medium lg:table-cell">สังกัด / เขต</th>
                <th className="hidden px-4 py-3 text-right font-medium sm:table-cell">ผู้ใช้</th>
                <th className="px-4 py-3 font-medium">สถานะ</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {schools.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-zinc-500">
                    ไม่พบโรงเรียนตามตัวกรอง
                  </td>
                </tr>
              )}
              {schools.map((s) => (
                <tr key={s.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                  <td className="px-4 py-3">
                    <Link href={`/admin/schools/${s.id}`} className="font-medium hover:underline">
                      {s.name}
                    </Link>
                    <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <a href={`/${s.code}`} target="_blank" rel="noopener" className="font-mono text-blue-700 hover:underline dark:text-blue-400">
                        {s.code}
                      </a>
                      <span className="md:hidden">{s.province?.nameTh}</span>
                    </span>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">{s.province?.nameTh ?? <span className="text-zinc-400">—</span>}</td>
                  <td className="hidden px-4 py-3 lg:table-cell">
                    {s.affiliation ? AFFILIATIONS[s.affiliation] : <span className="text-zinc-400">—</span>}
                    {s.educationArea && <span className="block text-xs text-zinc-500">{s.educationArea.name}</span>}
                  </td>
                  <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">{fmt.format(s._count.memberships)}</td>
                  <td className="px-4 py-3">
                    <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_TONE[s.status]}`}>{STATUS_LABEL[s.status]}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/admin/schools/${s.id}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10">
                      แก้ไข
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="add-school" className="mt-6 scroll-mt-24 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-1 text-lg font-semibold">เพิ่มโรงเรียน</h2>
        <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">สร้างโรงเรียนพร้อมบัญชีแอดมินโรงเรียนคนแรก</p>
        <CreateSchoolForm />
      </section>
    </div>
  );
}
