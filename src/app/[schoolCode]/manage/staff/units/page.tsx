import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { UNIT_KIND, type UnitKindKey } from "@/core/staff/meta";
import { AppIcon } from "@/components/icons/registry";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteUnit, moveUnit, saveUnit } from "../actions";
import { StaffTabs } from "../staff-tabs";

const box = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const iconBtn = "flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800";

export default function UnitsPage(props: PageProps<"/[schoolCode]/manage/staff/units">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/[schoolCode]/manage/staff/units">) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!(await getSite(schoolCode))?.modules.staff) notFound();
  const tdb = tenantDb(school.id);
  const [units, pending] = await Promise.all([
    tdb.orgUnit.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], include: { _count: { select: { assignments: true } } } }),
    tdb.staff.count({ where: { status: "PENDING" } }),
  ]);
  const save = saveUnit.bind(null, schoolCode);
  const move = moveUnit.bind(null, schoolCode);
  const remove = deleteUnit.bind(null, schoolCode);

  return (
    <div className="flex flex-col gap-5">
      <StaffTabs schoolCode={schoolCode} current="/units" pending={pending} />
      <form action={save} className="grid gap-2 rounded-xl border border-zinc-200 bg-white p-3 sm:grid-cols-[1fr_14rem_auto] dark:border-zinc-800 dark:bg-zinc-900">
        <input name="name" required maxLength={120} placeholder="ชื่อกลุ่ม/ฝ่าย เช่น กลุ่มบริหารวิชาการ" className={box} aria-label="ชื่อกลุ่ม" />
        <select name="kind" defaultValue="SUBJECT" className={box} aria-label="ประเภท">
          {Object.entries(UNIT_KIND).map(([k, t]) => (
            <option key={k} value={k}>
              {t}
            </option>
          ))}
        </select>
        <button className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          <AppIcon name="add" className="h-4 w-4" /> เพิ่มกลุ่ม
        </button>
      </form>

      {(Object.keys(UNIT_KIND) as UnitKindKey[]).map((kind) => {
        const list = units.filter((u) => u.kind === kind);
        if (list.length === 0) return null;
        return (
          <section key={kind} className="flex flex-col gap-2">
            <h2 className="font-semibold">{UNIT_KIND[kind]}</h2>
            <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
              {list.map((u, i) => (
                <li key={u.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
                  <form action={move} className="flex shrink-0 gap-0.5">
                    <input type="hidden" name="id" value={u.id} />
                    <button name="dir" value="up" disabled={i === 0} className={iconBtn} aria-label={`เลื่อน ${u.name} ขึ้น`}>
                      <AppIcon name="chevron" className="h-4 w-4 -rotate-90" />
                    </button>
                    <button name="dir" value="down" disabled={i === list.length - 1} className={iconBtn} aria-label={`เลื่อน ${u.name} ลง`}>
                      <AppIcon name="chevron" className="h-4 w-4 rotate-90" />
                    </button>
                  </form>
                  <form action={save} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <input name="name" defaultValue={u.name} required maxLength={120} className={`${box} min-w-0 flex-1`} aria-label="ชื่อกลุ่ม" />
                    <select name="kind" defaultValue={u.kind} className={box} aria-label="ประเภท">
                      {Object.entries(UNIT_KIND).map(([k, t]) => (
                        <option key={k} value={k}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs text-zinc-500">{u._count.assignments} คน</span>
                    <button className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">บันทึก</button>
                  </form>
                  <form action={remove}>
                    <input type="hidden" name="id" value={u.id} />
                    <ConfirmButton message={`ลบกลุ่ม “${u.name}”?`} detail="บุคลากรไม่ถูกลบ เพียงออกจากกลุ่มนี้" confirmText="ลบกลุ่ม" className={`${iconBtn} text-red-600 dark:text-red-400`}>
                      <AppIcon name="delete" className="h-4 w-4" />
                    </ConfirmButton>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {units.length === 0 && <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">ยังไม่มีกลุ่ม/ฝ่าย</p>}
    </div>
  );
}
