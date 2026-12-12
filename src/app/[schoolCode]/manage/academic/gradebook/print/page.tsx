import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { tenantPathSegment } from "@/core/district";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { ATTENDANCE_STATUS_META, type AttendanceStatus } from "@/core/academic/grading";
import { normalizeAcademicDocConfig, type AcademicDocConfig } from "@/core/academic/doc-config";
import { normalizeScoringConfig, normalizeUnitScores, type ScoringConfig } from "@/core/academic/scoring";
import {
  COMPETENCIES_2568,
  COMPETENCY_LEVELS_2568,
  DESIRABLE_TRAITS_8,
  normalizeCourseAssessment,
  OBEC_QUALITY_LEVELS,
  type CourseAssessmentData,
} from "@/core/academic/assessments";
import {
  evaluateActivity,
  guessActivityTemplate,
  normalizeActivityChecks,
  normalizeActivityConfig,
  normalizeActivityTemplates,
  type ActivityChecks,
  type ActivityConfig,
} from "@/core/academic/activity";
import { SUBJECT_GROUPS, SUBJECT_KINDS, type SubjectGroupKey, type SubjectKindKey } from "@/core/academic/meta";
import { classLabel } from "@/core/students/grades";
import { PageHeader } from "@/components/backoffice/page-header";
import { PrintButton } from "@/app/[schoolCode]/manage/students/accounts/print/print-button";

// ปพ.5 แบบบันทึกผลการพัฒนาคุณภาพผู้เรียน (รายวิชา) — A4 print.
// ?offering=<id> one subject · ?room=<classroomId> every subject of a room · ?teacher=<staffId> every subject of a teacher
// (room / teacher = academic admin; a teacher may print only their own subjects).

const UUID = /^[0-9a-f-]{36}$/i;
const GRADE_COLS = ["4", "3.5", "3", "2.5", "2", "1.5", "1", "0", "ร", "มส"] as const;

