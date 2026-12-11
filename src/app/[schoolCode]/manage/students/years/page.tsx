import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { formatThaiDate } from "@/core/thai-date";
import { GRADE_LEVELS } from "@/core/students/grades";
import { planNewYear } from "@/core/years/new-year";
import { TERM_NAME, currentTerm, defaultTerms } from "@/core/years/terms";
import { AppIcon } from "@/components/icons/registry";
import { ConfirmButton } from "@/components/confirm-button";
import { cancelNewYear, createManualAcademicYear, deleteAcademicYear, runNewYear, saveTerms, setCurrentYear } from "../actions";
import { ManualYearForm, NewYearForm, TermsForm } from "./year-forms";
import { PageHeader } from "@/components/backoffice/page-header";

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function YearsPage(props: PageProps<"/[schoolCode]/manage/students/years">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/[schoolCode]/manage/students/years">) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!(await getSite(schoolCode))?.modules.students) notFound();
  const tdb = tenantDb(school.id);
  const [years, plan] = await Promise.all([
    tdb.academicYear.findMany({
      orderBy: { year: "desc" },
      include: {
        terms: { orderBy: { number: "asc" } },
        _count: {
          select: {
            enrollments: true,
            classrooms: true,
            imports: { where: { status: "CONFIRMED" } },
            timetableSlots: true,
            courseEnrollments: true,
          },
        },
      },
    }),
    planNewYear(school.id),
  ]);
  const cur = years.find((y) => y.isCurrent);
  const now = cur ? currentTerm(cur.terms) : null;
  // a wizard-made year waiting for its first DMC import: don't offer another new year yet
  const waiting = Boolean(cur && (cur.setup as { prevCurrentId?: string } | null)?.prevCurrentId && cur._count.imports === 0);

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <PageHeader
        title="ปีการศึกษาและภาคเรียน"
        description={
          <>
            ปีปัจจุบัน {cur ? <b>{cur.year}</b> : "—"}
            {now && <> · ขณะนี้ {TERM_NAME[now.number]}</>} · ระบบอื่น (เช็คชื่อ คะแนน PA) ใช้ปีและภาคเรียนจากหน้านี้
          </>
        }
      />

      {waiting && cur && (
        <p className="flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AppIcon name="clock" className="mt-0.5 h-4 w-4 shrink-0" />
          ปี {cur.year} สร้างจากตัวช่วยขึ้นปีใหม่ — ขั้นต่อไปคือนำเข้าไฟล์ DMC รอบ 10 มิ.ย. {cur.year} เพื่อยืนยันห้องและนักเรียนใหม่ (ยกเลิกการขึ้นปีได้ด้านล่างจนกว่าจะนำเข้า)
        </p>
      )}
      {plan && !plan.exists && !waiting && plan.rows.length > 0 && (
        <section className="flex flex-col gap-4 rounded-2xl border border-blue-200 bg-blue-50/60 p-5 dark:border-blue-900 dark:bg-blue-950/30">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <AppIcon name="sparkles" className="h-5 w-5 text-blue-600 dark:text-blue-400" /> ตัวช่วยขึ้นปีการศึกษา {plan.to}
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">ใช้ช่วงปิดภาคก่อนเปิดเทอม: เลื่อนชั้นนักเรียนทุกคนในห้องเลขเดิม เลขที่เดิม — พอนำเข้า DMC รอบ 10 มิ.ย. ระบบจะปรับห้อง เพิ่มนักเรียนใหม่ และแจ้งคนซ้ำชั้นให้เอง</p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-blue-100 bg-white dark:border-blue-900 dark:bg-zinc-900">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-zinc-800/50">
                <tr>
                  <th className="px-3 py-2">ปี {plan.from}</th>
                  <th className="px-3 py-2">→ ปี {plan.to}</th>
                  <th className="px-3 py-2 text-right">ห้อง</th>
                  <th className="px-3 py-2 text-right">นักเรียน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {plan.rows.map((r) => (
                  <tr key={r.grade}>
                    <td className="px-3 py-1.5">{GRADE_LEVELS[r.grade].label}</td>
                    <td className="px-3 py-1.5">{r.next ? GRADE_LEVELS[r.next].label : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">จบช่วงชั้น</span>}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{r.rooms}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{r.students}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <NewYearForm action={runNewYear.bind(null, schoolCode)} to={plan.to} terms={defaultTerms(plan.to)} promote={plan.promote} finish={plan.finish} />
        </section>
      )}

      <section className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <AppIcon name="calendar" className="h-5 w-5 text-zinc-700 dark:text-zinc-300" /> เพิ่มปีการศึกษาเอง (ไม่ต้องรอไฟล์ DMC)
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            สร้างปีการศึกษาใหม่พร้อมภาคเรียนที่ 1–2 ล่วงหน้า เพื่อเตรียมหลักสูตร จัดตารางสอน หรือรับนักเรียนใหม่ระดับเริ่มต้น (อ.2 / ป.1 / ม.1 / ม.4)
          </p>
        </div>
        <ManualYearForm
          action={createManualAcademicYear.bind(null, schoolCode)}
          suggestedYear={years.length > 0 ? Math.max(...years.map((y) => y.year)) + 1 : new Date().getFullYear() + 543}
          hasCurrentRooms={Boolean(cur && cur._count.classrooms > 0)}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">ปีการศึกษาทั้งหมด</h2>
        {years.length === 0 && <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">ยังไม่มีปีการศึกษา — นำเข้า DMC ครั้งแรกแล้วปีจะถูกสร้างให้</p>}
        {years.map((y) => {
          const fromWizard = Boolean((y.setup as { prevCurrentId?: string } | null)?.prevCurrentId);
          return (
            <details key={y.id} open={y.isCurrent} className="group rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4">
                <AppIcon name="chevron" className="h-4 w-4 text-zinc-400 transition group-open:rotate-90" />
                <span className="text-lg font-bold">{y.year}</span>
                {y.isCurrent && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-300">ปีปัจจุบัน</span>}
                {fromWizard && y._count.imports === 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">สร้างจากตัวช่วย · รอ DMC</span>}
                <span className="text-sm text-zinc-500">
                  {y._count.classrooms} ห้อง · {y._count.enrollments} คน · นำเข้า DMC {y._count.imports} ครั้ง
                </span>
                <span className="ml-auto text-xs text-zinc-500">{y.terms.map((t) => `${TERM_NAME[t.number]} ${formatThaiDate(t.startDate, { short: true })}–${formatThaiDate(t.endDate, { short: true })}`).join(" · ")}</span>
              </summary>
              <div className="flex flex-col gap-4 border-t border-zinc-100 p-4 dark:border-zinc-800">
                <TermsForm action={saveTerms.bind(null, schoolCode)} yearId={y.id} terms={(y.terms.length ? y.terms.map((t) => ({ number: t.number, start: iso(t.startDate), end: iso(t.endDate) })) : defaultTerms(y.year))} />
                <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  {!y.isCurrent && (
                    <form action={setCurrentYear.bind(null, schoolCode)}>
                      <input type="hidden" name="id" value={y.id} />
                      <ConfirmButton message={`ตั้งปี ${y.year} เป็นปีปัจจุบัน?`} detail="รายชื่อนักเรียนและระบบอื่นจะแสดงข้อมูลของปีนี้เป็นค่าเริ่มต้น" confirmText="ตั้งเป็นปีปัจจุบัน" tone="info" icon="calendar" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
                        ตั้งเป็นปีปัจจุบัน
                      </ConfirmButton>
                    </form>
                  )}
                  {fromWizard && y._count.imports === 0 && (
                    <form action={cancelNewYear.bind(null, schoolCode)}>
                      <input type="hidden" name="id" value={y.id} />
                      <ConfirmButton
                        message={`ยกเลิกการขึ้นปี ${y.year}?`}
                        detail="ห้องเรียนและการเลื่อนชั้นของปีนี้จะถูกลบ นักเรียนที่บันทึกจบช่วงชั้นกลับเป็นกำลังศึกษา และปีเดิมกลับเป็นปีปัจจุบัน"
                        confirmText="ยกเลิกการขึ้นปี"
                        icon="back"
                        className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                      >
                        ยกเลิกการขึ้นปีนี้
                      </ConfirmButton>
                    </form>
                  )}
                  {!fromWizard &&
                    y._count.enrollments === 0 &&
                    y._count.imports === 0 &&
                    y._count.timetableSlots === 0 &&
                    y._count.courseEnrollments === 0 && (
                      <form action={deleteAcademicYear.bind(null, schoolCode)}>
                        <input type="hidden" name="id" value={y.id} />
                        <ConfirmButton
                          message={`ลบปีการศึกษา ${y.year}?`}
                          detail="ปีการศึกษานี้ยังไม่มีนักเรียน ข้อมูล DMC หรือตารางสอน — ภาคเรียนและห้องเรียนเปล่าในปีนี้จะถูกลบออกทั้งหมด"
                          confirmText="ลบปีการศึกษา"
                          icon="delete"
                          className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                        >
                          ลบปีการศึกษา
                        </ConfirmButton>
                      </form>
                    )}
                </div>
              </div>
            </details>
          );
        })}
      </section>
    </div>
  );
}
