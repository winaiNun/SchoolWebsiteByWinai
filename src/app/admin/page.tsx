import { Suspense } from "react";
import Link from "next/link";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { CreateSchoolForm } from "./create-school-form";
import { AFFILIATIONS, isAffiliation } from "@/core/school-info/meta";
import type { Prisma } from "@/generated/prisma/client";

const STATUS_LABEL = { ACTIVE: "ใช้งาน", GRACE: "ผ่อนผัน", SUSPENDED: "ระงับ" } as const;

const select = "rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
      <AdminContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminContent({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const session = await requireSuperAdmin();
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
  const [schools, total, usedProvinces, areas] = await Promise.all([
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
  ]);
  const filtered = Boolean(q || province || affiliation || area);

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 p-6">
      <header className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div>
          <p className="text-sm text-zinc-500">แอดมินใหญ่</p>
          <h1 className="text-xl font-bold">{session.user.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/announcements" className="text-sm text-blue-700 underline dark:text-blue-400">ประกาศ</Link>
          <Link href="/admin/education-areas" className="text-sm text-blue-700 underline dark:text-blue-400">เขตพื้นที่</Link>
          <Link href="/admin/icons" className="text-sm text-blue-700 underline dark:text-blue-400">คลังไอคอน</Link>
          <ThemeToggle texts={{ title: "โหมดการแสดงผล", light: "โหมดสว่าง", dark: "โหมดมืด", system: "ตามการตั้งค่าเครื่อง" }} />
          <SignOutButton redirectTo="/admin/login" />
        </div>
      </header>

      <section className="mt-6 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="mb-3 font-semibold">เพิ่มโรงเรียน</h2>
        <CreateSchoolForm />
      </section>

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">
          โรงเรียนทั้งหมด ({filtered ? `${schools.length} จาก ${total}` : total})
        </h2>
        <form className="mb-3 flex flex-wrap items-center gap-2">
          <input name="q" defaultValue={q} placeholder="ค้นชื่อ / รหัส" className={`${select} w-44`} />
          <select name="province" defaultValue={province ?? ""} className={select}>
            <option value="">ทุกจังหวัด</option>
            {usedProvinces.map((p) => (
              <option key={p.code} value={p.code}>
                {p.nameTh}
              </option>
            ))}
          </select>
          <select name="affiliation" defaultValue={affiliation} className={select}>
            <option value="">ทุกสังกัด</option>
            {Object.entries(AFFILIATIONS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select name="area" defaultValue={area} className={select}>
            <option value="">ทุกเขตพื้นที่</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <button className="rounded-md bg-zinc-800 px-3 py-1.5 text-sm text-white hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900">กรอง</button>
          {filtered && (
            <Link href="/admin" className="text-sm text-blue-700 underline dark:text-blue-400">
              ล้าง
            </Link>
          )}
        </form>
        <div className="overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left dark:bg-zinc-900">
              <tr>
                <th className="px-3 py-2">รหัส</th>
                <th className="px-3 py-2">ชื่อ</th>
                <th className="px-3 py-2">จังหวัด</th>
                <th className="px-3 py-2">สังกัด / เขต</th>
                <th className="px-3 py-2">ผู้ใช้</th>
                <th className="px-3 py-2">สถานะ</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {schools.map((s) => (
                <tr key={s.id}>
                  <td className="px-3 py-2 font-mono">
                    <Link href={`/${s.code}`} className="text-blue-700 underline dark:text-blue-400">
                      {s.code}
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    <Link href={`/admin/schools/${s.id}`} className="hover:underline">
                      {s.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{s.province?.nameTh ?? <span className="text-zinc-400">—</span>}</td>
                  <td className="px-3 py-2">
                    {s.affiliation ? AFFILIATIONS[s.affiliation] : <span className="text-zinc-400">—</span>}
                    {s.educationArea && <span className="block text-xs text-zinc-500">{s.educationArea.name}</span>}
                  </td>
                  <td className="px-3 py-2">{s._count.memberships}</td>
                  <td className="px-3 py-2">{STATUS_LABEL[s.status]}</td>
                  <td className="px-3 py-2 text-right">
                    <Link href={`/admin/schools/${s.id}`} className="text-blue-700 underline dark:text-blue-400">
                      แก้ไข
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