export default function Pp5PrintPage(props: PageProps<"/[schoolCode]/manage/academic/gradebook/print">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/academic/gradebook/print">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    return typeof s === "string" && UUID.test(s) ? s : null;
  };
  const { school, membership, session } = await requireSchoolMember(schoolCode);
  const access = await getAcademicAccess(school.id);
  if (!access.any) notFound();
  const isAdmin = canManageAcademic(membership);
  const tdb = tenantDb(school.id);
  const myStaff = isAdmin ? null : await tdb.staff.findUnique({ where: { userId: session.user.id }, select: { id: true } });
  if (!isAdmin && !myStaff) notFound();

  const offeringId = one("offering");
  const roomId = one("room");
  const teacherId = one("teacher");
  const where = offeringId ? { id: offeringId } : roomId && isAdmin ? { classroomId: roomId } : teacherId ? { teacherId } : null;
  if (!where) notFound();
  // room / teacher lists must name the year + term (links from the gradebook / measurement pages do)
  if (!offeringId && (!one("year") || termParam(sp.term) === undefined)) notFound();

  const offerings = await tdb.courseOffering.findMany({
    where: { ...where, ...(isAdmin ? {} : { teacherId: myStaff!.id }), ...(offeringId ? {} : { yearId: one("year") ?? undefined, termNumber: termParam(sp.term) }) },
    include: {
      subject: { select: { code: true, nameTh: true, kind: true, subjectGroup: true, credits: true, hoursPerYear: true, hoursPerWeek: true, program: { select: { code: true, stage: true } } } },
      classroom: { select: { grade: true, room: true } },
      year: { select: { year: true } },
      teacher: { select: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
    },
  });
  if (offerings.length === 0) notFound();
  offerings.sort(
    (a, b) =>
      a.classroom.grade.localeCompare(b.classroom.grade) || a.classroom.room - b.classroom.room || a.subject.code.localeCompare(b.subject.code, "th"),
  );

  const ids = offerings.map((o) => o.id);
  const [enrollments, attendance, settingsRow, site] = await Promise.all([
    tdb.courseEnrollment.findMany({
      where: { offeringId: { in: ids }, status: "ENROLLED" },
      include: { student: { select: { id: true, studentCode: true, person: { select: { prefix: true, firstName: true, lastName: true } } } } },
    }),
    tdb.attendanceRecord.findMany({ where: { offeringId: { in: ids } }, select: { offeringId: true, studentId: true, status: true } }),
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { academicDocConfig: true } }),
    getSite(schoolCode),
  ]);
  const roomNumbers = await tdb.studentEnrollment.findMany({
    where: { OR: offerings.map((o) => ({ classroomId: o.classroomId, yearId: o.yearId })) },
    select: { studentId: true, classroomId: true, number: true },
  });
  const numberOf = new Map(roomNumbers.map((r) => [`${r.classroomId}:${r.studentId}`, r.number]));
  const att = new Map<string, { total: number; present: number }>();
  for (const a of attendance) {
    const k = `${a.offeringId}:${a.studentId}`;
    const cur = att.get(k) ?? { total: 0, present: 0 };
    cur.total++;
    if (ATTENDANCE_STATUS_META[a.status as AttendanceStatus]?.countsAsPresent) cur.present++;
    att.set(k, cur);
  }

  const docCfg = normalizeAcademicDocConfig(settingsRow?.academicDocConfig);
  const templates = normalizeActivityTemplates((settingsRow?.academicDocConfig as { activityTemplates?: unknown } | null)?.activityTemplates);
  const logo = site?.settings.logoKey ? mediaUrl(school.code, site.settings.logoKey) : null;

  const docs: DocData[] = offerings.map((o) => {
    const isActivity = o.subject.kind === "ACTIVITY";
    const rows: StudentRow[] = enrollments
      .filter((e) => e.offeringId === o.id)
      .map((e) => {
        const p = e.student.person;
        const a = att.get(`${o.id}:${e.studentId}`) ?? { total: 0, present: 0 };
        return {
          number: numberOf.get(`${o.classroomId}:${e.studentId}`) ?? null,
          code: e.student.studentCode,
          name: `${p.prefix ?? ""}${p.firstName} ${p.lastName}`,
          unitScores: normalizeUnitScores(e.unitScores),
          collect: num(e.scoreCollect),
          midterm: num(e.scoreMidterm),
          final: num(e.scoreFinal),
          total: num(e.scoreTotal),
          grade: e.grade ?? "",
          originalGrade: e.originalGrade ?? "",
          remedialGrade: e.remedialGrade ?? "",
          attTotal: a.total,
          attPresent: a.present,
          assessments: normalizeCourseAssessment(e.assessments),
          checks: normalizeActivityChecks(e.activityChecks),
        };
      })
      .sort((a, b) => (a.number ?? 9999) - (b.number ?? 9999) || a.code.localeCompare(b.code, "th", { numeric: true }));
    const t = o.teacher?.person;
    return {
      id: o.id,
      yearNum: o.year.year,
      termNumber: o.termNumber,
      classLabel: classLabel(o.classroom.grade, o.classroom.room),
      subjectCode: o.subject.code,
      subjectName: o.subject.nameTh,
      kindLabel: SUBJECT_KINDS[o.subject.kind as SubjectKindKey] ?? o.subject.kind,
      groupLabel: SUBJECT_GROUPS[o.subject.subjectGroup as SubjectGroupKey]?.label ?? "",
      creditsLabel:
        o.subject.credits !== null && Number(o.subject.credits) > 0
          ? `${Number(o.subject.credits)} หน่วยกิต`
          : o.subject.hoursPerYear
            ? `${o.subject.hoursPerYear} ชั่วโมง/ปี`
            : `${o.subject.hoursPerWeek} ชั่วโมง/สัปดาห์`,
      teacherName: t ? `${t.prefix ?? ""}${t.firstName} ${t.lastName}` : "",
      isActivity,
      mode2568: Boolean(o.subject.program?.code?.includes("2568") || o.subject.program?.stage === "PRIMARY"),
      scoring: normalizeScoringConfig(o.scoringConfig),
      activity: isActivity ? normalizeActivityConfig(o.activityConfig, guessActivityTemplate(o.subject.nameTh, templates)) : null,
      rows,
    };
  });

  const back = `/${tenantPathSegment(school)}/manage/academic/gradebook${offeringId ? `?offering=${offeringId}` : ""}`;
  return (
    <div className="flex flex-col gap-4">
      <div className="print:hidden">
        <PageHeader
          title={docs.length === 1 ? `พิมพ์ ปพ.5 · ${docs[0].subjectCode} ${docs[0].subjectName} (${docs[0].classLabel})` : `พิมพ์ ปพ.5 · ${docs.length} รายวิชา`}
          description="กระดาษ A4 · ปก (สรุปผล + ผู้ลงนาม) · ผลการเรียนและเวลาเรียน (แนวนอน) · คุณลักษณะ/อ่าน คิด เขียน — ตั้งชื่อผู้ลงนามได้ที่หน้างานวัดผล"
          back={{ href: back, label: "บันทึกคะแนน" }}
          actions={<PrintButton />}
        />
      </div>
      <style>{`
        @page { size: A4 portrait; margin: 12mm 12mm 10mm; }
        @page wide { size: A4 landscape; margin: 10mm; }
        .pp5-wide { page: wide; }
        .pp5-sheet { break-after: page; }
        .pp5-sheet:last-child { break-after: auto; }
        .pp5 table { border-collapse: collapse; width: 100%; }
        .pp5 th, .pp5 td { border: 1px solid #555; padding: 2px 4px; }
        @media print {
          body { background: white !important; color: black !important; }
          .pp5-sheet { box-shadow: none !important; margin: 0 !important; border: 0 !important; }
        }
      `}</style>
      <div className="pp5 flex flex-col gap-6 text-black">
        {docs.map((d) => (
          <Pp5Document key={d.id} d={d} cfg={docCfg} schoolName={school.name} logo={logo} />
        ))}
      </div>
    </div>
  );
}

