import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { byGrade, classLabel } from "@/core/students/grades";
import { PageHeader } from "@/components/backoffice/page-header";
import { Alert, EmptyState } from "@/components/backoffice/ui";
import { AccountsManager, type AccountRoom, type AccountStudent } from "./accounts-manager";

const fmt = new Intl.NumberFormat("th-TH");

export default function StudentAccountsPage(props: PageProps<"/[schoolCode]/manage/students/accounts">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/students/accounts">) {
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
        <PageHeader title="บัญชีนักเรียน" back={{ href: base, label: "นักเรียน" }} />
        <EmptyState icon="student" title="ยังไม่มีรายชื่อนักเรียน" description="นำเข้ารายชื่อจาก DMC ก่อน แล้วจึงสร้างบัญชี" />
      </div>
    );
  }

  const enrollments = await tdb.studentEnrollment.findMany({
    where: { yearId: year.id, student: { status: "ACTIVE" } },
    select: {
      number: true,
      classroom: { select: { id: true, grade: true, room: true } },
      student: { select: { id: true, userId: true, studentCode: true, person: { select: { prefix: true, firstName: true, lastName: true, birthDate: true } } } },
    },
  });
  const userIds = enrollments.map((e) => e.student.userId).filter((x): x is string => Boolean(x));
  const users = userIds.length
    ? await tdb.user.findMany({ where: { id: { in: userIds } }, select: { id: true, mustChangePassword: true } })
    : [];
  const mustChange = new Map(users.map((u) => [u.id, u.mustChangePassword]));

  const rooms = new Map<string, AccountRoom & { grade: string; room: number }>();
  for (const e of enrollments) {
    const r = rooms.get(e.classroom.id) ?? {
      id: e.classroom.id,
      label: classLabel(e.classroom.grade, e.classroom.room),
      grade: e.classroom.grade,
      room: e.classroom.room,
      total: 0,
      withAccount: 0,
      noBirthDate: 0,
    };
    r.total++;
    if (e.student.userId) r.withAccount++;
    else if (!e.student.person.birthDate) r.noBirthDate++;
    rooms.set(e.classroom.id, r);
  }
  const roomList = [...rooms.values()].sort((a, b) => byGrade(a.grade, b.grade) || a.room - b.room);
  const selected = roomList.find((r) => r.id === classParam) ?? roomList[0];
  const students: AccountStudent[] = enrollments
    .filter((e) => e.classroom.id === selected?.id)
    .sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.student.studentCode.localeCompare(b.student.studentCode))
    .map((e) => ({
      id: e.student.id,
      number: e.number,
      studentCode: e.student.studentCode,
      name: `${e.student.person.prefix ?? ""}${e.student.person.firstName} ${e.student.person.lastName}`,
      hasBirthDate: Boolean(e.student.person.birthDate),
      status: !e.student.userId ? "none" : mustChange.get(e.student.userId) ? "pending" : "active",
    }));

  const total = enrollments.length;
  const withAccount = roomList.reduce((n, r) => n + r.withAccount, 0);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="บัญชีนักเรียน"
        description={`ปีการศึกษา ${year.year} · มีบัญชีแล้ว ${fmt.format(withAccount)} จาก ${fmt.format(total)} คน`}
        back={{ href: base, label: "นักเรียน" }}
      />
      <Alert tone="info">
        <b>ชื่อผู้ใช้</b> = เลขประจำตัวนักเรียน · <b>รหัสผ่านเริ่มต้น</b> = วันเกิด วว ดด ปปปป (พ.ศ.) 8 หลัก เช่น เกิด 15 มี.ค. 2555 → <code>15032555</code> · เข้าระบบครั้งแรกต้องตั้งรหัสใหม่ทันที ·
        นักเรียนที่ไม่มีวันเกิดในทะเบียนจะยังไม่ถูกสร้าง (เพิ่มวันเกิดในหน้านักเรียนก่อน)
      </Alert>
      <AccountsManager schoolCode={schoolCode} yearId={year.id} rooms={roomList} selectedId={selected?.id ?? ""} students={students} />
    </div>
  );
}
