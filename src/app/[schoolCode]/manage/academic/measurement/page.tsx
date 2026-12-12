import { Suspense } from "react";
import Link from "next/link";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { tenantPathSegment } from "@/core/district";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { DEFAULT_GRADING_WINDOW, REMEDIAL_ELIGIBLE_GRADES } from "@/core/academic/grading-window";
import { normalizeAcademicDocConfig } from "@/core/academic/doc-config";
import { normalizeAssistConfig } from "@/core/academic/assessment-assist";
import { classLabel } from "@/core/students/grades";
import { PageHeader } from "@/components/backoffice/page-header";
import { btn } from "@/components/backoffice/styles";
import { AppIcon } from "@/components/icons/registry";
import { AssessmentAssistForm } from "./assessment-assist-form";
import { ActivityTemplatesForm } from "./activity-templates-form";
import { normalizeActivityTemplates } from "@/core/academic/activity";
import { MeasurementDashboard, type ActiveOverrideItem, type TeacherGroupStats, type TeacherProgressRow } from "./measurement-dashboard";

export default function MeasurementPage(props: PageProps<"/[schoolCode]/manage/academic/measurement">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลดศูนย์ควบคุมงานวัดผล…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/academic/measurement">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
  };

  const { school, membership } = await requireSchoolMember(schoolCode);
  const seg = tenantPathSegment(school);
  const base = `/${seg}/manage`;

  if (!canManageAcademic(membership)) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        หน้านี้สำหรับผู้ดูแลระบบและงานวัดผล/ฝ่ายวิชาการเท่านั้น
      </div>
    );
  }
  const access = await getAcademicAccess(school.id);
  if (!access.any) {
    return (
      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6 text-sm text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
        ยังไม่ได้เปิดสิทธิ์ใช้งานระบบฝ่ายบริหารวิชาการ
      </div>
    );
  }

  const tdb = tenantDb(school.id);
  const years = await tdb.academicYear.findMany({
    orderBy: [{ isCurrent: "desc" }, { year: "desc" }],
    select: { id: true, year: true, isCurrent: true },
  });
  if (years.length === 0) {
    return (
      <div className="space-y-4">
        <PageHeader title="ศูนย์งานวัดผล & ติดตามคะแนน" description="ยังไม่มีปีการศึกษา" />
        <Link href={`${base}/students/years`} className={btn("primary")}>
          สร้างปีการศึกษา
        </Link>
      </div>
    );
  }

  const selectedYear = years.find((y) => y.id === one("year")) ?? years.find((y) => y.isCurrent) ?? years[0];
  const termRaw = Number(one("term") || "1");
  const selectedTerm = [0, 1, 2].includes(termRaw) ? termRaw : 1;

  const [win, overridesRaw, offerings, enrollments, settingsRow] = await Promise.all([
    tdb.gradingWindow.findUnique({ where: { yearId_termNumber: { yearId: selectedYear.id, termNumber: selectedTerm } } }),
    tdb.gradingOverride.findMany({
      where: {
        yearId: selectedYear.id,
        termNumber: selectedTerm,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: { createdAt: "desc" },
    }),
    tdb.courseOffering.findMany({
      where: { yearId: selectedYear.id, termNumber: selectedTerm },
      include: {
        classroom: { select: { grade: true, room: true } },
        subject: { select: { code: true, nameTh: true, subjectGroup: true, kind: true } },
        teacher: { select: { id: true, person: { select: { prefix: true, firstName: true, lastName: true } } } },
      },
    }),
    tdb.courseEnrollment.findMany({
      where: { yearId: selectedYear.id, termNumber: selectedTerm, status: "ENROLLED" },
      select: {
        offeringId: true,
        scoreCollect: true,
        scoreMidterm: true,
        scoreFinal: true,
        grade: true,
        remedialGrade: true,
        updatedAt: true,
      },
    }),
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { academicDocConfig: true } }),
  ]);

  const activeOverrides = overridesRaw;
  const overrideStaffSet = new Set(activeOverrides.map((ov) => ov.staffId).filter(Boolean) as string[]);

  // Map offerings by id & build per-teacher progress aggregation
  const offeringById = new Map(offerings.map((o) => [o.id, o]));
  const teacherMap = new Map<string, TeacherProgressRow>();

  for (const o of offerings) {
    if (!o.teacher) continue;
    const sid = o.teacher.id;
    const name = `${o.teacher.person.prefix ?? ""}${o.teacher.person.firstName} ${o.teacher.person.lastName}`;
    const cur: TeacherProgressRow = teacherMap.get(sid) ?? {
      ...emptyGroupStats(),
      staffId: sid,
      teacherName: name,
      lastUpdatedAt: null,
      hasOverride: overrideStaffSet.has(sid),
      byGroup: {},
    };
    cur.offeringCount++;
    const g = (cur.byGroup[o.subject.subjectGroup] ??= emptyGroupStats());
    g.offeringCount++;
    teacherMap.set(sid, cur);
  }

  for (const e of enrollments) {
    const off = offeringById.get(e.offeringId);
    if (!off?.teacher) continue;
    const row = teacherMap.get(off.teacher.id);
    if (!row) continue;
    // count into the teacher's total AND into the subject group (กลุ่มสาระ) of this offering
    // วิชากิจกรรมไม่มีคะแนน: นับว่า "กรอกแล้ว" เมื่อตัดสินผล ผ / มผ แล้ว (ทั้ง 3 ช่อง)
    const isActivity = off.subject.kind === "ACTIVITY";
    const decided = isActivity && (e.grade === "ผ" || e.grade === "มผ");
    for (const t of [row, (row.byGroup[off.subject.subjectGroup] ??= emptyGroupStats())]) {
      t.studentSlots++;
      if (isActivity) {
        t.activitySlots++;
        if (decided) t.activityDecided++;
      }
      if (decided || (!isActivity && e.scoreCollect !== null)) t.collectFilled++;
      if (decided || (!isActivity && e.scoreMidterm !== null)) t.midtermFilled++;
      if (decided || (!isActivity && e.scoreFinal !== null)) t.finalFilled++;
      if (e.grade && REMEDIAL_ELIGIBLE_GRADES.has(e.grade) && !e.remedialGrade) t.remedialPending++;
    }
    const iso = e.updatedAt.toISOString();
    if (!row.lastUpdatedAt || iso > row.lastUpdatedAt) row.lastUpdatedAt = iso;
  }

  const teacherProgress = [...teacherMap.values()].sort(
    (a, b) => a.collectFilled - b.collectFilled || a.teacherName.localeCompare(b.teacherName, "th"),
  );
  const allTeachers = [...teacherMap.values()]
    .map((t) => ({ id: t.staffId, name: t.teacherName }))
    .sort((a, b) => a.name.localeCompare(b.name, "th"));

  const teacherNameById = new Map(allTeachers.map((t) => [t.id, t.name]));
  const overridesView: ActiveOverrideItem[] = activeOverrides.map((ov) => {
    let targetLabel = "ไม่ระบุ";
    let targetKind: "TEACHER" | "OFFERING" = "TEACHER";
    if (ov.offeringId) {
      const o = offeringById.get(ov.offeringId);
      targetKind = "OFFERING";
      targetLabel = o ? `[${classLabel(o.classroom.grade, o.classroom.room)}] ${o.subject.code} ${o.subject.nameTh}` : ov.offeringId;
    } else if (ov.staffId) {
      targetLabel = teacherNameById.get(ov.staffId) ?? ov.staffId;
    }
    return {
      id: ov.id,
      targetLabel,
      targetKind,
      collectOpen: ov.collectOpen,
      midtermOpen: ov.midtermOpen,
      finalOpen: ov.finalOpen,
      remedialOpen: ov.remedialOpen,
      expiresAt: ov.expiresAt ? ov.expiresAt.toISOString() : null,
      note: ov.note,
    };
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="ศูนย์ควบคุมงานวัดผล & ติดตามการกรอกคะแนน"
        description="เปิด–ปิดการกรอกคะแนนทั้งโรงเรียนหรือเฉพาะครูรายบุคคล พร้อมติดตามความคืบหน้าการกรอกคะแนนเก็บ–กลางภาค–ปลายภาค"
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={`${base}/academic/gradebook`} className={btn("secondary", "sm")}>
              ไปหน้า ปพ.5
            </Link>
            <Link href={`${base}/academic`} className={btn("secondary", "sm")}>
              <AppIcon name="back" className="h-4 w-4" /> กลับฝ่ายวิชาการ
            </Link>
          </div>
        }
      />

      <MeasurementDashboard
        schoolCode={seg}
        basePath={base}
        years={years}
        selectedYearId={selectedYear.id}
        selectedTerm={selectedTerm}
        globalWindow={{
          collectOpen: win?.collectOpen ?? DEFAULT_GRADING_WINDOW.collectOpen,
          midtermOpen: win?.midtermOpen ?? DEFAULT_GRADING_WINDOW.midtermOpen,
          finalOpen: win?.finalOpen ?? DEFAULT_GRADING_WINDOW.finalOpen,
          remedialOpen: win?.remedialOpen ?? DEFAULT_GRADING_WINDOW.remedialOpen,
        }}
        resultsPublished={win?.resultsPublished ?? false}
        docConfig={normalizeAcademicDocConfig(settingsRow?.academicDocConfig)}
        overrides={overridesView}
        teacherProgress={teacherProgress}
        allTeachers={allTeachers}
      />
      <AssessmentAssistForm
        schoolCode={seg}
        config={normalizeAssistConfig((settingsRow?.academicDocConfig as { assist?: unknown } | null)?.assist)}
      />
      <ActivityTemplatesForm
        schoolCode={seg}
        templates={normalizeActivityTemplates((settingsRow?.academicDocConfig as { activityTemplates?: unknown } | null)?.activityTemplates)}
      />
    </div>
  );
}

function emptyGroupStats(): TeacherGroupStats {
  return { offeringCount: 0, studentSlots: 0, collectFilled: 0, midtermFilled: 0, finalFilled: 0, remedialPending: 0, activitySlots: 0, activityDecided: 0 };
}