function termParam(v: string | string[] | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  const n = Number(s);
  return s !== undefined && [0, 1, 2].includes(n) ? n : undefined;
}
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const fmt = (n: number | null) => (n === null ? "" : Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ""));

type StudentRow = {
  number: number | null;
  code: string;
  name: string;
  unitScores: Record<string, number | null>;
  collect: number | null;
  midterm: number | null;
  final: number | null;
  total: number | null;
  grade: string;
  originalGrade: string;
  remedialGrade: string;
  attTotal: number;
  attPresent: number;
  assessments: CourseAssessmentData;
  checks: ActivityChecks;
};

type DocData = {
  id: string;
  yearNum: number;
  termNumber: number;
  classLabel: string;
  subjectCode: string;
  subjectName: string;
  kindLabel: string;
  groupLabel: string;
  creditsLabel: string;
  teacherName: string;
  isActivity: boolean;
  mode2568: boolean;
  scoring: ScoringConfig;
  activity: ActivityConfig | null;
  rows: StudentRow[];
};

const sheetBase = "pp5-sheet mx-auto w-full bg-white p-6 text-[12px] leading-snug shadow-sm ring-1 ring-zinc-200 print:max-w-none print:p-0 print:ring-0";
const sheet = `${sheetBase} max-w-[210mm]`;
const sheetWide = `${sheetBase} pp5-wide max-w-[297mm]`;

