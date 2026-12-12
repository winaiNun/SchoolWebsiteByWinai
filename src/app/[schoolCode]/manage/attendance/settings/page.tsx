import { Suspense } from "react";
import { PageHeader } from "@/components/backoffice/page-header";
import { EmptyState } from "@/components/backoffice/ui";
import { byGrade, classLabel } from "@/core/students/grades";
import { dailyAccess } from "../access";
import { AdvisorsForm, HomeSectionToggle, SettingsForm, type AdvisorRoom } from "./settings-forms";
import { getSite } from "@/core/site/data";
import { tenantPathSegment } from "@/core/district";

export default function DailySettingsPage(props: PageProps<"/[schoolCode]/manage/attendance/settings">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/[schoolCode]/manage/attendance/settings">) {
  const { schoolCode } = await params;
  const a = await dailyAccess(schoolCode, { adminOnly: true });
  const base = `/${schoolCode}/manage/attendance`;
  const site = await getSite(schoolCode);

  const [rooms, staff, advisors, counts] = a.year
    ? await Promise.all([
        a.tdb.classroom.findMany({ where: { yearId: a.year.id }, select: { id: true, grade: true, room: true } }),
        a.tdb.staff.findMany({
          where: { status: "ACTIVE" },
          select: { id: true, position: true, userId: true, person: { select: { prefix: true, firstName: true, lastName: true } } },
        }),
        a.tdb.classroomAdvisor.findMany({ where: { classroom: { yearId: a.year.id } }, select: { classroomId: true, staffId: true, slot: true } }),
        a.tdb.studentEnrollment.groupBy({ by: ["classroomId"], where: { yearId: a.year.id, student: { status: "ACTIVE" } }, _count: { _all: true } }),
      ])
    : [[], [], [], []];
  rooms.sort((x, y) => byGrade(x.grade, y.grade) || x.room - y.room);
  staff.sort((x, y) => x.person.firstName.localeCompare(y.person.firstName, "th"));
  const countOf = new Map(counts.map((c) => [c.classroomId, c._count._all]));
  const advisorRooms: AdvisorRoom[] = rooms.map((r) => {
    const mine = advisors.filter((x) => x.classroomId === r.id).sort((p, q) => p.slot - q.slot);
    return { id: r.id, label: classLabel(r.grade, r.room), grade: r.grade, students: countOf.get(r.id) ?? 0, a1: mine[0]?.staffId ?? "", a2: mine[1]?.staffId ?? "" };
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="ครูที่ปรึกษา · เวลาเข้าแถว"
        description="กำหนดครูที่ปรึกษาห้องละ 1–2 คน (ครูที่ปรึกษาเห็นและเช็คได้เฉพาะห้องตัวเอง) และเวลาที่ใช้ในการเช็คชื่อรายวัน"
        back={{ href: base, label: "สารสนเทศมาเรียนรายวัน" }}
      />
      {site && (
        <HomeSectionToggle
          schoolCode={schoolCode}
          visible={Boolean(site.settings.pageSections.home.find((x) => x.type === "dailyAttendance")?.enabled)}
          siteHref={`/${tenantPathSegment(site.school)}`}
          settingsHref={`/${schoolCode}/manage/settings`}
        />
      )}
      <SettingsForm schoolCode={schoolCode} settings={a.settings} />
      {!a.year || rooms.length === 0 ? (
        <EmptyState icon="student" title="ยังไม่มีห้องเรียนในปีการศึกษาปัจจุบัน" description="นำเข้ารายชื่อจาก DMC ก่อน" />
      ) : (
        <AdvisorsForm
          schoolCode={schoolCode}
          yearId={a.year.id}
          year={a.year.year}
          rooms={advisorRooms}
          staff={staff.map((s) => ({ id: s.id, name: `${s.person.prefix ?? ""}${s.person.firstName} ${s.person.lastName}`, position: s.position, hasAccount: Boolean(s.userId) }))}
        />
      )}
    </div>
  );
}
