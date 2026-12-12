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
import { SelfEditPolicyForm } from "./self-edit-form";
import { StudentFilters } from "./student-filters";
import { TablePager } from "@/components/table-pager";
import { studentPhotoUrl } from "@/core/students/access";
import { PageHeader } from "@/components/backoffice/page-header";
import { btn } from "@/components/backoffice/styles";
import { EmptyState } from "@/components/backoffice/ui";

const fmt = new Intl.NumberFormat("th-TH");
const SIZES = [25, 50, 100];
const SORTS = ["class", "code", "name", "status"] as const;
type Sort = (typeof SORTS)[number];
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
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { studentExportGroups: true, studentEditFields: true, studentEditApproval: true } }),
    isAdmin ? tdb.dmcImport.findFirst({ where: { status: "DRAFT" }, select: { id: true } }) : null,
  ]);
  const year = years.find((y) => String(y.year) === one("year")) ?? years.find((y) => y.isCurrent) ?? years[0];
  const allowed = (isAdmin ? Object.keys(FIELD_GROUPS) : (settings?.studentExportGroups ?? ["general"])) as FieldGroup[];

  if (!year) {
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        <PageHeader title="นักเรียน" description="ทะเบียนนักเรียน ชั้น/ห้อง และสารสนเทศนักเรียน" />
        <EmptyState
          icon="student"
          title="ยังไม่มีรายชื่อนักเรียน"
          description={isAdmin ? "เริ่มจากนำเข้าไฟล์รายชื่อนักเรียนจาก DMC" : "รอแอดมินโรงเรียนนำเข้ารายชื่อจาก DMC"}
          action={
            isAdmin && (
              <Link href={`${base}/import`} className={btn("primary")}>
                <AppIcon name="download" className="h-4 w-4 rotate-180" /> นำเข้าจาก DMC
              </Link>
            )
          }
        />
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
  const size = SIZES.includes(Number(one("size"))) ? Number(one("size")) : 50;
  const sort: Sort = (SORTS as readonly string[]).includes(one("sort")) ? (one("sort") as Sort) : "class";
  const desc = one("dir") === "desc";
  // every word must match somewhere: "สมชาย ใจ" → first name AND last name
  const words = q.split(/\s+/).filter(Boolean).slice(0, 4);

  const gpaxTargets = isAdmin
    ? await tdb.studentEnrollment.findMany({
        where: { yearId: year.id, classroom: { grade: { in: ["M3", "M6"] } }, student: { status: "ACTIVE" } },
        select: {
          classroom: { select: { grade: true } },
          student: {
            select: {
              person: { select: { nationalIdHash: true, firstNameEn: true, lastNameEn: true } },
              contacts: { where: { role: { in: ["FATHER", "MOTHER"] } }, select: { role: true, nationalIdHash: true } },
            },
          },
        },
      })
    : [];
  const gpaxReady = gpaxTargets.filter((x) => {
    const p = x.student.person;
    const fId = x.student.contacts.some((c) => c.role === "FATHER" && c.nationalIdHash);
    const mId = x.student.contacts.some((c) => c.role === "MOTHER" && c.nationalIdHash);
    return Boolean(p.nationalIdHash && p.firstNameEn && p.lastNameEn && fId && mId);
  }).length;
  const gpaxPct = gpaxTargets.length > 0 ? Math.round((gpaxReady / gpaxTargets.length) * 100) : 0;

  const rows = await tdb.studentEnrollment.findMany({
    where: {
      yearId: year.id,
      ...(classroomId && { classroomId }),
      student: {
        ...(status && { status }),
        ...(words.length > 0 && {
          AND: words.map((w) => ({
            OR: [
              { studentCode: { startsWith: w } },
              { person: { firstName: { contains: w, mode: "insensitive" as const } } },
              { person: { lastName: { contains: w, mode: "insensitive" as const } } },
            ],
          })),
        }),
      },
    },
    select: {
      number: true,
      classroom: { select: { grade: true, room: true } },
      student: { select: { id: true, studentCode: true, status: true, person: { select: { prefix: true, firstName: true, lastName: true, gender: true, photoKey: true } } } },
    },
  });
  const byClass = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
    byGrade(a.classroom.grade, b.classroom.grade) || a.classroom.room - b.classroom.room || (a.number ?? 999) - (b.number ?? 999);
  const cmp: Record<Sort, (a: (typeof rows)[number], b: (typeof rows)[number]) => number> = {
    class: byClass,
    code: (a, b) => a.student.studentCode.localeCompare(b.student.studentCode, "th", { numeric: true }),
    name: (a, b) => a.student.person.firstName.localeCompare(b.student.person.firstName, "th") || a.student.person.lastName.localeCompare(b.student.person.lastName, "th"),
    status: (a, b) => STUDENT_STATUS[a.student.status].text.localeCompare(STUDENT_STATUS[b.student.status].text, "th") || byClass(a, b),
  };
  rows.sort((a, b) => (desc ? -1 : 1) * cmp[sort](a, b));
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(pages, Math.max(1, Number(one("page")) || 1));
  const shown = rows.slice((page - 1) * size, page * size);
  const link = (patch: Record<string, string | number | undefined>) => {
    const cur: Record<string, string> = { year: String(year.year), class: classroomId, status: one("status"), q, size: size === 50 ? "" : String(size), sort: sort === "class" ? "" : sort, dir: desc ? "desc" : "", page: "" };
    for (const [k, v] of Object.entries(patch)) cur[k] = v === undefined ? "" : String(v);
    const u = new URLSearchParams(Object.entries(cur).filter(([, v]) => v));
    return `${base}?${u}`;
  };
  const hrefFor = (p: number, sz?: number) => link({ page: p > 1 ? p : undefined, ...(sz !== undefined && { size: sz === 50 ? undefined : sz, page: undefined }) });
  const sortHref = (k: Sort) => link({ sort: k === "class" ? undefined : k, dir: sort === k && !desc ? "desc" : undefined });
  const male = rows.filter((r) => r.student.person.gender === "MALE").length;
  const sortTh = (k: Sort, children: React.ReactNode) => (
    <th className="px-3 py-2.5 font-semibold" aria-sort={sort === k ? (desc ? "descending" : "ascending") : undefined}>
      <Link href={sortHref(k)} scroll={false} className="group inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100">
        {children}
        <span className={`text-[10px] ${sort === k ? "opacity-100" : "opacity-0 group-hover:opacity-40"}`}>{sort === k && desc ? "▼" : "▲"}</span>
      </Link>
    </th>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="นักเรียน"
        description={lastImport ? `นำเข้าล่าสุด: ปี ${lastImport.year} รอบ ${lastImport.round} · ข้อมูล ณ ${formatThaiDate(lastImport.dataDate)}` : "ทะเบียนนักเรียน ชั้น/ห้อง และสารสนเทศนักเรียน"}
        actions={
          isAdmin && (
          <>
            {draft && (
              <Link href={`${base}/import/${draft.id}`} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-sm font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                <AppIcon name="clock" className="h-4 w-4" /> มีไฟล์รอยืนยัน
              </Link>
            )}
            <Link href={`${base}/years`} className={btn("secondary")}>
              <AppIcon name="calendar" className="h-4 w-4" /> ปีการศึกษา / ภาคเรียน
            </Link>
            <Link href={`${base}/numbers`} className={btn("secondary")}>
              <AppIcon name="checklist" className="h-4 w-4" /> จัดเลขที่
            </Link>
            <Link href={`${base}/photos`} className={btn("secondary")}>
              <AppIcon name="camera" className="h-4 w-4" /> รูปนักเรียน
            </Link>
            <Link href={`${base}/accounts`} className={btn("secondary")}>
              <AppIcon name="key" className="h-4 w-4" /> บัญชีนักเรียน
            </Link>
            <Link href={`${base}/import`} className={btn("primary")}>
              <AppIcon name="download" className="h-4 w-4 rotate-180" /> นำเข้าจาก DMC
            </Link>
          </>
          )
        }
      />

      {one("imported") && (
        <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
          ✓ นำเข้าเรียบร้อย — หน้าเว็บส่วน “สารสนเทศนักเรียน” อัปเดตแล้ว
        </p>
      )}

      {isAdmin && gpaxTargets.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-3 text-sm dark:border-indigo-900/60 dark:bg-indigo-950/30">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-indigo-950 dark:text-indigo-200">ความพร้อมข้อมูลส่ง GPAX (ม.3 / ม.6):</span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold tabular-nums text-indigo-800 shadow-sm dark:bg-indigo-900/60 dark:text-indigo-200">
              ครบ {fmt.format(gpaxReady)} / {fmt.format(gpaxTargets.length)} คน ({gpaxPct}%)
            </span>
            {gpaxReady < gpaxTargets.length && (
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                คลิกชื่อนักเรียนเพื่อเติมเลขบัตร 13 หลักบิดา–มารดา และชื่อ–สกุลภาษาอังกฤษ (ตรวจสอบสูตร Mod 11 + กันซ้ำอัตโนมัติ)
              </span>
            )}
          </div>
        </div>
      )}

      <StudentFilters
        years={years.map((y) => ({ value: String(y.year), label: String(y.year) }))}
        classes={classrooms.map((c) => ({ value: c.id, label: classLabel(c.grade, c.room) }))}
        statuses={[{ value: "ALL", label: "ทุกสถานะ" }, ...Object.entries(STUDENT_STATUS).map(([k, v]) => ({ value: k, label: v.text }))]}
        value={{ year: String(year.year), class: classroomId, status: statusRaw, q }}
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-zinc-100 px-4 py-3 text-sm dark:border-zinc-800">
            <span>
              <b className="text-base">{fmt.format(rows.length)}</b> คน
            </span>
            <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-sky-500" /> ชาย {fmt.format(male)}
            </span>
            <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-pink-500" /> หญิง {fmt.format(rows.length - male)}
            </span>
          </div>

          {/* Phones: cards */}
          <ul className="divide-y divide-zinc-100 md:hidden dark:divide-zinc-800">
            {shown.map((r) => {
              const p = r.student.person;
              const inner = (
                <>
                  <Avatar url={studentPhotoUrl(schoolCode, r.student.id, p.photoKey)} name={p.firstName} male={p.gender === "MALE"} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {p.prefix ?? ""}
                      {p.firstName} {p.lastName}
                    </span>
                    <span className="block text-xs text-zinc-500">
                      {classLabel(r.classroom.grade, r.classroom.room)} · เลขที่ {r.number ?? "—"} · <span className="font-mono">{r.student.studentCode}</span>
                    </span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${STUDENT_STATUS[r.student.status].cls}`}>{STUDENT_STATUS[r.student.status].text}</span>
                </>
              );
              return (
                <li key={r.student.id}>
                  {isAdmin ? (
                    <Link href={`${base}/${r.student.id}`} className="flex items-center gap-3 px-4 py-2.5 active:bg-zinc-50 dark:active:bg-zinc-800/40">
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 px-4 py-2.5">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Tablet / desktop: table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-zinc-50 text-left text-xs text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-400">
                <tr>
                  {sortTh("class", "ชั้น/ห้อง")}
                  <th className="px-3 py-2.5 text-right font-semibold">เลขที่</th>
                  {sortTh("code", "เลขประจำตัว")}
                  {sortTh("name", "ชื่อ-สกุล")}
                  {sortTh("status", "สถานะ")}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {shown.map((r) => {
                  const p = r.student.person;
                  const name = `${p.prefix ?? ""}${p.firstName} ${p.lastName}`;
                  return (
                    <tr key={r.student.id} className="hover:bg-blue-50/50 dark:hover:bg-zinc-800/40">
                      <td className="whitespace-nowrap px-3 py-2">{classLabel(r.classroom.grade, r.classroom.room)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-500">{r.number ?? "—"}</td>
                      <td className="px-3 py-2 font-mono text-zinc-600 dark:text-zinc-400">{r.student.studentCode}</td>
                      <td className="px-3 py-2">
                        <span className="flex items-center gap-2.5">
                          <Avatar url={studentPhotoUrl(schoolCode, r.student.id, p.photoKey)} name={p.firstName} male={p.gender === "MALE"} small />
                          {isAdmin ? (
                            <Link href={`${base}/${r.student.id}`} className="font-medium hover:text-blue-700 hover:underline dark:hover:text-blue-400">
                              {name}
                            </Link>
                          ) : (
                            name
                          )}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${STUDENT_STATUS[r.student.status].cls}`}>{STUDENT_STATUS[r.student.status].text}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && (
            <div className="px-4 py-12 text-center text-zinc-500">
              <AppIcon name="search" className="mx-auto mb-2 h-8 w-8 opacity-40" />
              ไม่พบนักเรียนตามเงื่อนไข
            </div>
          )}
          <TablePager page={page} pages={pages} total={rows.length} size={size} sizes={SIZES} hrefFor={hrefFor} />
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
          {isAdmin && <SelfEditPolicyForm schoolCode={schoolCode} fields={settings?.studentEditFields ?? []} approval={settings?.studentEditApproval ?? true} />}
        </aside>
      </div>
    </div>
  );
}

/** Photo thumbnail (private route) or a coloured initial. */
function Avatar({ url, name, male, small }: { url: string | null; name: string; male: boolean; small?: boolean }) {
  const size = small ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- private, signed-in image route
    return <img src={url} alt="" loading="lazy" className={`${size} shrink-0 rounded-full object-cover ring-1 ring-zinc-200 dark:ring-zinc-700`} />;
  }
  return (
    <span
      aria-hidden
      className={`${size} flex shrink-0 items-center justify-center rounded-full font-semibold ${male ? "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300" : "bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300"}`}
    >
      {name.slice(0, 1)}
    </span>
  );
}
