import { NextResponse } from "next/server";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { classLabel } from "@/core/students/grades";
import { normalizeScoringConfig, normalizeUnitScores } from "@/core/academic/scoring";
import { buildGradebookTemplateBuffer } from "@/core/academic/gradebook-excel";

const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(
  req: Request,
  context: { params: Promise<{ schoolCode: string }> },
) {
  const { schoolCode } = await context.params;
  const { searchParams } = new URL(req.url);
  const offeringId = searchParams.get("offeringId") ?? "";
  if (!UUID.test(offeringId)) {
    return NextResponse.json({ error: "offeringId ไม่ถูกต้อง" }, { status: 400 });
  }

  const { school, membership, session } = await requireSchoolMember(schoolCode);
  const access = await getAcademicAccess(school.id);
  if (!access.any) return NextResponse.json({ error: "ยังไม่ได้เปิดสิทธิ์ฝ่ายวิชาการ" }, { status: 403 });

  const tdb = tenantDb(school.id);
  const offering = await tdb.courseOffering.findUnique({
    where: { id: offeringId },
    include: {
      year: { select: { year: true } },
      classroom: { select: { id: true, grade: true, room: true } },
      subject: { select: { code: true, nameTh: true } },
      teacher: { select: { id: true, userId: true, person: { select: { prefix: true, firstName: true, lastName: true } } } },
    },
  });
  if (!offering) return NextResponse.json({ error: "ไม่พบรายวิชา" }, { status: 404 });

  if (!canManageAcademic(membership)) {
    if (!offering.teacher || offering.teacher.userId !== session.user.id) {
      return NextResponse.json({ error: "ไม่มีสิทธิ์ส่งออกเทมเพลตรายวิชานี้" }, { status: 403 });
    }
  }

  const [enrollments, roomNumbers] = await Promise.all([
    tdb.courseEnrollment.findMany({
      where: { offeringId: offering.id, status: "ENROLLED" },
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
      where: { yearId: offering.yearId, classroomId: offering.classroomId },
      select: { studentId: true, number: true },
    }),
  ]);
  const numMap = new Map(roomNumbers.map((r) => [r.studentId, r.number]));

  const students = enrollments
    .map((e) => ({
      enrollmentId: e.id,
      studentId: e.studentId,
      number: numMap.get(e.studentId) ?? null,
      studentCode: e.student.studentCode,
      fullName: `${e.student.person.prefix ?? ""}${e.student.person.firstName} ${e.student.person.lastName}`,
      unitScores: normalizeUnitScores(e.unitScores),
      scoreMidterm: e.scoreMidterm !== null ? Number(e.scoreMidterm) : null,
      scoreFinal: e.scoreFinal !== null ? Number(e.scoreFinal) : null,
      grade: e.grade,
    }))
    .sort((a, b) => a.studentCode.localeCompare(b.studentCode, "th", { numeric: true }));

  const config = normalizeScoringConfig(offering.scoringConfig);
  const classroomLabel = classLabel(offering.classroom.grade, offering.classroom.room);
  const teacherName = offering.teacher
    ? `${offering.teacher.person.prefix ?? ""}${offering.teacher.person.firstName} ${offering.teacher.person.lastName}`
    : null;

  const buffer = await buildGradebookTemplateBuffer({
    schoolName: school.name,
    year: offering.year.year,
    termNumber: offering.termNumber,
    offeringId: offering.id,
    classroomLabel,
    subjectCode: offering.subject.code,
    subjectName: offering.subject.nameTh,
    teacherName,
    config,
    students,
  });

  const safeCode = offering.subject.code.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeRoom = `${offering.classroom.grade}-${offering.classroom.room}`;
  const fileName = `grade-template-${safeCode || "course"}-${safeRoom}-${offering.year.year}-T${offering.termNumber}.xlsx`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
