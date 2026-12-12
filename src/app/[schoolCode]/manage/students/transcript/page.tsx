import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { canManageAcademic } from "@/core/academic/access";
import { normalizeAcademicDocConfig } from "@/core/academic/doc-config";
import { buildTranscript } from "@/core/academic/transcript";
import { classLabel } from "@/core/students/grades";
import { PageHeader } from "@/components/backoffice/page-header";
import { TranscriptSheet } from "@/components/academic/transcript-sheet";
import { PrintButton } from "../accounts/print/print-button";

// ใบตรวจสอบผลการเรียนสะสม — ?student=<id> one student · ?class=<classroomId> every student of a room (by เลขที่).
// School admin / academic staff see every term (published or not) so they can check before announcing.

const UUID = /^[0-9a-f-]{36}$/i;

export default function TranscriptPrintPage(props: PageProps<"/[schoolCode]/manage/students/transcript">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/students/transcript">) {
  const { schoolCode } = await params;
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN" && !canManageAcademic(membership)) notFound();
  const site = await getSite(schoolCode);
  if (!site?.modules.students) notFound();
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" && UUID.test(sp[k] as string) ? (sp[k] as string) : null);
  const studentId = pick("student");
  const classId = pick("class");
  if (!studentId && !classId) notFound();
  const tdb = tenantDb(school.id);

  let list: { id: string; name: string; code: string; classLabel: string; rollNo: number | null }[] = [];
  let title = "";
  if (studentId) {
    const s = await tdb.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        studentCode: true,
        person: { select: { prefix: true, firstName: true, lastName: true } },
        enrollments: { orderBy: { year: { year: "desc" } }, take: 1, select: { number: true, classroom: { select: { grade: true, room: true } } } },
      },
    });
    if (!s) notFound();
    const e = s.enrollments[0];
    list = [
      {
        id: s.id,
        name: `${s.person.prefix ?? ""}${s.person.firstName} ${s.person.lastName}`,
        code: s.studentCode,
        classLabel: e ? classLabel(e.classroom.grade, e.classroom.room) : "",
        rollNo: e?.number ?? null,
      },
    ];
    title = list[0].name;
  } else {
    const room = await tdb.classroom.findUnique({ where: { id: classId! }, select: { id: true, grade: true, room: true, yearId: true } });
    if (!room) notFound();
    const rows = await tdb.studentEnrollment.findMany({
      where: { classroomId: room.id, yearId: room.yearId, student: { status: "ACTIVE" } },
      select: { number: true, student: { select: { id: true, studentCode: true, person: { select: { prefix: true, firstName: true, lastName: true } } } } },
    });
    const label = classLabel(room.grade, room.room);
    list = rows
      .map((r) => ({
        id: r.student.id,
        name: `${r.student.person.prefix ?? ""}${r.student.person.firstName} ${r.student.person.lastName}`,
        code: r.student.studentCode,
        classLabel: label,
        rollNo: r.number,
      }))
      .sort((a, b) => (a.rollNo ?? 999) - (b.rollNo ?? 999) || a.code.localeCompare(b.code, undefined, { numeric: true }));
    title = `ห้อง ${label} (${list.length} คน)`;
  }

  const [transcripts, settings] = await Promise.all([
    Promise.all(list.map((s) => buildTranscript(school.id, s.id, { publishedOnly: false }))),
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { academicDocConfig: true } }),
  ]);
  const cfg = normalizeAcademicDocConfig(settings?.academicDocConfig);
  const logo = site.settings.logoKey ? mediaUrl(school.code, site.settings.logoKey) : null;
  const back = studentId ? `/${schoolCode}/manage/students/${studentId}` : `/${schoolCode}/manage/students`;

  return (
    <div className="flex flex-col gap-4">
      <div className="print:hidden">
        <PageHeader
          title={`ใบตรวจสอบผลการเรียนสะสม · ${title}`}
          description="ปพ.1 ฉบับไม่เป็นทางการ สำหรับให้นักเรียน/ครูที่ปรึกษาตรวจความถูกต้อง · หน้าหลังบ้านแสดงทุกภาคเรียน รวมที่ยังไม่ประกาศผล · A4 หน้าละ 1 คน"
          back={{ href: back, label: studentId ? "ข้อมูลนักเรียน" : "นักเรียน" }}
          actions={<PrintButton />}
        />
      </div>
      <style>{`
        @page { size: A4 portrait; margin: 10mm; }
        .transcript-sheet { break-after: page; }
        .transcript-sheet:last-child { break-after: auto; }
        @media print { body { background: white !important; } }
      `}</style>
      <div className="flex flex-col gap-6">
        {list.map((s, i) => (
          <TranscriptSheet
            key={s.id}
            t={transcripts[i]}
            schoolName={school.name}
            affiliation={cfg.affiliationLabel}
            logo={logo}
            student={s}
            registrarName={cfg.registrarName}
          />
        ))}
      </div>
    </div>
  );
}
