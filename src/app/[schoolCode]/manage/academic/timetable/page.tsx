import { Suspense } from "react";
import Link from "next/link";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { tenantPathSegment } from "@/core/district";
import { mediaUrl } from "@/core/site/urls";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { byGrade, classLabel } from "@/core/students/grades";
import { PageHeader } from "@/components/backoffice/page-header";
import { btn } from "@/components/backoffice/styles";
import { TimetableManager } from "./timetable-manager";

export default function TimetablePage({ params }: PageProps<"/[schoolCode]/manage/academic/timetable">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลดระบบจัดตารางเรียน–ตารางสอน…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[schoolCode]/manage/academic/timetable">["params"] }) {
  const { schoolCode } = await params;
  const { school, membership } = await requireSchoolMember(schoolCode);
  const seg = tenantPathSegment(school);
  const base = `/${seg}/manage`;

  if (!canManageAcademic(membership)) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        คุณไม่มีสิทธิ์เข้าถึงระบบจัดตารางเรียน–ตารางสอน
      </div>
    );
  }

  const access = await getAcademicAccess(school.id);
  if (!access.timetable) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        โรงเรียนยังไม่ได้เปิดสิทธิ์ใช้งาน <b>ระบบจัดตารางเรียน–ตารางสอน</b> กรุณาติดต่อผู้ดูแลแพลตฟอร์ม
      </div>
    );
  }

  const tdb = tenantDb(school.id);
  const [years, classrooms, schedules, offerings, slots, staffList, rooms, unavailabilities, subjects, schoolSettings] = await Promise.all([
    tdb.academicYear.findMany({ orderBy: [{ isCurrent: "desc" }, { year: "desc" }] }),
    tdb.classroom.findMany({ orderBy: [{ grade: "asc" }, { room: "asc" }] }),
    tdb.bellSchedule.findMany({
      include: { periods: { orderBy: [{ sortOrder: "asc" }, { periodNo: "asc" }] } },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    }),
    tdb.courseOffering.findMany({
      include: {
        subject: { select: { code: true, nameTh: true, subjectGroup: true, blockSize: true, preferredTime: true } },
        teacher: { include: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
        room: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ subject: { code: "asc" } }],
    }),
    tdb.timetableSlot.findMany({
      include: {
        classroom: { select: { grade: true, room: true } },
        offering: { include: { subject: { select: { code: true, nameTh: true, subjectGroup: true } } } },
        teacher: { include: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
        room: { select: { id: true, code: true, name: true } },
      },
    }),
    tdb.staff.findMany({
      where: { status: "ACTIVE" },
      include: { person: { select: { prefix: true, firstName: true, lastName: true } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    tdb.academicRoom.findMany({
      where: { active: true },
      include: { ownerStaff: { include: { person: { select: { prefix: true, firstName: true, lastName: true } } } } },
      orderBy: [{ building: "asc" }, { code: "asc" }],
    }),
    tdb.teacherUnavailability.findMany({
      include: { staff: { include: { person: { select: { prefix: true, firstName: true, lastName: true } } } } },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
    tdb.subject.findMany({
      where: { active: true },
      select: { id: true, code: true, nameTh: true, kind: true, gradeLevel: true, hoursPerWeek: true },
      orderBy: [{ gradeLevel: "asc" }, { code: "asc" }],
    }),
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { logoKey: true } }),
  ]);

  const sortedClassrooms = [...classrooms].sort((a, b) => byGrade(a.grade, b.grade) || a.room - b.room);
  const director = staffList.find((st) => st.leadership === "DIRECTOR" || st.position.includes("ผู้อำนวยการโรงเรียน"));
  const deputy = staffList.find((st) => st.leadership === "DEPUTY" || st.position.includes("รองผู้อำนวยการ"));
  const fullName = (p: { prefix: string | null; firstName: string; lastName: string }) =>
    `${p.prefix ?? ""}${p.firstName} ${p.lastName}`.trim();

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          back={{ href: `${base}/academic`, label: "ภาพรวมวิชาการ" }}
          title="งานจัดตารางเรียน–ตารางสอน"
          description="คลังห้องเรียน, โครงสร้างคาบเรียนแยกช่วงชั้น, คาบหลีก/ประชุมครู, จัดตารางอัตโนมัติ และพิมพ์ A4 แนวนอน/แนวตั้ง (2 ตาราง/แผ่น)"
          actions={
            access.curriculum ? (
              <Link href={`${base}/academic/curriculum`} className={btn("secondary", "sm")}>
                ← จัดการหลักสูตรและครูผู้สอน
              </Link>
            ) : undefined
          }
        />
      </div>

      <TimetableManager
        schoolCode={seg}
        schoolName={school.name}
        schoolLogoUrl={schoolSettings?.logoKey ? mediaUrl(school.code, schoolSettings.logoKey) : null}
        directorName={director ? fullName(director.person) : ""}
        academicHeadName={deputy ? fullName(deputy.person) : ""}
        years={years.map((y) => ({ id: y.id, year: y.year, isCurrent: y.isCurrent }))}
        classrooms={sortedClassrooms.map((c) => ({
          id: c.id,
          yearId: c.yearId,
          grade: c.grade,
          room: c.room,
          label: classLabel(c.grade, c.room),
        }))}
        schedules={schedules.map((sc) => ({
          id: sc.id,
          name: sc.name,
          stage: sc.stage,
          days: sc.days,
          isDefault: sc.isDefault,
          periods: sc.periods.map((p) => ({
            periodNo: p.periodNo,
            label: p.label,
            startTime: p.startTime,
            endTime: p.endTime,
            isBreak: p.isBreak,
          })),
        }))}
        rooms={rooms.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          building: r.building ?? "",
          roomType: r.roomType,
          subjectGroup: r.subjectGroup ?? "",
          ownerStaffId: r.ownerStaffId ?? "",
          ownerStaffName: r.ownerStaff ? fullName(r.ownerStaff.person) : "",
          capacity: r.capacity,
          shared: r.shared,
        }))}
        unavailabilities={unavailabilities.map((u) => ({
          id: u.id,
          staffId: u.staffId,
          staffName: fullName(u.staff.person),
          dayOfWeek: u.dayOfWeek,
          startTime: u.startTime,
          endTime: u.endTime,
          reason: u.reason,
        }))}
        offerings={offerings.map((o) => ({
          id: o.id,
          yearId: o.yearId,
          termNumber: o.termNumber,
          classroomId: o.classroomId,
          subjectCode: o.subject.code,
          subjectName: o.subject.nameTh,
          subjectGroup: o.subject.subjectGroup,
          teacherId: o.teacherId ?? "",
          teacherName: o.teacher ? fullName(o.teacher.person) : "",
          roomId: o.roomId ?? "",
          roomName: o.room?.name ?? o.roomName ?? "",
          periodsPerWeek: o.periodsPerWeek,
        }))}
        slots={slots.map((sl) => ({
          id: sl.id,
          yearId: sl.yearId,
          termNumber: sl.termNumber,
          scheduleId: sl.scheduleId,
          classroomId: sl.classroomId,
          classroomLabel: classLabel(sl.classroom.grade, sl.classroom.room),
          offeringId: sl.offeringId,
          subjectCode: sl.offering.subject.code,
          subjectName: sl.offering.subject.nameTh,
          subjectGroup: sl.offering.subject.subjectGroup,
          teacherId: sl.teacherId ?? "",
          teacherName: sl.teacher ? fullName(sl.teacher.person) : "",
          teacherShortName: sl.teacher ? `${sl.teacher.person.firstName} ${sl.teacher.person.lastName}`.trim() : "",
          dayOfWeek: sl.dayOfWeek,
          periodNo: sl.periodNo,
          roomId: sl.roomId ?? "",
          roomName: sl.room?.name ?? sl.roomName ?? "",
          roomCode: sl.room?.code ?? sl.roomName ?? "",
          isLocked: sl.isLocked,
          note: sl.note ?? "",
        }))}
        teachers={staffList.map((st) => ({
          id: st.id,
          name: fullName(st.person),
          shortName: `${st.person.firstName} ${st.person.lastName}`.trim(),
          position: st.position,
        }))}
        subjects={[...subjects].sort((a, b) => (a.kind === "ACTIVITY" ? -1 : 1) - (b.kind === "ACTIVITY" ? -1 : 1))}
      />
    </div>
  );
}