function Pp5Document({ d, cfg, schoolName, logo }: { d: DocData; cfg: AcademicDocConfig; schoolName: string; logo: string | null }) {
  const term = d.termNumber === 0 ? "ตลอดปีการศึกษา" : `ภาคเรียนที่ ${d.termNumber}`;
  const head = `${d.subjectCode} ${d.subjectName} · ${d.classLabel} · ${term} ปีการศึกษา ${d.yearNum}`;
  const has2551 = !d.mode2568 || d.rows.some((r) => r.assessments.traits && Object.keys(r.assessments.traits).length > 0);
  const has2568 = d.mode2568 || d.rows.some((r) => r.assessments.competencies && Object.keys(r.assessments.competencies).length > 0);
  return (
    <>
      <Cover d={d} cfg={cfg} schoolName={schoolName} logo={logo} term={term} />
      {d.isActivity && d.activity ? <ActivitySheet d={d} cfg={d.activity} head={head} /> : <ScoresSheet d={d} head={head} />}
      {has2551 && <TraitsSheet d={d} head={head} />}
      {has2568 && <CompetencySheet d={d} head={head} />}
    </>
  );
}

function SheetHead({ title, head }: { title: string; head: string }) {
  return (
    <div className="mb-2 flex items-end justify-between border-b border-black pb-1">
      <b className="text-[13px]">{title}</b>
      <span className="text-[11px]">ปพ.5 · {head}</span>
    </div>
  );
}

function Sign({ name, title }: { name: string; title: string }) {
  return (
    <div className="text-center">
      <p className="pt-6">ลงชื่อ ...........................................................</p>
      <p>( {name || "..........................................................."} )</p>
      <p>{title}</p>
    </div>
  );
}

