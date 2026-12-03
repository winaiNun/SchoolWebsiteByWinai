import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { classify, ROW_KIND, type Planned, type RowKind } from "@/core/students/dmc-import";
import type { DmcError, DmcRow } from "@/core/students/dmc-parse";
import { classLabel } from "@/core/students/grades";
import { formatThaiDate } from "@/core/thai-date";
import { BackLink } from "@/components/back-link";
import { AppIcon } from "@/components/icons/registry";
import { cancelImport, updateDraftMeta } from "../../actions";
import { ConfirmImportForm } from "./confirm-form";

const fmt = new Intl.NumberFormat("th-TH");
const SHOW = 200;
const ORDER: RowKind[] = ["INITIAL", "NEW", "TRANSFER_IN", "RETURNED", "CONTINUE", "REPEATED", "CHANGED", "UNCHANGED"];
const TONE: Record<RowKind, string> = {
  INITIAL: "border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200",
  NEW: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200",
  TRANSFER_IN: "border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-200",
  RETURNED: "border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-200",
  CONTINUE: "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200",
  REPEATED: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200",
  CHANGED: "border-zinc-300 bg-zinc-50 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-zinc-100",
  UNCHANGED: "border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300",
};
const input = "rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export default function ImportCheckPage({ params }: PageProps<"/[schoolCode]/manage/students/import/[importId]">) {
  return (
    <Suspense fallback={<p>กำลังตรวจ…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[schoolCode]/manage/students/import/[importId]">["params"] }) {
  const { schoolCode, importId } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!/^[0-9a-f-]{36}$/i.test(importId)) notFound();
  const tdb = tenantDb(school.id);
  const imp = await tdb.dmcImport.findUnique({ where: { id: importId } });
  if (!imp) notFound();
  if (imp.status !== "DRAFT" || !imp.rows) redirect(`/${schoolCode}/manage/students/import`);

  const rows = imp.rows as unknown as DmcRow[];
  const errors = (imp.errors ?? []) as DmcError[];
  const meta = (imp.summary ?? {}) as { fileSchoolCode?: string | null; guessed?: boolean };
  const [{ planned, missing, counts }, schoolRow] = await Promise.all([
    classify(school.id, rows, imp.year),
    tdb.school.findUnique({ where: { id: school.id }, select: { dmcCode: true } }),
  ]);
  const dmcCode = schoolRow?.dmcCode ?? null;
  const wrongSchool = Boolean(dmcCode && meta.fileSchoolCode && dmcCode !== meta.fileSchoolCode);
  const finalCount = missing.filter((m) => m.finalGrade).length;

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <BackLink href={`/${schoolCode}/manage/students/import`}>นำเข้าจาก DMC</BackLink>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">ตรวจก่อนนำเข้า</h1>
          <p className="text-sm text-zinc-500">
            {imp.fileName} · อ่านได้ {fmt.format(rows.length)} คน{errors.length > 0 && ` · อ่านไม่ได้ ${fmt.format(errors.length)} แถว`}
          </p>
        </div>
        <form action={cancelImport.bind(null, schoolCode)}>
          <input type="hidden" name="id" value={imp.id} />
          <button className="text-sm text-red-700 hover:underline dark:text-red-400">ยกเลิกการนำเข้านี้</button>
        </form>
      </div>

      {/* Year / round */}
      <form action={updateDraftMeta.bind(null, schoolCode)} className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
        <input type="hidden" name="id" value={imp.id} />
        <label className="flex flex-col gap-1">
          ปีการศึกษา
          <input name="year" type="number" min={2550} max={2650} defaultValue={imp.year >= 2550 ? imp.year : ""} required className={`${input} w-28`} />
        </label>
        <label className="flex flex-col gap-1">
          รอบ
          <select name="round" defaultValue={imp.round} className={input}>
            <option value={1}>รอบ 1 — 10 มิ.ย. (ภาคเรียนที่ 1)</option>
            <option value={2}>รอบ 2 — 10 พ.ย. (ภาคเรียนที่ 2)</option>
            <option value={3}>รอบ 3 — สิ้นปีการศึกษา</option>
          </select>
        </label>
        <button className="rounded-md border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">เปลี่ยน</button>
        <p className="basis-full text-zinc-500">
          ข้อมูล ณ <b className="text-zinc-800 dark:text-zinc-200">{formatThaiDate(imp.dataDate)}</b>
          {meta.guessed ? " (อ่านจากชื่อไฟล์)" : " — ชื่อไฟล์ไม่บอกปี/รอบ กรุณาตรวจ"}
        </p>
      </form>

      {wrongSchool && (
        <p className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200">
          <AppIcon name="alert" className="h-5 w-5 shrink-0" /> รหัสโรงเรียนในไฟล์ ({meta.fileSchoolCode}) ไม่ตรงกับโรงเรียนนี้ ({dmcCode}) — อาจเป็นไฟล์ของโรงเรียนอื่น นำเข้าไม่ได้
        </p>
      )}

      {/* Summary tiles */}
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ORDER.filter((k) => counts[k] > 0).map((k) => (
          <a key={k} href={`#g-${k}`} title={ROW_KIND[k].hint} className={`rounded-xl border px-3 py-2 ${TONE[k]}`}>
            <span className="block text-2xl font-bold tabular-nums">{fmt.format(counts[k])}</span>
            <span className="text-sm">{ROW_KIND[k].text}</span>
          </a>
        ))}
        {missing.length > 0 && (
          <a href="#missing" className="rounded-xl border border-orange-300 bg-orange-50 px-3 py-2 text-orange-900 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-200">
            <span className="block text-2xl font-bold tabular-nums">{fmt.format(missing.length)}</span>
            <span className="text-sm">ไม่มีชื่อในไฟล์นี้</span>
          </a>
        )}
        {errors.length > 0 && (
          <a href="#errors" className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200">
            <span className="block text-2xl font-bold tabular-nums">{fmt.format(errors.length)}</span>
            <span className="text-sm">อ่านไม่ได้</span>
          </a>
        )}
      </section>

      {/* Groups */}
      {ORDER.filter((k) => counts[k] > 0 && k !== "UNCHANGED").map((k) => (
        <Group key={k} kind={k} items={planned.filter((p) => p.kind === k)} />
      ))}

      {errors.length > 0 && (
        <details id="errors" open className="rounded-xl border border-red-200 bg-white dark:border-red-900 dark:bg-zinc-900">
          <summary className="cursor-pointer px-4 py-3 font-semibold text-red-800 dark:text-red-300">แถวที่อ่านไม่ได้ ({fmt.format(errors.length)}) — แก้ใน DMC แล้วส่งออกใหม่</summary>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {errors.slice(0, SHOW).map((e) => (
                <tr key={e.line}>
                  <td className="w-20 px-4 py-1.5 text-zinc-500">แถว {e.line}</td>
                  <td className="px-4 py-1.5">{e.name ?? "—"}</td>
                  <td className="px-4 py-1.5 text-red-700 dark:text-red-400">{e.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}

      <ConfirmImportForm
        schoolCode={schoolCode}
        importId={imp.id}
        missing={missing.map((m) => ({ ...m, label: m.grade && m.room ? classLabel(m.grade, m.room) : "—" }))}
        finalCount={finalCount}
        needSchoolConfirm={!dmcCode}
        fileSchoolCode={meta.fileSchoolCode ?? null}
        disabled={wrongSchool || imp.year < 2550}
        total={rows.length}
      />
    </div>
  );
}

function Group({ kind, items }: { kind: RowKind; items: Planned[] }) {
  return (
    <details id={`g-${kind}`} open={items.length <= 30} className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <summary className="cursor-pointer px-4 py-3">
        <span className="font-semibold">{ROW_KIND[kind].text}</span> <span className="text-zinc-500">({fmt.format(items.length)})</span>
        <span className="ml-2 text-xs text-zinc-500">{ROW_KIND[kind].hint}</span>
      </summary>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-1.5">เลขประจำตัว</th>
              <th className="px-4 py-1.5">ชื่อ-สกุล</th>
              <th className="px-4 py-1.5">ชั้น/ห้อง</th>
              <th className="px-4 py-1.5">รายละเอียด</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {items.slice(0, SHOW).map((p) => (
              <tr key={p.row.line}>
                <td className="px-4 py-1.5 font-mono">{p.row.studentCode}</td>
                <td className="px-4 py-1.5">
                  {p.row.prefix}
                  {p.row.firstName} {p.row.lastName}
                </td>
                <td className="px-4 py-1.5">{classLabel(p.row.grade, p.row.room)}</td>
                <td className="px-4 py-1.5 text-zinc-500">{p.changes.join(" · ") || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {items.length > SHOW && <p className="px-4 py-2 text-xs text-zinc-500">แสดง {SHOW} จาก {fmt.format(items.length)} คน</p>}
      </div>
    </details>
  );
}
