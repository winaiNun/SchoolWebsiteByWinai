import { Suspense } from "react";
import Link from "next/link";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { tenantPathSegment } from "@/core/district";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { byGrade, classLabel } from "@/core/students/grades";
import { PageHeader } from "@/components/backoffice/page-header";
import { btn } from "@/components/backoffice/styles";
import { CurriculumManager } from "./curriculum-manager";

export default function CurriculumPage({ params }: PageProps<"/[schoolCode]/manage/academic/curriculum">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลดงานหลักสูตรและรายวิชา…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[schoolCode]/manage/academic/curriculum">["params"] }) {
  const { schoolCode } = await params;
  const { school, membership } = await requireSchoolMember(schoolCode);
  const seg = tenantPathSegment(school);
  const base = `/${seg}/manage`;

  if (!canManageAcademic(membership)) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        คุณไม่มีสิทธิ์เข้าถึงงานหลักสูตร
      </div>
    );
  }

  const access = await getAcademicAccess(school.id);
  if (!access.curriculum) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        โรงเรียนยังไม่ได้เปิดสิทธิ์ใช้งาน <b>งานหลักสูตรและรายวิชา</b> กรุณาติดต่อผู้ดูแลแพลตฟอร์ม
      </div>
    );
  }

  const tdb = tenantDb(school.id);
  const [programs, subjects, years, classrooms, staffList, offerings, rooms] = await Promise.all([
    tdb.academicProgram.findMany({
      include: { _count: { select: { subjects: true } } },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    }),
    tdb.subject.findMany({
      include: { _count: { select: { offerings: true } } },
      orderBy: [{ gradeLevel: "asc" }, { subjectGroup: "asc" }, { code: "asc" }],
    }),
    tdb.academicYear.findMany({ orderBy: [{ isCurrent: "desc" }, { year: "desc" }] }),
    tdb.classroom.findMany({ orderBy: [{ grade: "asc" }, { room: "asc" }] }),
    tdb.staff.findMany({
      where: { status: "ACTIVE" },
      include: { person: { select: { prefix: true, firstName: true, lastName: true } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    tdb.courseOffering.findMany({
      include: {
        subject: { select: { id: true, code: true, nameTh: true, subjectGroup: true, kind: true, gradeLevel: true } },
        teacher: { include: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
        room: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ subject: { code: "asc" } }],
    }),
    tdb.academicRoom.findMany({
      where: { active: true },
      include: { ownerStaff: { include: { person: { select: { prefix: true, firstName: true, lastName: true } } } } },
      orderBy: [{ building: "asc" }, { code: "asc" }],
    }),
  ]);

  const sortedClassrooms = [...classrooms].sort((a, b) => byGrade(a.grade, b.grade) || a.room - b.room);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: `${base}/academic`, label: "ภาพรวมวิชาการ" }}
        title="งานหลักสูตรและรายวิชา"
        description="จัดการแผนการเรียน (ปฐมวัย/ประถม/มัธยม/อื่น ๆ), คลังรายวิชา, นำเข้าหลักสูตร สพฐ. และเปิดสอนรายห้องเรียน"
        actions={
          access.timetable ? (
            <Link href={`${base}/academic/timetable`} className={btn("secondary", "sm")}>
              ไปจัดตารางเรียน–ตารางสอน →
            </Link>
          ) : undefined
        }
      />

      <CurriculumManager
        schoolCode={seg}
        programs={programs.map((p) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          stage: p.stage,
          gradingCycle: p.gradingCycle,
          creditUnit: p.creditUnit,
          description: p.description ?? "",
          subjectCount: p._count.subjects,
        }))}
        subjects={subjects.map((s) => ({
          id: s.id,
          programId: s.programId ?? "",
          code: s.code,
          nameTh: s.nameTh,
          nameEn: s.nameEn ?? "",
          subjectGroup: s.subjectGroup,
          kind: s.kind,
          gradeLevel: s.gradeLevel,
          credits: s.credits ? Number(s.credits) : null,
          hoursPerYear: s.hoursPerYear,
          hoursPerWeek: s.hoursPerWeek,
          blockSize: s.blockSize,
          blockPattern: s.blockPattern ?? "",
          preferredTime: s.preferredTime,
          description: s.description ?? "",
          active: s.active,
          usageCount: s._count.offerings,
        }))}
        years={years.map((y) => ({ id: y.id, year: y.year, isCurrent: y.isCurrent }))}
        classrooms={sortedClassrooms.map((c) => ({
          id: c.id,
          yearId: c.yearId,
          grade: c.grade,
          room: c.room,
          label: classLabel(c.grade, c.room),
        }))}
        teachers={staffList.map((st) => ({
          id: st.id,
          name: `${st.person.prefix ?? ""}${st.person.firstName} ${st.person.lastName}`.trim(),
          position: st.position,
        }))}
        offerings={offerings.map((o) => ({
          id: o.id,
          yearId: o.yearId,
          termNumber: o.termNumber,
          classroomId: o.classroomId,
          subjectId: o.subjectId,
          subjectCode: o.subject.code,
          subjectName: o.subject.nameTh,
          subjectGroup: o.subject.subjectGroup,
          teacherId: o.teacherId ?? "",
          teacherName: o.teacher
            ? `${o.teacher.person.prefix ?? ""}${o.teacher.person.firstName} ${o.teacher.person.lastName}`.trim()
            : "",
          roomId: o.roomId ?? "",
          roomName: o.room?.name ?? o.roomName ?? "",
          roomPool: o.roomPool ?? "",
          periodsPerWeek: o.periodsPerWeek,
        }))}
        rooms={rooms.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          building: r.building ?? "",
          roomType: r.roomType,
          subjectGroup: r.subjectGroup ?? "",
          ownerStaffName: r.ownerStaff
            ? `${r.ownerStaff.person.prefix ?? ""}${r.ownerStaff.person.firstName} ${r.ownerStaff.person.lastName}`.trim()
            : "",
          shared: r.shared,
        }))}
      />
    </div>
  );
}
