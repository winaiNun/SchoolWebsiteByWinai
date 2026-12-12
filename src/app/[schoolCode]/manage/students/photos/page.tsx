import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { byGrade, classLabel } from "@/core/students/grades";
import { studentPhotoUrl } from "@/core/students/access";
import { PageHeader } from "@/components/backoffice/page-header";
import { Alert, Card, EmptyState } from "@/components/backoffice/ui";
import { BulkPhotoUpload } from "./bulk-photo-upload";

const fmt = new Intl.NumberFormat("th-TH");

export default function StudentPhotosPage(props: PageProps<"/[schoolCode]/manage/students/photos">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/students/photos">) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.students) notFound();
  const sp = await searchParams;
  const classParam = typeof sp.class === "string" ? sp.class : "";
  const base = `/${schoolCode}/manage/students`;
  const tdb = tenantDb(school.id);

  const year = await tdb.academicYear.findFirst({ orderBy: [{ isCurrent: "desc" }, { year: "desc" }], select: { id: true, year: true } });
  if (!year) {
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        <PageHeader title="รูปนักเรียน" back={{ href: base, label: "นักเรียน" }} />
        <EmptyState icon="student" title="ยังไม่มีรายชื่อนักเรียน" description="นำเข้ารายชื่อจาก DMC ก่อน แล้วจึงนำเข้ารูป" />
      </div>
    );
  }

  const enrollments = await tdb.studentEnrollment.findMany({
    where: { yearId: year.id, student: { status: "ACTIVE" } },
    select: {
      number: true,
      classroom: { select: { id: true, grade: true, room: true } },
      student: { select: { id: true, studentCode: true, person: { select: { prefix: true, firstName: true, lastName: true, photoKey: true } } } },
    },
  });

  const rooms = new Map<string, { id: string; grade: string; room: number; total: number; withPhoto: number }>();
  for (const e of enrollments) {
    const r = rooms.get(e.classroom.id) ?? { ...e.classroom, total: 0, withPhoto: 0 };
    r.total++;
    if (e.student.person.photoKey) r.withPhoto++;
    rooms.set(e.classroom.id, r);
  }
  const roomList = [...rooms.values()].sort((a, b) => byGrade(a.grade, b.grade) || a.room - b.room);
  const total = enrollments.length;
  const withPhoto = roomList.reduce((n, r) => n + r.withPhoto, 0);
  const selected = roomList.find((r) => r.id === classParam) ?? roomList.find((r) => r.withPhoto < r.total) ?? roomList[0];
  const roomStudents = enrollments
    .filter((e) => e.classroom.id === selected?.id)
    .sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.student.studentCode.localeCompare(b.student.studentCode));
  const pct = total ? Math.round((withPhoto / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="รูปนักเรียน"
        description={`ปีการศึกษา ${year.year} · มีรูปแล้ว ${fmt.format(withPhoto)} จาก ${fmt.format(total)} คน (${pct}%)`}
        back={{ href: base, label: "นักเรียน" }}
      />

      <Alert tone="info">
        รูปนักเรียนเป็นข้อมูลส่วนบุคคล (PDPA) — เก็บแบบส่วนตัว ไม่แสดงบนหน้าเว็บสาธารณะ เห็นได้เฉพาะครู/แอดมินที่เข้าสู่ระบบ และนักเรียนเห็นเฉพาะรูปของตัวเองใน
        ระบบผู้เรียน (บัตรนักเรียน · ปพ.6)
      </Alert>

      <BulkPhotoUpload schoolCode={schoolCode} />

      <Card title="ความครบถ้วนของรูปรายห้อง" icon="camera" bodyClassName="p-0">
        <div className="grid gap-5 p-5 lg:grid-cols-[16rem_1fr]">
          <ul className="flex flex-col gap-1 text-sm">
            {roomList.map((r) => {
              const done = r.withPhoto === r.total;
              const active = r.id === selected?.id;
              return (
                <li key={r.id}>
                  <Link
                    href={`?class=${r.id}`}
                    scroll={false}
                    className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 ${active ? "bg-blue-50 font-semibold text-blue-800 dark:bg-blue-500/10 dark:text-blue-300" : "hover:bg-zinc-50 dark:hover:bg-zinc-800"}`}
                  >
                    <span>{classLabel(r.grade, r.room)}</span>
                    <span className={`tabular-nums text-xs ${done ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}>
                      {done ? "✓ " : ""}
                      {r.withPhoto}/{r.total}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {selected ? (
            <div className="min-w-0">
              <h3 className="mb-3 text-sm font-semibold">
                {classLabel(selected.grade, selected.room)} · ขาดรูป {selected.total - selected.withPhoto} คน
              </h3>
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 xl:grid-cols-7">
                {roomStudents.map((e) => {
                  const p = e.student.person;
                  const url = studentPhotoUrl(schoolCode, e.student.id, p.photoKey);
                  return (
                    <li key={e.student.id}>
                      <Link href={`${base}/${e.student.id}`} className="group block text-center">
                        <span
                          className={`block aspect-[3/4] overflow-hidden rounded-xl ring-1 ${url ? "ring-zinc-200 dark:ring-zinc-700" : "border-2 border-dashed border-amber-300 ring-0 dark:border-amber-800"}`}
                        >
                          {url ? (
                            // eslint-disable-next-line @next/next/no-img-element -- private, signed-in image route
                            <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
                          ) : (
                            <span className="flex h-full items-center justify-center text-xs text-amber-700 dark:text-amber-400">ไม่มีรูป</span>
                          )}
                        </span>
                        <span className="mt-1 block truncate text-xs font-medium group-hover:underline">
                          {e.number ? `${e.number}. ` : ""}
                          {p.firstName}
                        </span>
                        <span className="block font-mono text-[11px] text-zinc-500">{e.student.studentCode}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">ยังไม่มีห้องเรียนในปีนี้</p>
          )}
        </div>
      </Card>
    </div>
  );
}
