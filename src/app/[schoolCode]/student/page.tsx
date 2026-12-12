import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { buildTranscript } from "@/core/academic/transcript";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { tenantPathSegment } from "@/core/district";
import { classLabel } from "@/core/students/grades";
import { computeModeLevel, normalizeCourseAssessment, type CompetencyLevel, type ObecQualityLevel } from "@/core/academic/assessments";
import { normalizeAcademicDocConfig } from "@/core/academic/doc-config";
import { StudentPortal, type PortalCourseRow } from "./student-portal";

export default function StudentPortalPage(props: PageProps<"/[schoolCode]/student">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-zinc-500">กำลังโหลดระบบผู้เรียน…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/student">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
  };

  const { school, membership, session } = await requireSchoolMember(schoolCode);
  const site = await getSite(schoolCode);
  if (!site) notFound();
  const seg = tenantPathSegment(school);
  const tdb = tenantDb(school.id);

  const previewId = membership.role === "SCHOOL_ADMIN" && /^[0-9a-f-]{36}$/i.test(one("studentId")) ? one("studentId") : null;
  if (!previewId) {
    // accounts created with the birth-date default must pick their own password first (PLAN §19.4)
    const me = await tdb.user.findUnique({ where: { id: session.user.id }, select: { mustChangePassword: true } });
    if (me?.mustChangePassword) redirect(`/${seg}/student/change-password`);
  }
  const student = await tdb.student.findFirst({
    where: previewId ? { id: previewId } : { userId: session.user.id },
    include: {
      person: true,
      contacts: true,
      enrollments: {
        orderBy: { year: { year: "desc" } },
        include: { year: { select: { id: true, year: true, isCurrent: true } }, classroom: { select: { id: true, grade: true, room: true } } },
      },
    },
  });

  if (!student) {
    return (
      <main className="mx-auto max-w-lg p-8 text-center">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <h1 className="text-base font-bold">บัญชีนี้ยังไม่ได้เชื่อมกับทะเบียนนักเรียน</h1>
          <p className="mt-2">กรุณาติดต่อครูทะเบียนหรือผู้ดูแลระบบของโรงเรียน</p>
          <Link href={`/${seg}`} className="mt-4 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white">
            กลับหน้าเว็บไซต์โรงเรียน
          </Link>
        </div>
      </main>
    );
  }

  const years = await tdb.academicYear.findMany({
    orderBy: [{ isCurrent: "desc" }, { year: "desc" }],
    select: { id: true, year: true, isCurrent: true },
  });
  const selectedYear = years.find((y) => y.id === one("year")) ?? years.find((y) => y.isCurrent) ?? years[0];
  const termRaw = Number(one("term") || "1");
  const selectedTerm = [0, 1, 2].includes(termRaw) ? termRaw : 1;

  const yearEnrollment = student.enrollments.find((e) => e.yearId === selectedYear?.id) ?? student.enrollments[0];
  const classroomLabel = yearEnrollment ? classLabel(yearEnrollment.classroom.grade, yearEnrollment.classroom.room) : "—";

  const [win, allEnrollments, attRows, settingsRow, defaultSchedule, timetableRaw, pendingReqCount] = await Promise.all([
    selectedYear
      ? tdb.gradingWindow.findUnique({ where: { yearId_termNumber: { yearId: selectedYear.id, termNumber: selectedTerm } } })
      : Promise.resolve(null),
    tdb.courseEnrollment.findMany({
      where: { studentId: student.id, status: "ENROLLED" },
      include: {
        offering: {
          include: {
            subject: { select: { code: true, nameTh: true, subjectGroup: true, kind: true, credits: true, hoursPerYear: true } },
            teacher: { select: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
          },
        },
      },
    }),
    selectedYear
      ? tdb.attendanceRecord.findMany({
          where: { studentId: student.id, offering: { yearId: selectedYear.id, termNumber: selectedTerm } },
          select: { offeringId: true, status: true },
        })
      : Promise.resolve([]),
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { academicDocConfig: true } }),
    tdb.bellSchedule.findFirst({
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      include: { periods: { orderBy: [{ sortOrder: "asc" }, { periodNo: "asc" }] } },
    }),
    selectedYear && yearEnrollment
      ? tdb.timetableSlot.findMany({
          where: { yearId: selectedYear.id, termNumber: selectedTerm, classroomId: yearEnrollment.classroomId },
          include: {
            offering: { include: { subject: { select: { code: true, nameTh: true } } } },
            teacher: { select: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
          },
          orderBy: [{ dayOfWeek: "asc" }, { periodNo: "asc" }],
        })
      : Promise.resolve([]),
    tdb.studentProfileRequest.count({ where: { studentId: student.id, status: "PENDING" } }),
  ]);

  const resultsPublished = membership.role === "SCHOOL_ADMIN" ? true : (win?.resultsPublished ?? false);

  // Attendance map per offering
  const attByOffering = new Map<string, PortalCourseRow["att"]>();
  for (const a of attRows) {
    const cur = attByOffering.get(a.offeringId) ?? { total: 0, present: 0, late: 0, activity: 0, sick: 0, leave: 0, absent: 0 };
    cur.total++;
    if (a.status === "PRESENT") cur.present++;
    else if (a.status === "LATE") cur.late++;
    else if (a.status === "ACTIVITY") cur.activity++;
    else if (a.status === "SICK") cur.sick++;
    else if (a.status === "LEAVE") cur.leave++;
    else if (a.status === "ABSENT") cur.absent++;
    attByOffering.set(a.offeringId, cur);
  }

  // Cumulative GPAX / credits: same rules as ใบตรวจสอบผลการเรียนสะสม (published terms only for students)
  const transcript = await buildTranscript(school.id, student.id, { publishedOnly: membership.role !== "SCHOOL_ADMIN" });
  let termWeighted = 0;
  let termCredits = 0;

  const termEnrollments = allEnrollments.filter((e) => e.yearId === selectedYear?.id && e.termNumber === selectedTerm);
  for (const e of allEnrollments) {
    const cr = e.offering.subject.credits !== null ? Number(e.offering.subject.credits) : 0;
    const gp = e.gradePoint !== null ? Number(e.gradePoint) : null;
    if (cr > 0 && gp !== null) {
      if (e.yearId === selectedYear?.id && e.termNumber === selectedTerm) {
        termWeighted += cr * gp;
        termCredits += cr;
      }
    }
  }

  const courses: PortalCourseRow[] = termEnrollments
    .map((e) => {
      const sub = e.offering.subject;
      const t = e.offering.teacher?.person;
      return {
        enrollmentId: e.id,
        subjectCode: sub.code,
        subjectName: sub.nameTh,
        subjectGroup: sub.subjectGroup,
        kind: sub.kind,
        credits: sub.credits !== null ? Number(sub.credits) : null,
        hoursPerYear: sub.hoursPerYear,
        teacherName: t ? `${t.prefix ?? ""}${t.firstName} ${t.lastName}` : null,
        scoreTotal: e.scoreTotal !== null ? Number(e.scoreTotal) : null,
        grade: e.grade,
        gradePoint: e.gradePoint !== null ? Number(e.gradePoint) : null,
        originalGrade: e.originalGrade,
        remedialGrade: e.remedialGrade,
        assessments: normalizeCourseAssessment(e.assessments),
        att: attByOffering.get(e.offeringId) ?? { total: 0, present: 0, late: 0, activity: 0, sick: 0, leave: 0, absent: 0 },
      };
    })
    .sort((a, b) => a.subjectCode.localeCompare(b.subjectCode, "th"));

  const rtwVals = courses.map((c) => c.assessments.rtw).filter((x): x is ObecQualityLevel => x !== null && x !== undefined);
  const traitVals = courses.map((c) => c.assessments.traitsSummary).filter((x): x is ObecQualityLevel => x !== null && x !== undefined);
  const compVals = courses.map((c) => c.assessments.competencySummary).filter((x): x is CompetencyLevel => x !== null && x !== undefined);

  const father = student.contacts.find((c) => c.role === "FATHER");
  const mother = student.contacts.find((c) => c.role === "MOTHER");

  return (
    <StudentPortal
      schoolCode={seg}
      schoolName={school.name}
      logoUrl={site.settings.logoKey ? mediaUrl(school.code, site.settings.logoKey) : null}
      primaryColor={site.settings.primaryColor}
      student={{
        id: student.id,
        studentCode: student.studentCode,
        fullName: `${student.person.prefix ?? ""}${student.person.firstName} ${student.person.lastName}`,
        classroomLabel,
        photoUrl: student.person.photoKey
          ? `/${schoolCode}/student/photo?v=${student.person.photoKey.split("/").pop()?.split(".")[0]?.slice(-8) ?? "1"}${previewId ? `&studentId=${previewId}` : ""}`
          : null,
        firstNameEn: student.person.firstNameEn,
        lastNameEn: student.person.lastNameEn,
        phone: student.person.phone,
        email: student.person.email,
        nationalIdLast4: student.person.nationalIdLast4,
        fatherName: father ? [father.prefix, father.firstName, father.lastName].filter(Boolean).join(" ") : null,
        fatherIdLast4: father?.nationalIdLast4 ?? null,
        motherName: mother ? [mother.prefix, mother.firstName, mother.lastName].filter(Boolean).join(" ") : null,
        motherIdLast4: mother?.nationalIdLast4 ?? null,
      }}
      years={years}
      selectedYearId={selectedYear?.id ?? ""}
      selectedYearNum={selectedYear?.year ?? 2569}
      selectedTerm={selectedTerm}
      resultsPublished={resultsPublished}
      courses={courses}
      termGpa={termCredits > 0 ? Math.round((termWeighted / termCredits) * 100) / 100 : null}
      cumulativeGpax={transcript.gpax}
      totalCreditsEarned={transcript.coreEarned + transcript.electiveEarned}
      transcriptHref={`/${seg}/student/transcript${previewId ? `?studentId=${previewId}` : ""}`}
      rtwSummary={computeModeLevel(rtwVals)}
      traitsSummary={computeModeLevel(traitVals)}
      competencySummary={computeModeLevel(compVals)}
      timetablePeriods={(defaultSchedule?.periods ?? []).map((p) => ({
        periodNo: p.periodNo,
        startTime: p.startTime,
        endTime: p.endTime,
        isBreak: p.isBreak,
      }))}
      timetableSlots={timetableRaw.map((sl) => ({
        dayOfWeek: sl.dayOfWeek,
        periodNo: sl.periodNo,
        subjectCode: sl.offering.subject.code,
        subjectName: sl.offering.subject.nameTh,
        teacherName: sl.teacher ? `${sl.teacher.person.prefix ?? ""}${sl.teacher.person.firstName} ${sl.teacher.person.lastName}` : null,
        roomName: sl.roomName,
      }))}
      docConfig={normalizeAcademicDocConfig(settingsRow?.academicDocConfig)}
      pendingRequestCount={pendingReqCount}
    />
  );
}