function Cover({ d, cfg, schoolName, logo, term }: { d: DocData; cfg: AcademicDocConfig; schoolName: string; logo: string | null; term: string }) {
  const count = (pred: (r: StudentRow) => boolean) => d.rows.filter(pred).length;
  const gradeCols = d.isActivity ? (["ผ", "มผ"] as const) : GRADE_COLS;
  const ungraded = count((r) => !r.grade);
  const levelCount = (get: (a: CourseAssessmentData) => number | null | undefined, lvl: number) => count((r) => get(r.assessments) === lvl);
  return (
    <section className={sheet}>
      <div className="text-center">
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element -- school emblem on official form
          <img src={logo} alt="" className="mx-auto h-20 w-20 object-contain" />
        )}
        <p className="mt-2 text-[16px] font-bold">แบบบันทึกผลการพัฒนาคุณภาพผู้เรียน (ปพ.5)</p>
        <p className="text-[14px] font-bold">{schoolName}</p>
        <p>{cfg.affiliationLabel}</p>
      </div>

      <table className="mt-4 text-[12px]">
        <tbody>
          <tr>
            <td className="w-1/4 bg-zinc-50">ปีการศึกษา / ภาคเรียน</td>
            <td>
              {d.yearNum} · {term}
            </td>
            <td className="w-1/5 bg-zinc-50">ชั้น / ห้อง</td>
            <td>{d.classLabel}</td>
          </tr>
          <tr>
            <td className="bg-zinc-50">รหัสวิชา / ชื่อวิชา</td>
            <td colSpan={3}>
              <b>
                {d.subjectCode} {d.subjectName}
              </b>
            </td>
          </tr>
          <tr>
            <td className="bg-zinc-50">ประเภท / กลุ่มสาระ</td>
            <td>
              {d.kindLabel}
              {d.groupLabel && !d.isActivity ? ` · ${d.groupLabel}` : ""}
            </td>
            <td className="bg-zinc-50">หน่วยกิต / เวลาเรียน</td>
            <td>{d.creditsLabel}</td>
          </tr>
          <tr>
            <td className="bg-zinc-50">ครูผู้สอน</td>
            <td colSpan={3}>{d.teacherName || "-"}</td>
          </tr>
        </tbody>
      </table>

      <p className="mt-4 font-bold">สรุปผลการเรียน (นักเรียนทั้งหมด {d.rows.length} คน)</p>
      <table className="mt-1 text-center">
        <thead>
          <tr className="bg-zinc-50">
            {gradeCols.map((g) => (
              <th key={g}>{g}</th>
            ))}
            <th>ยังไม่มีผล</th>
            <th>รวม</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            {gradeCols.map((g) => (
              <td key={g}>{count((r) => r.grade === g) || "-"}</td>
            ))}
            <td>{ungraded || "-"}</td>
            <td>{d.rows.length}</td>
          </tr>
        </tbody>
      </table>

      {!d.mode2568 ? (
        <>
          <p className="mt-4 font-bold">สรุปผลการประเมินคุณลักษณะอันพึงประสงค์ และการอ่าน คิดวิเคราะห์ และเขียน</p>
          <table className="mt-1 text-center">
            <thead>
              <tr className="bg-zinc-50">
                <th className="text-left">รายการ</th>
                {[3, 2, 1, 0].map((l) => (
                  <th key={l}>{OBEC_QUALITY_LEVELS[l as 0 | 1 | 2 | 3].label}</th>
                ))}
                <th>ยังไม่ประเมิน</th>
              </tr>
            </thead>
            <tbody>
              {[
                { label: "คุณลักษณะอันพึงประสงค์ (สรุป)", get: (a: CourseAssessmentData) => a.traitsSummary },
                { label: "การอ่าน คิดวิเคราะห์ และเขียน", get: (a: CourseAssessmentData) => a.rtw },
              ].map((x) => (
                <tr key={x.label}>
                  <td className="text-left">{x.label}</td>
                  {[3, 2, 1, 0].map((l) => (
                    <td key={l}>{levelCount(x.get, l) || "-"}</td>
                  ))}
                  <td>{count((r) => x.get(r.assessments) === null || x.get(r.assessments) === undefined) || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <>
          <p className="mt-4 font-bold">สรุประดับสมรรถนะ (หลักสูตร 2568)</p>
          <table className="mt-1 text-center">
            <thead>
              <tr className="bg-zinc-50">
                {[4, 3, 2, 1].map((l) => (
                  <th key={l}>{COMPETENCY_LEVELS_2568[l as 1 | 2 | 3 | 4].label}</th>
                ))}
                <th>ยังไม่ประเมิน</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                {[4, 3, 2, 1].map((l) => (
                  <td key={l}>{levelCount((a) => a.competencySummary, l) || "-"}</td>
                ))}
                <td>{count((r) => !r.assessments.competencySummary) || "-"}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-2 text-[12px]">
        <Sign name={d.teacherName} title="ครูผู้สอน" />
        <Sign name="" title="หัวหน้ากลุ่มสาระการเรียนรู้" />
        <Sign name={cfg.measurementHeadName} title={cfg.measurementHeadTitle} />
        <Sign name={cfg.academicHeadName} title={cfg.academicHeadTitle} />
      </div>
      <div className="mt-4 border-t border-zinc-400 pt-2 text-center text-[12px]">
        <p>
          ☐ อนุมัติ &nbsp;&nbsp;&nbsp; ☐ ไม่อนุมัติ
        </p>
        <Sign name={cfg.directorName} title={cfg.directorTitle} />
        <p className="mt-1">วันที่ ........ เดือน .................... พ.ศ. ..........</p>
      </div>
    </section>
  );
}

function ScoresSheet({ d, head }: { d: DocData; head: string }) {
  const units = d.scoring.units;
  return (
    <section className={sheetWide}>
      <SheetHead title="บันทึกผลการเรียนและเวลาเรียน" head={head} />
      <table className="text-center text-[10.5px]">
        <thead className="bg-zinc-50">
          <tr>
            <th rowSpan={2} className="w-8">
              เลขที่
            </th>
            <th rowSpan={2} className="w-14">
              เลขประจำตัว
            </th>
            <th rowSpan={2} className="min-w-[150px] text-left">
              ชื่อ – นามสกุล
            </th>
            {units.length > 0 && <th colSpan={units.length}>คะแนนระหว่างภาค</th>}
            <th rowSpan={2}>
              รวมเก็บ
              <br />({d.scoring.collectMax})
            </th>
            {d.scoring.midtermMax > 0 && (
              <th rowSpan={2}>
                กลางภาค
                <br />({d.scoring.midtermMax})
              </th>
            )}
            {d.scoring.finalMax > 0 && (
              <th rowSpan={2}>
                ปลายภาค
                <br />({d.scoring.finalMax})
              </th>
            )}
            <th rowSpan={2}>
              รวม
              <br />
              (100)
            </th>
            <th rowSpan={2}>ผลการเรียน</th>
            <th rowSpan={2}>แก้ตัว</th>
            <th colSpan={2}>เวลาเรียน</th>
          </tr>
          <tr>
            {units.map((u) => (
              <th key={u.id} className="max-w-[60px] text-[9.5px] font-normal">
                {u.name}
                <br />({u.maxScore})
              </th>
            ))}
            <th className="font-normal">มา/ทั้งหมด</th>
            <th className="font-normal">%</th>
          </tr>
        </thead>
        <tbody>
          {d.rows.map((r) => {
            const pct = r.attTotal > 0 ? Math.round((r.attPresent / r.attTotal) * 100) : null;
            return (
              <tr key={r.code}>
                <td>{r.number ?? ""}</td>
                <td>{r.code}</td>
                <td className="whitespace-nowrap text-left">{r.name}</td>
                {units.map((u) => (
                  <td key={u.id}>{fmt(r.unitScores[u.id] ?? null)}</td>
                ))}
                <td>{fmt(r.collect)}</td>
                {d.scoring.midtermMax > 0 && <td>{fmt(r.midterm)}</td>}
                {d.scoring.finalMax > 0 && <td>{fmt(r.final)}</td>}
                <td className="font-semibold">{fmt(r.total)}</td>
                <td className="font-bold">{r.originalGrade && r.remedialGrade ? r.originalGrade : r.grade}</td>
                <td>{r.remedialGrade || ""}</td>
                <td>{r.attTotal > 0 ? `${r.attPresent}/${r.attTotal}` : ""}</td>
                <td className={pct !== null && pct < 80 ? "font-bold" : ""}>{pct ?? ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-1 text-[10px]">เวลาเรียนต่ำกว่าร้อยละ 80 ไม่มีสิทธิ์สอบปลายภาค (มส) · คอลัมน์ “แก้ตัว” คือผลหลังสอบแก้ตัว · ผลการเรียนแสดงผลครั้งแรก</p>
    </section>
  );
}

function ActivitySheet({ d, cfg, head }: { d: DocData; cfg: ActivityConfig; head: string }) {
  return (
    <section className={sheet}>
      <SheetHead title="บันทึกผลการประเมินกิจกรรมพัฒนาผู้เรียน" head={head} />
      <p className="mb-1 text-[11px]">
        เกณฑ์: เวลาเข้าร่วมไม่น้อยกว่าร้อยละ {cfg.minAttendancePct} และผ่านเกณฑ์ทุกข้อ = <b>ผ</b> · ขาดข้อใดข้อหนึ่ง = <b>มผ</b>
      </p>
      <table className="text-center text-[10.5px]">
        <thead className="bg-zinc-50">
          <tr>
            <th className="w-8">เลขที่</th>
            <th className="w-14">เลขประจำตัว</th>
            <th className="min-w-[150px] text-left">ชื่อ – นามสกุล</th>
            <th>เวลาเข้าร่วม</th>
            {cfg.criteria.map((c, i) => (
              <th key={c.id} className="max-w-[90px] text-[9.5px] font-normal" title={c.name}>
                {i + 1}. {c.name}
              </th>
            ))}
            <th>ผล</th>
          </tr>
        </thead>
        <tbody>
          {d.rows.map((r) => {
            const ev = evaluateActivity(cfg, r.checks, { total: r.attTotal, present: r.attPresent });
            const tick = (v: boolean | undefined) => (v === true ? "✓" : v === false ? "✗" : "");
            return (
              <tr key={r.code}>
                <td>{r.number ?? ""}</td>
                <td>{r.code}</td>
                <td className="whitespace-nowrap text-left">{r.name}</td>
                <td>{ev.attPct !== null ? `${ev.attPct}%` : tick(r.checks.att)}</td>
                {cfg.criteria.map((c) => (
                  <td key={c.id}>{tick(r.checks.c[c.id])}</td>
                ))}
                <td className="font-bold">{r.grade}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-1 text-[10px]">✓ = ผ่าน · ✗ = ไม่ผ่าน · ช่องว่าง = ยังไม่ประเมิน</p>
    </section>
  );
}

function TraitsSheet({ d, head }: { d: DocData; head: string }) {
  const lv = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  return (
    <section className={sheet}>
      <SheetHead title="ผลการประเมินคุณลักษณะอันพึงประสงค์ และการอ่าน คิดวิเคราะห์ และเขียน" head={head} />
      <table className="text-center text-[10.5px]">
        <thead className="bg-zinc-50">
          <tr>
            <th rowSpan={2} className="w-8">
              เลขที่
            </th>
            <th rowSpan={2} className="min-w-[150px] text-left">
              ชื่อ – นามสกุล
            </th>
            <th colSpan={8}>คุณลักษณะอันพึงประสงค์</th>
            <th rowSpan={2}>สรุป</th>
            <th rowSpan={2}>
              อ่าน คิด
              <br />
              เขียน
            </th>
          </tr>
          <tr>
            {DESIRABLE_TRAITS_8.map((t) => (
              <th key={t.key} className="text-[9px] font-normal">
                {t.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {d.rows.map((r) => (
            <tr key={r.code}>
              <td>{r.number ?? ""}</td>
              <td className="whitespace-nowrap text-left">{r.name}</td>
              {DESIRABLE_TRAITS_8.map((t) => (
                <td key={t.key}>{lv(r.assessments.traits?.[t.key])}</td>
              ))}
              <td className="font-bold">{lv(r.assessments.traitsSummary)}</td>
              <td className="font-bold">{lv(r.assessments.rtw)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[10px]">ระดับ: 3 = ดีเยี่ยม · 2 = ดี · 1 = ผ่าน · 0 = ไม่ผ่าน</p>
    </section>
  );
}

function CompetencySheet({ d, head }: { d: DocData; head: string }) {
  const lv = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  return (
    <section className={sheet}>
      <SheetHead title="ผลการประเมินสมรรถนะ (หลักสูตร 2568)" head={head} />
      <table className="text-center text-[10.5px]">
        <thead className="bg-zinc-50">
          <tr>
            <th className="w-8">เลขที่</th>
            <th className="min-w-[150px] text-left">ชื่อ – นามสกุล</th>
            {COMPETENCIES_2568.map((c) => (
              <th key={c.key} className="text-[9px] font-normal">
                {c.short}
              </th>
            ))}
            <th>ระดับรวม</th>
            <th className="min-w-[160px]">คำบรรยายพัฒนาการ</th>
          </tr>
        </thead>
        <tbody>
          {d.rows.map((r) => (
            <tr key={r.code}>
              <td>{r.number ?? ""}</td>
              <td className="whitespace-nowrap text-left">{r.name}</td>
              {COMPETENCIES_2568.map((c) => (
                <td key={c.key}>{lv(r.assessments.competencies?.[c.key])}</td>
              ))}
              <td className="font-bold">{lv(r.assessments.competencySummary)}</td>
              <td className="text-left text-[9.5px]">{r.assessments.narrative ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[10px]">ระดับ: 4 = เชี่ยวชาญ · 3 = สามารถ · 2 = กำลังพัฒนา · 1 = เริ่มต้นพัฒนา</p>
    </section>
  );
}
