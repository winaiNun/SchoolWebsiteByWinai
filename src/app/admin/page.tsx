import { Suspense } from "react";
import Link from "next/link";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { CreateSchoolForm } from "./create-school-form";

const STATUS_LABEL = { ACTIVE: "ใช้งาน", GRACE: "ผ่อนผัน", SUSPENDED: "ระงับ" } as const;

export default function AdminPage() {
  return (
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
      <AdminContent />
    </Suspense>
  );
}

async function AdminContent() {
  const session = await requireSuperAdmin();
  const schools = await platformDb().school.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { memberships: true } } },
  });

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 p-6">
      <header className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div>
          <p className="text-sm text-zinc-500">แอดมินใหญ่</p>
          <h1 className="text-xl font-bold">{session.user.name}</h1>
        </div>
        <div className="flex items-center gap-3">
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
        <h2 className="mb-2 font-semibold">โรงเรียนทั้งหมด ({schools.length})</h2>
        <div className="overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left dark:bg-zinc-900">
              <tr>
                <th className="px-3 py-2">รหัส</th>
                <th className="px-3 py-2">ชื่อ</th>
                <th className="px-3 py-2">ผู้ใช้</th>
                <th className="px-3 py-2">สถานะ</th>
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
                  <td className="px-3 py-2">{s.name}</td>
                  <td className="px-3 py-2">{s._count.memberships}</td>
                  <td className="px-3 py-2">{STATUS_LABEL[s.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
