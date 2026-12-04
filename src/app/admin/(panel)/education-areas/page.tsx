import { Suspense } from "react";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { listProvinces } from "@/core/school-info/geo";
import { AREA_KINDS } from "@/core/school-info/meta";
import { deleteEducationArea } from "../schools/actions";
import { AreaForm } from "./area-form";
import { PageHeader } from "@/components/backoffice/page-header";
import { Card } from "@/components/backoffice/ui";

export default function EducationAreasPage() {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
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
    <div className="w-full max-w-4xl">
      <PageHeader title={`เขตพื้นที่การศึกษา (${areas.length})`} description="ยังไม่มีรายชื่อทางการแบบเปิดให้ดึงอัตโนมัติ — เพิ่มเฉพาะเขตที่มีโรงเรียนใช้งาน (สพป. 183 เขต, สพม. 62 เขต)" />

      <Card title="เพิ่มเขตพื้นที่" icon="add">
        <AreaForm provinces={provinces} />
      </Card>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-100 text-left text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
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
    </div>
  );
}
