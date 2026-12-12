import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { byGrade, classLabel } from "@/core/students/grades";
import { PageHeader } from "@/components/backoffice/page-header";
import { EmptyState } from "@/components/backoffice/ui";
import { NumbersManager, type NumberRoomSummary, type NumberStudent } from "./numbers-manager";

// จัดเลขที่ในห้อง (StudentEnrollment.number) — not the student code.

export default function StudentNumbersPage(props: PageProps<"/[schoolCode]/manage/students/numbers">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/students/numbers">) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.students) notFound();
  const sp = await searchParams;
  const base = `/${schoolCode}/manage/students`;
  const tdb = tenantDb(school.id);

  const years = await tdb.academicYear.findMany({ orderBy: { year: "desc" }, select: { id: true, year: true, isCurrent: true } });
  const year = years.find((y) => String(y.year) === sp.year) ?? years.find((y) => y.isCurrent) ?? years[0];
  if (!year) {
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        <PageHeader title="จัดเลขที่" back={{ href: base, label: "นักเรียน" }} />
        <EmptyState icon="student" title="ยังไม่มีรายชื่อนักเรียน" description="นำเข้ารายชื่อจาก DMC ก่อน (การนำเข้า DMC ออกเลขที่ให้อัตโนมัติ)" />
      </div>
    );
  }

  const rows = await tdb.studentEnrollment.findMany({
    where: { yearId: year.id, student: { status: "ACTIVE" } },
    select: {
      id: true,
      number: true,
      classroom: { select: { id: true, grade: true, room: true } },
      student: { select: { studentCode: true, person: { select: { prefix: true, firstName: true, lastName: true, gender: true } } } },
    },
  });
  const rooms = new Map<string, NumberRoomSummary & { grade: string; room: number }>();
  for (const r of rows) {
    const s = rooms.get(r.classroom.id) ?? {
      id: r.classroom.id,
      label: classLabel(r.classroom.grade, r.classroom.room),
      grade: r.classroom.grade,
      room: r.classroom.room,
      total: 0,
      missing: 0,
      duplicates: 0,
    };
    s.total++;
    if (r.number === null) s.missing++;
    rooms.set(r.classroom.id, s);
  }
  for (const s of rooms.values()) {
    const nums = rows.filter((r) => r.classroom.id === s.id && r.number !== null).map((r) => r.number!);
    s.duplicates = nums.length - new Set(nums).size;
  }
  const roomList = [...rooms.values()].sort((a, b) => byGrade(a.grade, b.grade) || a.room - b.room);
  const selected = roomList.find((r) => r.id === sp.class) ?? null;
  const students: NumberStudent[] = selected
    ? rows
        .filter((r) => r.classroom.id === selected.id)
        .map((r) => ({
          id: r.id,
          number: r.number,
          code: r.student.studentCode,
          name: `${r.student.person.prefix ?? ""}${r.student.person.firstName} ${r.student.person.lastName}`,
          gender: r.student.person.gender,
        }))
        .sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.code.localeCompare(b.code, undefined, { numeric: true }))
    : [];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="จัดเลขที่ในห้อง"
        description={`ปีการศึกษา ${year.year} · เลขที่ในห้อง (ไม่ใช่เลขประจำตัวนักเรียน) ใช้ในใบรายชื่อ ปพ.5 ปพ.6 และใบตรวจสอบผลการเรียน · การนำเข้า DMC ออกเลขที่ให้อัตโนมัติ (ชายก่อนหญิง แล้วเรียงเลขประจำตัว)`}
        back={{ href: base, label: "นักเรียน" }}
      />
      <NumbersManager
        key={selected?.id ?? "all"}
        schoolCode={schoolCode}
        yearId={year.id}
        years={years.map((y) => ({ year: y.year, current: y.id === year.id }))}
        rooms={roomList.map(({ grade: _g, room: _r, ...r }) => (void _g, void _r, r))}
        selectedRoomId={selected?.id ?? ""}
        students={students}
      />
    </div>
  );
}
