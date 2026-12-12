import { Suspense } from "react";
import Link from "next/link";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { tenantPathSegment } from "@/core/district";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { byGrade, classLabel } from "@/core/students/grades";
import { ATTENDANCE_STATUS_META, type AttendanceStatus } from "@/core/academic/grading";
import { resolveEffectiveGradingAccess } from "@/core/academic/grading-window";
import { normalizeCourseAssessment } from "@/core/academic/assessments";
import { normalizeAssistConfig } from "@/core/academic/assessment-assist";
import { guessActivityTemplate, normalizeActivityChecks, normalizeActivityConfig, normalizeActivityTemplates } from "@/core/academic/activity";
import { normalizeScoringConfig, normalizeUnitScores } from "@/core/academic/scoring";
import { PageHeader } from "@/components/backoffice/page-header";
import { btn } from "@/components/backoffice/styles";
import { AppIcon } from "@/components/icons/registry";
import { GradebookManager, type GradebookStudentRow } from "./gradebook-manager";

export default function GradebookPage(props: PageProps<"/[schoolCode]/manage/academic/gradebook">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลดระบบลงทะเบียนเรียน / เช็คชื่อ / ปพ.5…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/academic/gradebook">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
  };

  const { school, membership, session } = await requireSchoolMember(schoolCode);
  const seg = tenantPathSegment(school);
  const base = `/${seg}/manage`;
  const isAcademicAdmin = canManageAcademic(membership);
  const access = await getAcademicAccess(school.id);
  if (!access.any) {
    return (
      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6 text-sm text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
        ยังไม่ได้เปิดสิทธิ์ใช้งานระบบฝ่ายบริหารวิชาการ
      </div>
    );
  }

  const tdb = tenantDb(school.id);
  const myStaff = !isAcademicAdmin
    ? await tdb.staff.findUnique({ where: { userId: session.user.id }, select: { id: true, person: { select: { prefix: true, firstName: true, lastName: true } } } })
    : null;
  if (!isAcademicAdmin && !myStaff) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        บัญชีของคุณยังไม่ได้เชื่อมกับทะเบียนบุคลากรผู้สอน กรุณาติดต่อผู้ดูแลระบบของโรงเรียน
      </div>
    );
  }
  const years = await tdb.academicYear.findMany({
    orderBy: [{ isCurrent: "desc" }, { year: "desc" }],
    select: { id: true, year: true, isCurrent: true },
  });
  if (years.length === 0) {
    return (
      <div className="space-y-4">
        <PageHeader title="ลงทะเบียนเรียน · เช็คชื่อ · ปพ.5" description="ยังไม่มีปีการศึกษา กรุณาสร้างปีการศึกษาก่อน" />
        <Link href={`${base}/students/years`} className={btn("primary")}>
          ไปที่หน้าจัดการปีการศึกษา
        </Link>
      </div>
    );
  }

  const selectedYear = years.find((y) => y.id === one("year")) ?? years.find((y) => y.isCurrent) ?? years[0];
  const termRaw = Number(one("term") || "1");
  const selectedTerm = [0, 1, 2].includes(termRaw) ? termRaw : 1;

  const [allClassrooms, allOfferings, totalEnrolledInTerm, defaultSchedule] = await Promise.all([
    tdb.classroom.findMany({ where: { yearId: selectedYear.id }, select: { id: true, grade: true, room: true } }),
    tdb.courseOffering.findMany({
      where: {
        yearId: selectedYear.id,
        termNumber: selectedTerm,
        ...(!isAcademicAdmin && myStaff ? { teacherId: myStaff.id } : {}),
      },
      include: {
        classroom: { select: { id: true, grade: true, room: true } },
        subject: { select: { code: true, nameTh: true, kind: true, program: { select: { code: true, stage: true } } } },
        teacher: { select: { id: true, person: { select: { prefix: true, firstName: true, lastName: true } } } },
        _count: { select: { courseEnrollments: true } },
      },
    }),
    tdb.courseEnrollment.count({
      where: {
        yearId: selectedYear.id,
        termNumber: selectedTerm,
        ...(!isAcademicAdmin && myStaff ? { offering: { teacherId: myStaff.id } } : {}),
      },
    }),
    tdb.bellSchedule.findFirst({
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      include: { periods: { orderBy: [{ sortOrder: "asc" }, { periodNo: "asc" }] } },
    }),
  ]);
  const myRoomIds = new Set(allOfferings.map((o) => o.classroomId));
  const classrooms = isAcademicAdmin ? allClassrooms : allClassrooms.filter((c) => myRoomIds.has(c.id));

  classrooms.sort((a, b) => byGrade(a.grade, b.grade) || a.room - b.room);
  const selectedRoomId = classrooms.find((c) => c.id === one("room"))?.id ?? "";
  const filteredOfferings = allOfferings
    .filter((o) => !selectedRoomId || o.classroomId === selectedRoomId)
    .sort(
      (a, b) =>
        byGrade(a.classroom.grade, b.classroom.grade) ||
        a.classroom.room - b.classroom.room ||
        a.subject.code.localeCompare(b.subject.code, "th"),
    );

  const selectedOffering = filteredOfferings.find((o) => o.id === one("offering")) ?? filteredOfferings[0] ?? null;
  const activeScoringConfig = normalizeScoringConfig(selectedOffering?.scoringConfig);
  const [pendingRatioRequestsRaw, globalWin, teacherOv, offeringOv] = await Promise.all([
    selectedOffering
      ? tdb.scoreRatioRequest.findMany({
          where: isAcademicAdmin ? { status: "PENDING" } : { offeringId: selectedOffering.id, status: "PENDING" },
          include: {
            offering: {
              select: {
                classroom: { select: { grade: true, room: true } },
                subject: { select: { code: true, nameTh: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 20,
        })
      : Promise.resolve([]),
    tdb.gradingWindow.findUnique({ where: { yearId_termNumber: { yearId: selectedYear.id, termNumber: selectedTerm } } }),
    selectedOffering?.teacher?.id
      ? tdb.gradingOverride.findFirst({
          where: { yearId: selectedYear.id, termNumber: selectedTerm, staffId: selectedOffering.teacher.id, offeringId: null },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve(null),
    selectedOffering
      ? tdb.gradingOverride.findFirst({
          where: { yearId: selectedYear.id, termNumber: selectedTerm, offeringId: selectedOffering.id },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve(null),
  ]);
  const effectiveGradingAccess = resolveEffectiveGradingAccess({
    globalWindow: globalWin,
    teacherOverride: teacherOv,
    offeringOverride: offeringOv,
  });
  const timetableTeacherId = !isAcademicAdmin && myStaff ? myStaff.id : selectedOffering?.teacher?.id ?? null;
  const timetableSlotsRaw = timetableTeacherId
    ? await tdb.timetableSlot.findMany({
        where: { yearId: selectedYear.id, termNumber: selectedTerm, teacherId: timetableTeacherId },
        include: {
          classroom: { select: { grade: true, room: true } },
          offering: { select: { id: true, subject: { select: { code: true, nameTh: true } } } },
        },
        orderBy: [{ dayOfWeek: "asc" }, { periodNo: "asc" }],
      })
    : [];
  const timetableTitle = !isAcademicAdmin
    ? `ตารางสอนของฉัน · ปี ${selectedYear.year} ${selectedTerm === 0 ? "(ตลอดปี)" : `ภาคเรียนที่ ${selectedTerm}`}`
    : selectedOffering?.teacher
      ? `ตารางสอน ${selectedOffering.teacher.person.prefix ?? ""}${selectedOffering.teacher.person.firstName} ${selectedOffering.teacher.person.lastName} · ปี ${selectedYear.year} ${selectedTerm === 0 ? "(ตลอดปี)" : `ภาคเรียนที่ ${selectedTerm}`}`
      : `ตารางสอน · ปี ${selectedYear.year}`;

  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
  const selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(one("date")) ? one("date") : todayIso;
  const selectedPeriod = Math.max(0, Math.min(12, Math.floor(Number(one("period") || "0"))));
  const initialTab: "grades" | "attendance" | "assessments" =
    one("tab") === "attendance" ? "attendance" : one("tab") === "assessments" ? "assessments" : "grades";

  let students: GradebookStudentRow[] = [];
  if (selectedOffering) {
    const [enrollments, roomNumbers, attAll] = await Promise.all([
      tdb.courseEnrollment.findMany({
        where: { offeringId: selectedOffering.id, status: "ENROLLED" },
        include: {
          student: {
            select: {
              id: true,
              studentCode: true,
              person: { select: { prefix: true, firstName: true, lastName: true, gender: true } },
            },
          },
        },
      }),
      tdb.studentEnrollment.findMany({
        where: { yearId: selectedYear.id, classroomId: selectedOffering.classroomId },
        select: { studentId: true, number: true },
      }),
      tdb.attendanceRecord.findMany({
        where: { offeringId: selectedOffering.id },
        select: { studentId: true, date: true, periodNo: true, status: true, note: true },
      }),
    ]);

    const numByStudent = new Map(roomNumbers.map((r) => [r.studentId, r.number]));
    const attStats = new Map<string, { total: number; present: number; late: number; today?: AttendanceStatus; todayNote?: string }>();
    for (const a of attAll) {
      const cur = attStats.get(a.studentId) ?? { total: 0, present: 0, late: 0 };
      cur.total++;
      if (a.status === "LATE") cur.late++;
      const meta = ATTENDANCE_STATUS_META[a.status as AttendanceStatus];
      if (meta?.countsAsPresent) cur.present++;
      const iso = a.date.toISOString().slice(0, 10);
      if (iso === selectedDate && (selectedPeriod === 0 || a.periodNo === selectedPeriod)) {
        cur.today = a.status as AttendanceStatus;
        if (a.note) cur.todayNote = a.note;
      }
      attStats.set(a.studentId, cur);
    }

    students = enrollments
      .map((e): GradebookStudentRow => {
        const st = attStats.get(e.studentId);
        const p = e.student.person;
        return {
          enrollmentId: e.id,
          studentId: e.studentId,
          number: numByStudent.get(e.studentId) ?? null,
          studentCode: e.student.studentCode,
          fullName: `${p.prefix ?? ""}${p.firstName} ${p.lastName}`,
          unitScores: Object.fromEntries(
            Object.entries(normalizeUnitScores(e.unitScores)).map(([k, v]) => [k, v !== null ? String(v) : ""]),
          ),
          scoreCollect: e.scoreCollect !== null ? String(Number(e.scoreCollect)) : "",
          scoreMidterm: e.scoreMidterm !== null ? String(Number(e.scoreMidterm)) : "",
          scoreFinal: e.scoreFinal !== null ? String(Number(e.scoreFinal)) : "",
          grade: e.grade ?? "",
          originalGrade: e.originalGrade ?? "",
          remedialGrade: e.remedialGrade ?? "",
          remedialScore: e.remedialScore !== null ? String(Number(e.remedialScore)) : "",
          remedialRound: e.remedialRound,
          locked: e.locked,
          note: e.note ?? "",
          attTotal: st?.total ?? 0,
          attPresent: st?.present ?? 0,
          attLate: st?.late ?? 0,
          todayStatus: st?.today ?? "PRESENT",
          todayNote: st?.todayNote ?? "",
          assessments: normalizeCourseAssessment(e.assessments),
          activityChecks: normalizeActivityChecks(e.activityChecks),
        };
      })
      .sort((a, b) => a.studentCode.localeCompare(b.studentCode, "th", { numeric: true }));
  }

  // ตัวช่วยประเมิน (งานวัดผลเปิด/ปิด) — stored with the ปพ. document settings
  const settingsRow = await tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { academicDocConfig: true } });
  const assistConfig = normalizeAssistConfig((settingsRow?.academicDocConfig as { assist?: unknown } | null)?.assist);
  const activityTemplates = normalizeActivityTemplates((settingsRow?.academicDocConfig as { activityTemplates?: unknown } | null)?.activityTemplates);
  const activityConfig =
    selectedOffering?.subject.kind === "ACTIVITY"
      ? normalizeActivityConfig(selectedOffering.activityConfig, guessActivityTemplate(selectedOffering.subject.nameTh, activityTemplates))
      : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={isAcademicAdmin ? "ลงทะเบียนเรียน · เช็คชื่อ · บันทึกคะแนน ปพ.5" : "สมุดบันทึกคะแนน ปพ.5 & เช็คชื่อ (รายวิชาที่ฉันสอน)"}
        description={
          isAcademicAdmin
            ? "ซิงก์รายชื่อนักเรียนเข้าทุกรายวิชาในคลิกเดียว เช็คชื่อเตือน มส. (< 80%) และตัดเกรดตามเกณฑ์ สพฐ. อัตโนมัติ"
            : `ครูผู้สอน: ${myStaff?.person.prefix ?? ""}${myStaff?.person.firstName ?? ""} ${myStaff?.person.lastName ?? ""} · แสดงเฉพาะรายวิชาและห้องเรียนที่ได้รับมอบหมาย`
        }
        actions={
          isAcademicAdmin ? (
            <div className="flex flex-wrap gap-2">
              <Link href={`${base}/academic/measurement`} className={btn("primary", "sm")}>
                ศูนย์งานวัดผล & ติดตามคะแนน
              </Link>
              <Link href={`${base}/academic`} className={btn("secondary", "sm")}>
                <AppIcon name="back" className="h-4 w-4" /> กลับฝ่ายวิชาการ
              </Link>
            </div>
          ) : undefined
        }
      />

      <GradebookManager
        key={`${selectedOffering?.id ?? "none"}-${selectedDate}-${selectedPeriod}`}
        schoolCode={seg}
        basePath={base}
        canSyncAll={isAcademicAdmin}
        gradingAccess={effectiveGradingAccess}
        years={years}
        selectedYearId={selectedYear.id}
        selectedTerm={selectedTerm}
        rooms={classrooms.map((c) => ({ id: c.id, label: classLabel(c.grade, c.room) }))}
        selectedRoomId={selectedRoomId}
        offerings={filteredOfferings.map((o) => ({
          id: o.id,
          classroomId: o.classroomId,
          classroomLabel: classLabel(o.classroom.grade, o.classroom.room),
          subjectCode: o.subject.code,
          subjectName: o.subject.nameTh,
          subjectType: o.subject.kind,
          teacherName: o.teacher ? `${o.teacher.person.prefix ?? ""}${o.teacher.person.firstName} ${o.teacher.person.lastName}` : null,
          enrolledCount: o._count.courseEnrollments,
        }))}
        selectedOfferingId={selectedOffering?.id ?? ""}
        defaultAssessmentMode={
          selectedOffering?.subject.program?.code?.includes("2568") || selectedOffering?.subject.program?.stage === "PRIMARY"
            ? "cbec2568"
            : "obec2551"
        }
        selectedDate={selectedDate}
        selectedPeriod={selectedPeriod}
        initialTab={initialTab}
        students={students}
        scoringConfig={activeScoringConfig}
        assist={assistConfig}
        activityConfig={activityConfig}
        activityTemplates={activityTemplates}
        pendingRatioRequests={pendingRatioRequestsRaw.map((r) => ({
          id: r.id,
          offeringLabel: `[${classLabel(r.offering.classroom.grade, r.offering.classroom.room)}] ${r.offering.subject.code} ${r.offering.subject.nameTh}`,
          collectMax: r.collectMax,
          midtermMax: r.midtermMax,
          finalMax: r.finalMax,
          reason: r.reason,
          status: r.status,
        }))}
        totalEnrolledInTerm={totalEnrolledInTerm}
        totalOfferingsInTerm={allOfferings.length}
        timetableTitle={timetableTitle}
        timetablePeriods={(defaultSchedule?.periods ?? []).map((p) => ({
          periodNo: p.periodNo,
          label: p.label,
          startTime: p.startTime,
          endTime: p.endTime,
          isBreak: p.isBreak,
        }))}
        timetableSlots={timetableSlotsRaw.map((sl) => ({
          dayOfWeek: sl.dayOfWeek,
          periodNo: sl.periodNo,
          offeringId: sl.offering.id,
          subjectCode: sl.offering.subject.code,
          subjectName: sl.offering.subject.nameTh,
          classroomLabel: classLabel(sl.classroom.grade, sl.classroom.room),
          roomName: sl.roomName,
        }))}
      />
    </div>
  );
}
