import { Suspense } from "react";
import Link from "next/link";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { listProvinces } from "@/core/school-info/geo";
import { AREA_KINDS } from "@/core/school-info/meta";
import { deleteEducationArea } from "../schools/actions";
import { AreaForm } from "./area-form";

export default function EducationAreasPage() {
  return (
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireSuperAdmin();
  const [areas, provinces] = await Promise.all([
    platformDb().educationArea.findMany({
      orderBy: [{ kind: "asc" }, { name: "asc" }],
      include: { province: { select: { nameTh: true } }, _count: { select: { schools: true } } },
    }),
    listProvinces(),
  ]);

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 p-6">
      <Link href="/admin" className="text-sm text-blue-700 underline dark:text-blue-400">
        ← แอดมินใหญ่
      </Link>
      <h1 className="mt-2 text-xl font-bold">เขตพื้นที่การศึกษา ({areas.length})</h1>
      <p className="text-sm text-zinc-500">ยังไม่มีรายชื่อทางการแบบเปิดให้ดึงอัตโนมัติ — เพิ่มเฉพาะเขตที่มีโรงเรียนใช้งาน (สพป. 183 เขต, สพม. 62 เขต)</p>

      <section className="mt-6 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="mb-3 font-semibold">เพิ่มเขตพื้นที่</h2>
        <AreaForm provinces={provinces} />
      </section>

      <div className="mt-6 overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left dark:bg-zinc-900">
            <tr>
              <th className="px-3 py-2">ประเภท</th>
              <th className="px-3 py-2">ชื่อ</th>
              <th className="px-3 py-2">จังหวัด</th>
              <th className="px-3 py-2">โรงเรียน</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {areas.map((a) => (
              <tr key={a.id}>
                <td className="px-3 py-2">{AREA_KINDS[a.kind]}</td>
                <td className="px-3 py-2">{a.name}</td>
                <td className="px-3 py-2">{a.province?.nameTh ?? "—"}</td>
                <td className="px-3 py-2">{a._count.schools}</td>
                <td className="px-3 py-2 text-right">
                  {a._count.schools === 0 && (
                    <form action={deleteEducationArea}>
                      <input type="hidden" name="id" value={a.id} />
                      <button className="text-red-700 hover:underline dark:text-red-400">ลบ</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {areas.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-zinc-500">
                  ยังไม่มีเขตพื้นที่
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
