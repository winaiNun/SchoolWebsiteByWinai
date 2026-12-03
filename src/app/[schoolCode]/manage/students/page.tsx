import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { byGrade, classLabel } from "@/core/students/grades";
import { FIELD_GROUPS, STUDENT_STATUS, type FieldGroup } from "@/core/students/meta";
import { formatThaiDate } from "@/core/thai-date";
import { AppIcon } from "@/components/icons/registry";
import type { StudentStatus } from "@/generated/prisma/enums";
import { ExportPolicyForm } from "./export-policy-form";

const fmt = new Intl.NumberFormat("th-TH");
const PAGE = 100;
const input = "rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export default function StudentsPage(props: PageProps<"/[schoolCode]/manage/students">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/students">) {
  const { schoolCode } = await params;
  const { school, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.students) notFound();
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const base = `/${schoolCode}/manage/students`;
  const tdb = tenantDb(school.id);

  const [years, lastImport, settings, draft] = await Promise.all([
    tdb.academicYear.findMany({ orderBy: { year: "desc" }, select: { id: true, year: true, isCurrent: true } }),
    tdb.dmcImport.findFirst({ where: { status: "CONFIRMED" }, orderBy: { confirmedAt: "desc" }, select: { year: true, round: true, dataDate: true, summary: true, id: true } }),
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { studentExportGroups: true } }),
    isAdmin ? tdb.dmcImport.findFirst({ where: { status: "DRAFT" }, select: { id: true } }) : null,
  ]);
  const year = years.find((y) => String(y.year) === one("year")) ?? years.find((y) => y.isCurrent) ?? years[0];
  const allowed = (isAdmin ? Object.keys(FIELD_GROUPS) : (settings?.studentExportGroups ?? ["general"])) as FieldGroup[];

  if (!year) {
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        <h1 className="text-xl font-bold">นักเรียน</h1>
        <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
          <AppIcon name="student" className="mx-auto h-10 w-10 text-zinc-400" />
          <p className="mt-2 font-semibold">ยังไม่มีรายชื่อนักเรียน</p>
          <p className="text-sm text-zinc-500">{isAdmin ? "เริ่มจากนำเข้าไฟล์รายชื่อนักเรียนจาก DMC" : "รอแอดมินโรงเรียนนำเข้ารายชื่อจาก DMC"}</p>
          {isAdmin && (
            <Link href={`${base}/import`} className="mt-4 inline-flex items-center gap-2 rounded-full bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
              <AppIcon name="download" className="h-4 w-4 rotate-180" /> นำเข้าจาก DMC
            </Link>
          )}
        </div>
      </div>
    );
  }

  const classrooms = (await tdb.classroom.findMany({ where: { yearId: year.id }, select: { id: true, grade: true, room: true } })).sort(
    (a, b) => byGrade(a.grade, b.grade) || a.room - b.room,
  );
  const classroomId = classrooms.find((c) => c.id === one("class"))?.id ?? "";
  const statusRaw = one("status") || "ACTIVE";
  const status = statusRaw === "ALL" ? null : statusRaw in STUDENT_STATUS ? (statusRaw as StudentStatus) : "ACTIVE";
  const q = one("q").trim().slice(0, 60);
  const page = Math.max(1, Number(one("page")) || 1);

  const rows = await tdb.studentEnrollment.findMany({
    where: {
      yearId: year.id,
      ...(classroomId && { classroomId }),
      student: {
        ...(status && { status }),
        ...(q && {
          OR: [
            { studentCode: { startsWith: q } },
            { person: { firstName: { contains: q, mode: "insensitive" } } },
            { person: { lastName: { contains: q, mode: "insensitive" } } },
          ],
        }),
      },
    },
    select: {
      number: true,
      classroom: { select: { grade: true, room: true } },
      student: { select: { id: true, studentCode: true, status: true, person: { select: { prefix: true, firstName: true, lastName: true, gender: true } } } },
    },
  });
  rows.sort((a, b) => byGrade(a.classroom.grade, b.classroom.grade) || a.classroom.room - b.classroom.room || (a.number ?? 999) - (b.number ?? 999));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const pages = Math.ceil(rows.length / PAGE);
  const qs = (p: number) => {
    const u = new URLSearchParams({ year: String(year.year), ...(classroomId && { class: classroomId }), status: statusRaw, ...(q && { q }), page: String(p) });
    return `${base}?${u}`;
  };
  const male = rows.filter((r) => r.student.person.gender === "MALE").length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">นักเรียน</h1>
          {lastImport && (
            <p className="text-sm text-zinc-500">
              นำเข้าล่าสุด: ปี {lastImport.year} รอบ {lastImport.round} · ข้อมูล ณ {formatThaiDate(lastImport.dataDate)}
            </p>
          )}
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            {draft && (
              <Link href={`${base}/import/${draft.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                <AppIcon name="clock" className="h-4 w-4" /> มีไฟล์รอยืนยัน
              </Link>
            )}
            <Link href={`${base}/import`} className="inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-blue-800">
              <AppIcon name="download" className="h-4 w-4 rotate-180" /> นำเข้าจาก DMC
            </Link>
          </div>
        )}
      </div>

      {one("imported") && (
        <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
          ✓ นำเข้าเรียบร้อย — หน้าเว็บส่วน “สารสนเทศนักเรียน” อัปเดตแล้ว
        </p>
      )}

      {/* Filters (GET form: works without JavaScript, URL can be bookmarked) */}
      <form className="flex flex-wrap items-end gap-2 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          ปีการศึกษา
          <select name="year" defaultValue={year.year} className={input}>
            {years.map((y) => (
              <option key={y.id} value={y.year}>
                {y.year}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          ห้อง
          <select name="class" defaultValue={classroomId} className={input}>
            <option value="">ทุกห้อง</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {classLabel(c.grade, c.room)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          สถานะ
          <select name="status" defaultValue={statusRaw} className={input}>
            <option value="ALL">ทุกสถานะ</option>
            {Object.entries(STUDENT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.text}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          ค้นหา
          <input name="q" defaultValue={q} placeholder="ชื่อ / สกุล / เลขประจำตัว" className={`${input} w-52`} />
        </label>
        <button className="rounded-md bg-zinc-800 px-3 py-1.5 text-sm text-white hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900">แสดง</button>
      </form>

      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <section className="min-w-0 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 py-2.5 text-sm dark:border-zinc-800">
            <span>
              <b>{fmt.format(rows.length)}</b> คน · ชาย {fmt.format(male)} · หญิง {fmt.format(rows.length - male)}
            </span>
            {pages > 1 && (
              <span className="flex items-center gap-2">
                {page > 1 && <Link href={qs(page - 1)} className="text-blue-700 hover:underline dark:text-blue-400">ก่อนหน้า</Link>}
                หน้า {page}/{pages}
                {page < pages && <Link href={qs(page + 1)} className="text-blue-700 hover:underline dark:text-blue-400">ถัดไป</Link>}
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 text-left text-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-400">
                <tr>
                  <th className="px-3 py-2">ชั้น/ห้อง</th>
                  <th className="px-3 py-2">เลขที่</th>
                  <th className="px-3 py-2">เลขประจำตัว</th>
                  <th className="px-3 py-2">ชื่อ-สกุล</th>
                  <th className="px-3 py-2">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {shown.map((r) => {
                  const p = r.student.person;
                  const name = `${p.prefix ?? ""}${p.firstName} ${p.lastName}`;
                  return (
                    <tr key={r.student.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="px-3 py-1.5 whitespace-nowrap">{classLabel(r.classroom.grade, r.classroom.room)}</td>
                      <td className="px-3 py-1.5 tabular-nums">{r.number ?? "—"}</td>
                      <td className="px-3 py-1.5 font-mono">{r.student.studentCode}</td>
                      <td className="px-3 py-1.5">
                        {isAdmin ? (
                          <Link href={`${base}/${r.student.id}`} className="hover:underline">
                            {name}
                          </Link>
                        ) : (
                          name
                        )}
                      </td>
                      <td className="px-3 py-1.5">
                        <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${STUDENT_STATUS[r.student.status].cls}`}>{STUDENT_STATUS[r.student.status].text}</span>
                      </td>
                    </tr>
                  );
                })}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-zinc-500">
                      ไม่พบนักเรียนตามเงื่อนไข
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          {/* Excel export: a plain GET download, every export is logged */}
          <form method="get" action={`${base}/export`} className="rounded-xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="mb-2 flex items-center gap-2 font-semibold">
              <AppIcon name="download" className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> ส่งออกรายชื่อเป็น Excel
            </h2>
            <input type="hidden" name="year" value={year.year} />
            <label className="flex flex-col gap-1">
              ห้อง
              <select name="class" defaultValue={classroomId} className={input}>
                <option value="">ทุกห้อง (แยกแผ่นงานละห้อง)</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {classLabel(c.grade, c.room)}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="mt-3 flex flex-col gap-1">
              <legend className="mb-1">ข้อมูลที่ต้องการ</legend>
              {(Object.keys(FIELD_GROUPS) as FieldGroup[]).map((g) => {
                const ok = allowed.includes(g);
                return (
                  <label key={g} className={`flex items-start gap-2 ${ok ? "" : "opacity-50"}`} title={ok ? undefined : "แอดมินโรงเรียนยังไม่อนุญาต"}>
                    <input type="checkbox" name="groups" value={g} defaultChecked={g === "general"} disabled={!ok || g === "general"} className="mt-1" />
                    <span>
                      {FIELD_GROUPS[g].label}
                      <span className="block text-xs text-zinc-500">{FIELD_GROUPS[g].hint}</span>
                    </span>
                  </label>
                );
              })}
            </fieldset>
            <button className="mt-3 w-full rounded-md bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700">ดาวน์โหลด .xlsx</button>
            <p className="mt-2 text-xs text-zinc-500">เฉพาะนักเรียนที่กำลังศึกษา · ทุกการส่งออกถูกบันทึกไว้ (PDPA)</p>
          </form>
          {isAdmin && <ExportPolicyForm schoolCode={schoolCode} groups={settings?.studentExportGroups ?? ["general"]} />}
        </aside>
      </div>
    </div>
  );
}
