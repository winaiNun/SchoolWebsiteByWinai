import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { formatThaiDate } from "@/core/thai-date";
import { BackLink } from "@/components/back-link";
import { DmcUploadForm } from "./upload-form";

const fmt = new Intl.NumberFormat("th-TH");
const STATUS = {
  DRAFT: { text: "รอตรวจ/ยืนยัน", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  CONFIRMED: { text: "นำเข้าแล้ว", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  CANCELLED: { text: "ยกเลิก", cls: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400" },
} as const;

export default function ImportPage({ params }: PageProps<"/[schoolCode]/manage/students/import">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[schoolCode]/manage/students/import">["params"] }) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.students) notFound();
  const imports = await tenantDb(school.id).dmcImport.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, year: true, round: true, dataDate: true, fileName: true, status: true, summary: true, createdAt: true },
  });

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <BackLink href={`/${schoolCode}/manage/students`}>นักเรียน</BackLink>
      <div>
        <h1 className="text-xl font-bold">นำเข้ารายชื่อนักเรียนจาก DMC</h1>
        <p className="text-sm text-zinc-500">ปีละ 2 รอบ: 10 มิ.ย. (ภาคเรียนที่ 1) และ 10 พ.ย. (ภาคเรียนที่ 2) · อัปโหลด → ตรวจ → ยืนยัน ยังไม่มีอะไรเปลี่ยนจนกว่าจะกดยืนยัน</p>
      </div>
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <DmcUploadForm schoolCode={schoolCode} />
        <ol className="mt-4 grid gap-2 text-sm text-zinc-600 sm:grid-cols-3 dark:text-zinc-400">
          <li><b>1.</b> DMC → รายงาน → ข้อมูลนักเรียนรายบุคคล → ส่งออก Excel</li>
          <li><b>2.</b> อัปโหลดที่นี่ ระบบตรวจเลขบัตร ชั้น ห้อง วันเกิด และเทียบกับรายชื่อเดิม</li>
          <li><b>3.</b> ตรวจกลุ่ม ใหม่/ย้ายเข้า/ย้ายออก แล้วกดยืนยัน</li>
        </ol>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">ประวัติการนำเข้า</h2>
        {imports.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">ยังไม่เคยนำเข้า</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 text-left dark:bg-zinc-800/50">
                <tr>
                  <th className="px-3 py-2">ปี / รอบ</th>
                  <th className="px-3 py-2">ข้อมูล ณ</th>
                  <th className="px-3 py-2">ไฟล์</th>
                  <th className="px-3 py-2">สถานะ</th>
                  <th className="px-3 py-2 text-right">นักเรียน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {imports.map((i) => {
                  const s = (i.summary ?? {}) as Record<string, number>;
                  const total = ["INITIAL", "NEW", "TRANSFER_IN", "RETURNED", "CONTINUE", "REPEATED", "CHANGED", "UNCHANGED"].reduce((n, k) => n + (s[k] ?? 0), 0);
                  return (
                    <tr key={i.id}>
                      <td className="px-3 py-2">
                        {i.status === "DRAFT" ? (
                          <Link href={`/${schoolCode}/manage/students/import/${i.id}`} className="font-medium text-blue-700 hover:underline dark:text-blue-400">
                            {i.year} / {i.round}
                          </Link>
                        ) : (
                          `${i.year} / ${i.round}`
                        )}
                      </td>
                      <td className="px-3 py-2">{formatThaiDate(i.dataDate, { short: true })}</td>
                      <td className="max-w-48 truncate px-3 py-2 text-zinc-500">{i.fileName}</td>
                      <td className="px-3 py-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS[i.status].cls}`}>{STATUS[i.status].text}</span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{i.status === "CONFIRMED" ? fmt.format(total) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
