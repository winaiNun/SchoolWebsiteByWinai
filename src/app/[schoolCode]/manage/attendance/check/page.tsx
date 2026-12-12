import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/backoffice/page-header";
import { EmptyState } from "@/components/backoffice/ui";
import { byGrade, classLabel } from "@/core/students/grades";
import { studentPhotoUrl } from "@/core/students/access";
import { readDay } from "@/core/attendance/daily";
import { addDays, bangkokToday, dateValue, isIsoDate, lastSchoolDays } from "@/core/attendance/daily-codes";
import { dailyAccess } from "../access";
import { CheckSheet, type CheckStudent } from "./check-sheet";

export default function DailyCheckPage(props: PageProps<"/[schoolCode]/manage/attendance/check">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/attendance/check">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const a = await dailyAccess(schoolCode);
  const base = `/${schoolCode}/manage/attendance`;
  if (!a.year) {
    return (
      <div className="max-w-3xl">
        <PageHeader title="เช็คชื่อเข้าแถว" back={{ href: base, label: "สารสนเทศมาเรียนรายวัน" }} />
        <EmptyState icon="student" title="ยังไม่มีปีการศึกษา/รายชื่อนักเรียน" description="นำเข้ารายชื่อจาก DMC ก่อน" />
      </div>
    );
  }

  const rooms = await a.tdb.classroom.findMany({
    where: { yearId: a.year.id, ...(a.allRooms ? {} : { id: { in: [...a.myRoomIds] } }) },
    select: { id: true, grade: true, room: true },
  });
  rooms.sort((x, y) => byGrade(x.grade, y.grade) || x.room - y.room);
  if (rooms.length === 0) {
    return (
      <div className="max-w-3xl">
        <PageHeader title="เช็คชื่อเข้าแถว" back={{ href: base, label: "สารสนเทศมาเรียนรายวัน" }} />
        <EmptyState
          icon="checklist"
          title="คุณยังไม่ได้เป็นครูที่ปรึกษาของห้องใด"
          description="ให้แอดมินโรงเรียนกำหนดครูที่ปรึกษาที่หน้า “ครูที่ปรึกษา · เวลาเข้าแถว” ก่อน"
        />
      </div>
    );
  }

  const today = bangkokToday();
  const minDate = a.allRooms ? "2000-01-01" : addDays(today, -a.settings.editDays);
  let iso = isIsoDate(String(sp.date ?? "")) ? String(sp.date) : (lastSchoolDays(today, 1, a.settings.schoolDays)[0] ?? today);
  if (iso > today) iso = today;
  if (iso < minDate) iso = minDate;
  const selected = rooms.find((r) => r.id === sp.class) ?? rooms.find((r) => a.myRoomIds.has(r.id)) ?? rooms[0];

  const enrollments = await a.tdb.studentEnrollment.findMany({
    where: { classroomId: selected.id, yearId: a.year.id, student: { status: "ACTIVE" } },
    select: {
      number: true,
      student: { select: { id: true, studentCode: true, person: { select: { prefix: true, firstName: true, lastName: true, gender: true, photoKey: true } } } },
    },
  });
  enrollments.sort((x, y) => (x.number ?? 999) - (y.number ?? 999) || x.student.studentCode.localeCompare(y.student.studentCode, undefined, { numeric: true }));
  const ids = enrollments.map((e) => e.student.id);
  const [codes, notes, check, advisors] = await Promise.all([
    readDay(a.tdb, ids, iso),
    a.tdb.dailyAttendanceNote.findMany({ where: { studentId: { in: ids }, date: dateValue(iso) }, select: { studentId: true, note: true } }),
    a.tdb.dailyRoomCheck.findUnique({ where: { classroomId_date: { classroomId: selected.id, date: dateValue(iso) } } }),
    a.tdb.classroomAdvisor.findMany({
      where: { classroomId: selected.id },
      orderBy: { slot: "asc" },
      select: { staff: { select: { person: { select: { prefix: true, firstName: true, lastName: true } } } } },
    }),
  ]);
  const noteOf = new Map(notes.map((n) => [n.studentId, n.note]));
  let checkedBy: string | null = null;
  if (check?.checkedById) {
    const s = await a.tdb.staff.findFirst({ where: { userId: check.checkedById }, select: { person: { select: { firstName: true, lastName: true } } } });
    checkedBy = s ? `${s.person.firstName} ${s.person.lastName}` : "ผู้ดูแลระบบ";
  }

  const students: CheckStudent[] = enrollments.map((e) => ({
    id: e.student.id,
    number: e.number,
    code: e.student.studentCode,
    name: `${e.student.person.prefix ?? ""}${e.student.person.firstName} ${e.student.person.lastName}`,
    firstName: e.student.person.firstName,
    male: e.student.person.gender === "MALE",
    photo: studentPhotoUrl(schoolCode, e.student.id, e.student.person.photoKey),
    saved: codes.get(e.student.id) ?? ".",
    note: noteOf.get(e.student.id) ?? "",
  }));
  const weekday = dateValue(iso).getUTCDay() || 7;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="เช็คชื่อเข้าแถว"
        description={`ครูที่ปรึกษาเช็คตอนเข้าแถว (${a.settings.lineUpTime} น. · นับสายหลัง ${a.settings.lateAfter} น.) — ค่าเริ่มต้น “มา” ทุกคน แตะเฉพาะคนที่ไม่มา แล้วกดบันทึก`}
        back={{ href: base, label: "สารสนเทศมาเรียนรายวัน" }}
        actions={
          a.membership.role === "SCHOOL_ADMIN" ? (
            <Link href={`${base}/settings`} className="text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400">
              ครูที่ปรึกษา · เวลาเข้าแถว →
            </Link>
          ) : undefined
        }
      />
      <CheckSheet
        key={`${selected.id}:${iso}`}
        schoolCode={schoolCode}
        rooms={rooms.map((r) => ({ id: r.id, label: classLabel(r.grade, r.room), mine: a.myRoomIds.has(r.id) }))}
        classroomId={selected.id}
        roomLabel={classLabel(selected.grade, selected.room)}
        advisors={advisors.map((x) => `${x.staff.person.prefix ?? ""}${x.staff.person.firstName} ${x.staff.person.lastName}`)}
        iso={iso}
        today={today}
        minDate={minDate}
        notSchoolDay={!a.settings.schoolDays.includes(weekday)}
        students={students}
        checked={check ? { at: check.checkedAt.toISOString(), by: checkedBy } : null}
      />
    </div>
  );
}
