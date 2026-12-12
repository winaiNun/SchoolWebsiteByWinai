"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { submitWithoutReset } from "@/lib/form-submit";
import { ThaiIdInput } from "@/components/thai-id-input";
import {
  COMPETENCY_LEVELS_2568,
  OBEC_QUALITY_LEVELS,
  type CompetencyLevel,
  type CourseAssessmentData,
  type ObecQualityLevel,
} from "@/core/academic/assessments";
import type { AcademicDocConfig } from "@/core/academic/doc-config";
import { submitStudentProfileRequest, type StudentPortalState } from "./actions";

export type PortalCourseRow = {
  enrollmentId: string;
  subjectCode: string;
  subjectName: string;
  subjectGroup: string;
  kind: string;
  credits: number | null;
  hoursPerYear: number | null;
  teacherName: string | null;
  scoreTotal: number | null;
  grade: string | null;
  gradePoint: number | null;
  originalGrade: string | null;
  remedialGrade: string | null;
  assessments: CourseAssessmentData;
  att: { total: number; present: number; late: number; activity: number; sick: number; leave: number; absent: number };
};

export type PortalTimetableSlot = {
  dayOfWeek: number;
  periodNo: number;
  subjectCode: string;
  subjectName: string;
  teacherName: string | null;
  roomName: string | null;
};

export type PortalBellPeriod = {
  periodNo: number;
  startTime: string;
  endTime: string;
  isBreak: boolean;
};

const DAYS_TH: Record<number, string> = { 1: "จันทร์", 2: "อังคาร", 3: "พุธ", 4: "พฤหัสฯ", 5: "ศุกร์" };
const inp =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 dark:border-zinc-700 dark:bg-zinc-900";

export function StudentPortal({
  schoolCode,
  schoolName,
  logoUrl,
  primaryColor,
  student,
  years,
  selectedYearId,
  selectedYearNum,
  selectedTerm,
  resultsPublished,
  courses,
  termGpa,
  cumulativeGpax,
  totalCreditsEarned,
  transcriptHref,
  rtwSummary,
  traitsSummary,
  competencySummary,
  timetablePeriods,
  timetableSlots,
  docConfig,
  pendingRequestCount,
}: {
  schoolCode: string;
  schoolName: string;
  logoUrl: string | null;
  primaryColor: string;
  student: {
    id: string;
    studentCode: string;
    fullName: string;
    classroomLabel: string;
    photoUrl: string | null;
    firstNameEn: string | null;
    lastNameEn: string | null;
    phone: string | null;
    email: string | null;
    nationalIdLast4: string | null;
    fatherName: string | null;
    fatherIdLast4: string | null;
    motherName: string | null;
    motherIdLast4: string | null;
  };
  years: { id: string; year: number; isCurrent: boolean }[];
  selectedYearId: string;
  selectedYearNum: number;
  selectedTerm: number;
  resultsPublished: boolean;
  courses: PortalCourseRow[];
  termGpa: number | null;
  cumulativeGpax: number | null;
  totalCreditsEarned: number;
  transcriptHref: string;
  rtwSummary: ObecQualityLevel | null;
  traitsSummary: ObecQualityLevel | null;
  competencySummary: CompetencyLevel | null;
  timetablePeriods: PortalBellPeriod[];
  timetableSlots: PortalTimetableSlot[];
  docConfig: AcademicDocConfig;
  pendingRequestCount: number;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"results" | "pp6" | "timetable" | "attendance" | "profile">("results");
  const [reqState, reqAction, sendingReq] = useActionState<StudentPortalState, FormData>(
    submitStudentProfileRequest.bind(null, schoolCode),
    {},
  );

  const navigate = (next: { year?: string; term?: number }) => {
    const p = new URLSearchParams();
    p.set("year", next.year ?? selectedYearId);
    p.set("term", String(next.term ?? selectedTerm));
    router.push(`/${schoolCode}/student?${p.toString()}`);
  };

  const signOut = async () => {
    await authClient.signOut();
    router.replace(`/${schoolCode}/login`);
    router.refresh();
  };

  const riskAttendance = courses.filter((c) => {
    const counted = c.att.present + c.att.late + c.att.activity;
    return c.att.total > 0 && Math.round((counted / c.att.total) * 100) < 80;
  });
  const remedialCount = resultsPublished
    ? courses.filter((c) => c.grade && ["0", "ร", "มส", "มผ"].includes(c.grade) && !c.remedialGrade).length
    : 0;
  const termLabel = selectedTerm === 0 ? "ตลอดปีการศึกษา" : `ภาคเรียนที่ ${selectedTerm}`;
  const teachingPeriods = timetablePeriods.filter((p) => !p.isBreak);

  return (
    <div className="min-h-dvh bg-zinc-50 pb-12 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Header (hidden on A4 print) */}
      <header
        className="border-b border-black/10 text-white print:hidden"
        style={{ background: primaryColor }}
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- school logo
              <img src={logoUrl} alt="" className="h-11 w-11 rounded-xl bg-white/95 object-contain p-1 shadow-sm" />
            )}
            <div>
              <p className="text-xs opacity-85">ระบบผู้เรียน (Student Portal)</p>
              <h1 className="text-base font-bold leading-tight sm:text-lg">{schoolName}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Link href={`/${schoolCode}`} className="rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25">
              หน้าเว็บโรงเรียน
            </Link>
            <Link href={transcriptHref} className="rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25">
              ผลการเรียนสะสม
            </Link>
            <Link href={`/${schoolCode}/student/change-password`} className="rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25">
              เปลี่ยนรหัสผ่าน
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="rounded-lg bg-black/20 px-3 py-1.5 font-semibold hover:bg-black/30"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 pt-5 print:max-w-none print:p-0">
        {/* Student Digital Card + Year/Term Selector (hidden on print) */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs print:hidden dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-4">
          <StudentPhoto url={student.photoUrl} name={student.fullName} className="w-16 rounded-xl" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold">{student.fullName}</h2>
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                {student.classroomLabel}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-xs text-zinc-500">เลขประจำตัวนักเรียน: {student.studentCode}</p>
          </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedYearId}
              onChange={(e) => navigate({ year: e.target.value })}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  ปีการศึกษา {y.year}
                </option>
              ))}
            </select>
            <select
              value={selectedTerm}
              onChange={(e) => navigate({ term: Number(e.target.value) })}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value={1}>ภาคเรียนที่ 1</option>
              <option value={2}>ภาคเรียนที่ 2</option>
              <option value={0}>ตลอดปีการศึกษา</option>
            </select>
          </div>
        </section>

        {/* KPI Summary Cards (hidden on print) */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 print:hidden">
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-zinc-500">เกรดเฉลี่ยภาคนี้ (GPA)</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
              {resultsPublished ? (termGpa !== null ? termGpa.toFixed(2) : "—") : "รอประกาศ"}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-zinc-500">เกรดเฉลี่ยสะสม (GPAX)</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {cumulativeGpax !== null ? cumulativeGpax.toFixed(2) : "—"}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-zinc-500">หน่วยกิตสะสม</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{totalCreditsEarned.toFixed(1)}</div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-zinc-500">แจ้งเตือน (0/ร/มส · เวลาเรียน)</div>
            <div className="mt-1 text-sm font-bold">
              {remedialCount > 0 || riskAttendance.length > 0 ? (
                <span className="text-red-600 dark:text-red-400">
                  {remedialCount > 0 ? `ติด 0/ร/มส ${remedialCount} วิชา` : ""}
                  {remedialCount > 0 && riskAttendance.length > 0 ? " · " : ""}
                  {riskAttendance.length > 0 ? `เสี่ยง มส. ${riskAttendance.length} วิชา` : ""}
                </span>
              ) : (
                <span className="text-emerald-700 dark:text-emerald-400">✓ ปกติทุกวิชา</span>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Tabs (hidden on print) */}
        <nav className="flex flex-wrap gap-1.5 rounded-xl bg-zinc-200/70 p-1 text-xs font-semibold print:hidden dark:bg-zinc-900">
          {(
            [
              ["results", "📊 ผลการเรียน"],
              ["pp6", "🖨 สมุดพก ปพ.6 (A4)"],
              ["timetable", "📅 ตารางเรียนของฉัน"],
              ["attendance", "✓ เวลาเรียน (มส.)"],
              ["profile", `👤 ประวัติส่วนตัว / GPAX${pendingRequestCount > 0 ? ` (${pendingRequestCount})` : ""}`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 transition ${
                tab === k ? "bg-white text-blue-700 shadow-xs dark:bg-zinc-800 dark:text-blue-300" : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Tab 1: Grades & Assessments */}
        {tab === "results" && (
          <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 print:hidden dark:border-zinc-800 dark:bg-zinc-900">
            {!resultsPublished && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                ⏳ <b>ยังไม่ประกาศผลการเรียนอย่างเป็นทางการ</b> สำหรับปีการศึกษา {selectedYearNum} ({termLabel}) — แสดงเฉพาะรายวิชาที่ลงทะเบียนเรียนและเวลาเรียน
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
                  <tr>
                    <th className="px-3 py-2">รหัสวิชา</th>
                    <th className="px-3 py-2">ชื่อรายวิชา</th>
                    <th className="px-2 py-2 text-center">นก.</th>
                    <th className="px-2 py-2 text-center">คะแนนรวม</th>
                    <th className="px-2 py-2 text-center">ผลการเรียน</th>
                    <th className="px-2 py-2 text-center">อ่าน·คิดฯ</th>
                    <th className="px-2 py-2 text-center">คุณลักษณะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {courses.map((c) => (
                    <tr key={c.enrollmentId} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                      <td className="px-3 py-2 font-mono text-xs">{c.subjectCode}</td>
                      <td className="px-3 py-2">
                        <div className="font-medium">{c.subjectName}</div>
                        {c.teacherName && <div className="text-[11px] text-zinc-500">{c.teacherName}</div>}
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">{c.credits ?? "—"}</td>
                      <td className="px-2 py-2 text-center tabular-nums">
                        {resultsPublished ? (c.scoreTotal !== null ? c.scoreTotal : "—") : "—"}
                      </td>
                      <td className="px-2 py-2 text-center">
                        {resultsPublished ? (
                          <span
                            className={`inline-block min-w-[2.25rem] rounded-full px-2 py-0.5 text-xs font-bold ${
                              c.grade && ["0", "ร", "มส", "มผ"].includes(c.grade)
                                ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                                : c.grade
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                  : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"
                            }`}
                          >
                            {c.originalGrade && c.remedialGrade ? `${c.originalGrade}→${c.remedialGrade}` : c.grade ?? "—"}
                          </span>
                        ) : (
                          <span className="text-xs text-zinc-400">รอประกาศ</span>
                        )}
                      </td>
                      <td className="px-2 py-2 text-center text-xs">
                        {resultsPublished && c.assessments.rtw !== null && c.assessments.rtw !== undefined
                          ? OBEC_QUALITY_LEVELS[c.assessments.rtw].label
                          : "—"}
                      </td>
                      <td className="px-2 py-2 text-center text-xs">
                        {resultsPublished && c.assessments.traitsSummary !== null && c.assessments.traitsSummary !== undefined
                          ? OBEC_QUALITY_LEVELS[c.assessments.traitsSummary].label
                          : resultsPublished && c.assessments.competencySummary
                            ? COMPETENCY_LEVELS_2568[c.assessments.competencySummary].label
                            : "—"}
                      </td>
                    </tr>
                  ))}
                  {courses.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-sm text-zinc-500">
                        ยังไม่มีรายวิชาที่ลงทะเบียนในภาคเรียนนี้
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 2: Official ปพ.6 A4 Print Sheet */}
        {tab === "pp6" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white p-3 print:hidden dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                แบบรายงานผลการพัฒนาคุณภาพผู้เรียนรายบุคคล (**ปพ.6**) — พร้อมโลโก้และผู้ลงนามจากตั้งค่างานวัดผล
              </p>
              <button
                type="button"
                disabled={!resultsPublished}
                onClick={() => window.print()}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                🖨 พิมพ์สมุดพก ปพ.6 (A4)
              </button>
            </div>

            {!resultsPublished ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                งานวัดผลยังไม่ได้ประกาศผลการเรียนภาคเรียนนี้ จึงยังไม่สามารถพิมพ์ ปพ.6 ได้
              </div>
            ) : (
              <article className="mx-auto rounded-2xl border border-zinc-300 bg-white p-6 text-zinc-900 shadow-sm print:rounded-none print:border-0 print:p-4 print:shadow-none">
                {/* Centered School Header */}
                <div className="flex flex-col items-center text-center">
                  {logoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- official report logo
                    <img src={logoUrl} alt="" className="mb-1.5 h-14 w-14 object-contain" />
                  )}
                  <h2 className="text-lg font-bold">{schoolName}</h2>
                  {docConfig.schoolNameEn && <p className="text-xs text-zinc-600">{docConfig.schoolNameEn}</p>}
                  <p className="text-xs text-zinc-600">
                    {docConfig.affiliationLabel}
                    {docConfig.obecSchoolCode ? ` · รหัสสถานศึกษา ${docConfig.obecSchoolCode}` : ""}
                  </p>
                  <p className="mt-1.5 text-sm font-bold">
                    แบบรายงานผลการพัฒนาคุณภาพผู้เรียนรายบุคคล (ปพ.6) — ปีการศึกษา {selectedYearNum} ({termLabel})
                  </p>
                </div>

                {/* Student Meta + photo */}
                <div className="mt-4 flex items-stretch gap-3">
                <div className="grid flex-1 grid-cols-2 content-center gap-2 rounded-lg border border-zinc-300 p-3 text-xs">
                  <div>
                    <span className="text-zinc-500">ชื่อ–สกุล:</span> <b>{student.fullName}</b>
                  </div>
                  <div>
                    <span className="text-zinc-500">รหัสนักเรียน:</span> <b className="font-mono">{student.studentCode}</b>
                  </div>
                  <div>
                    <span className="text-zinc-500">ระดับชั้น/ห้อง:</span> <b>{student.classroomLabel}</b>
                  </div>
                  <div>
                    <span className="text-zinc-500">GPA / GPAX:</span>{" "}
                    <b>
                      {termGpa !== null ? termGpa.toFixed(2) : "—"} / {cumulativeGpax !== null ? cumulativeGpax.toFixed(2) : "—"}
                    </b>
                  </div>
                </div>
                {student.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- private, own-photo route
                  <img src={student.photoUrl} alt="" className="aspect-[3/4] w-[2.6cm] shrink-0 border border-zinc-400 object-cover" />
                ) : (
                  <div className="flex aspect-[3/4] w-[2.6cm] shrink-0 items-center justify-center border border-dashed border-zinc-400 text-center text-[10px] leading-tight text-zinc-500">
                    ติดรูปถ่าย
                    <br />
                    ขนาด 1 นิ้ว
                  </div>
                )}
                </div>

                {/* Subject Table */}
                <table className="mt-4 w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-zinc-100">
                      <th className="border border-zinc-400 px-2 py-1.5 text-center">รหัสวิชา</th>
                      <th className="border border-zinc-400 px-2 py-1.5 text-left">รายวิชา</th>
                      <th className="border border-zinc-400 px-2 py-1.5 text-center">หน่วยกิต/ชม.</th>
                      <th className="border border-zinc-400 px-2 py-1.5 text-center">คะแนน</th>
                      <th className="border border-zinc-400 px-2 py-1.5 text-center">ผลการเรียน</th>
                    </tr>
                  </thead>
                  <tbody>
                    {courses.map((c) => (
                      <tr key={c.enrollmentId}>
                        <td className="border border-zinc-400 px-2 py-1 text-center font-mono">{c.subjectCode}</td>
                        <td className="border border-zinc-400 px-2 py-1">{c.subjectName}</td>
                        <td className="border border-zinc-400 px-2 py-1 text-center tabular-nums">
                          {c.credits !== null ? c.credits.toFixed(1) : c.hoursPerYear ? `${c.hoursPerYear} ชม.` : "—"}
                        </td>
                        <td className="border border-zinc-400 px-2 py-1 text-center tabular-nums">{c.scoreTotal ?? "—"}</td>
                        <td className="border border-zinc-400 px-2 py-1 text-center font-bold">
                          {c.originalGrade && c.remedialGrade ? `${c.originalGrade}→${c.remedialGrade}` : c.grade ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Assessments Summary */}
                <div className="mt-4 grid gap-2 sm:grid-cols-3 text-xs">
                  <div className="rounded border border-zinc-300 p-2.5">
                    <span className="block text-zinc-500">การอ่าน คิดวิเคราะห์ และเขียน</span>
                    <b className="text-sm">{rtwSummary !== null ? `${rtwSummary} (${OBEC_QUALITY_LEVELS[rtwSummary].label})` : "รอประเมิน"}</b>
                  </div>
                  <div className="rounded border border-zinc-300 p-2.5">
                    <span className="block text-zinc-500">คุณลักษณะอันพึงประสงค์ 8 ประการ</span>
                    <b className="text-sm">
                      {traitsSummary !== null ? `${traitsSummary} (${OBEC_QUALITY_LEVELS[traitsSummary].label})` : "รอประเมิน"}
                    </b>
                  </div>
                  <div className="rounded border border-zinc-300 p-2.5">
                    <span className="block text-zinc-500">สมรรถนะหลัก (หลักสูตร 2568)</span>
                    <b className="text-sm">
                      {competencySummary ? `${competencySummary} (${COMPETENCY_LEVELS_2568[competencySummary].label})` : "—"}
                    </b>
                  </div>
                </div>

                {/* Official Signatures from AcademicDocConfig */}
                <div className="mt-8 grid grid-cols-2 gap-6 text-center text-xs sm:grid-cols-3">
                  <div>
                    <p>ลงชื่อ ............................................</p>
                    <p className="mt-1 font-semibold">({docConfig.measurementHeadName || "............................................"})</p>
                    <p>{docConfig.measurementHeadTitle}</p>
                  </div>
                  <div>
                    <p>ลงชื่อ ............................................</p>
                    <p className="mt-1 font-semibold">({docConfig.academicHeadName || "............................................"})</p>
                    <p>{docConfig.academicHeadTitle}</p>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <p>ลงชื่อ ............................................</p>
                    <p className="mt-1 font-semibold">({docConfig.directorName || "............................................"})</p>
                    <p>{docConfig.directorTitle}</p>
                  </div>
                </div>

                {docConfig.pp6FooterNote && (
                  <p className="mt-6 border-t border-zinc-200 pt-2 text-center text-[11px] text-zinc-600">{docConfig.pp6FooterNote}</p>
                )}
              </article>
            )}
          </section>
        )}

        {/* Tab 3: Student Timetable */}
        {tab === "timetable" && (
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 print:hidden dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="mb-3 text-sm font-bold">
              ตารางเรียนห้อง {student.classroomLabel} · ปีการศึกษา {selectedYearNum} ({termLabel})
            </h3>
            {timetableSlots.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500">ยังไม่มีตารางเรียนในภาคเรียนนี้</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-xs">
                  <thead>
                    <tr className="bg-zinc-50 dark:bg-zinc-800">
                      <th className="w-16 border border-zinc-200 px-2 py-2 text-center dark:border-zinc-700">วัน / คาบ</th>
                      {teachingPeriods.map((p) => (
                        <th key={p.periodNo} className="border border-zinc-200 px-1.5 py-2 text-center dark:border-zinc-700">
                          <div>คาบ {p.periodNo}</div>
                          <div className="text-[10px] font-normal text-zinc-500">
                            {p.startTime}–{p.endTime}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[1, 2, 3, 4, 5].map((day) => (
                      <tr key={day}>
                        <td className="border border-zinc-200 bg-zinc-50/70 px-2 py-2 text-center font-semibold dark:border-zinc-700 dark:bg-zinc-800/50">
                          {DAYS_TH[day]}
                        </td>
                        {teachingPeriods.map((p) => {
                          const sl = timetableSlots.find((x) => x.dayOfWeek === day && x.periodNo === p.periodNo);
                          return (
                            <td key={p.periodNo} className="border border-zinc-200 p-1.5 text-center align-top dark:border-zinc-700">
                              {sl ? (
                                <div className="space-y-0.5">
                                  <div className="font-bold text-blue-700 dark:text-blue-300">{sl.subjectCode}</div>
                                  <div className="line-clamp-2 text-[10px] leading-tight">{sl.subjectName}</div>
                                  {sl.roomName && <div className="text-[9px] text-zinc-500">{sl.roomName}</div>}
                                </div>
                              ) : (
                                <span className="text-zinc-300 dark:text-zinc-700">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 4: Attendance & มส. Monitor */}
        {tab === "attendance" && (
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 print:hidden dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="mb-3 text-sm font-bold">สรุปเวลาเรียนแยกรายวิชา (เกณฑ์ขั้นต่ำ 80% เพื่อไม่ติด มส.)</h3>
            <div className="space-y-2">
              {courses.map((c) => {
                const counted = c.att.present + c.att.late + c.att.activity;
                const pct = c.att.total > 0 ? Math.round((counted / c.att.total) * 100) : null;
                return (
                  <div key={c.enrollmentId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-800">
                    <div>
                      <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">{c.subjectCode}</span>{" "}
                      <span className="font-semibold">{c.subjectName}</span>
                      <div className="mt-0.5 text-[11px] text-zinc-500">
                        มา {c.att.present} · สาย {c.att.late} · กิจกรรม {c.att.activity} · ป่วย {c.att.sick} · ลา {c.att.leave} · ขาด {c.att.absent}
                      </div>
                    </div>
                    <div className="text-right">
                      {pct !== null ? (
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                            pct < 80
                              ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          }`}
                        >
                          เข้าเรียน {pct}% {pct < 80 ? "(เสี่ยง มส.)" : ""}
                        </span>
                      ) : (
                        <span className="text-zinc-400">ยังไม่มีการเช็คชื่อ</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Tab 5: Student Profile & Self-Edit Request (GPAX) */}
        {tab === "profile" && (
          <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 print:hidden dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <h3 className="text-base font-bold">ประวัติส่วนตัว & ส่งคำขอแก้ไขข้อมูล (สำหรับ ปพ.1 / GPAX)</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                ข้อมูลที่ขอแก้ไขจะส่งเข้าคิวให้ครูที่ปรึกษา/งานทะเบียนตรวจสอบอนุมัติก่อนบันทึกจริง · เลขบัตรประชาชนตรวจสอบสูตร Mod 11 และเข้ารหัส AES-256 อัตโนมัติ
              </p>
            </div>

            {pendingRequestCount > 0 && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                ⏳ คุณมีคำขอแก้ไขประวัติที่รออนุมัติอยู่ {pendingRequestCount} รายการ
              </p>
            )}

            <form onSubmit={submitWithoutReset(reqAction)} className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-medium">
                ชื่อภาษาอังกฤษ (First Name)
                <input name="firstNameEn" defaultValue={student.firstNameEn ?? ""} placeholder="e.g. Nattawut" className={inp} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                นามสกุลภาษาอังกฤษ (Last Name)
                <input name="lastNameEn" defaultValue={student.lastNameEn ?? ""} placeholder="e.g. Munkong" className={inp} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                เบอร์โทรศัพท์นักเรียน
                <input name="phone" defaultValue={student.phone ?? ""} placeholder="08x-xxx-xxxx" className={inp} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                อีเมลนักเรียน
                <input name="email" type="email" defaultValue={student.email ?? ""} placeholder="student@example.com" className={inp} />
              </label>
              <ThaiIdInput
                name="fatherNationalId"
                label={`เลขบัตรประชาชน 13 หลักบิดา${student.fatherName ? ` (${student.fatherName})` : ""}`}
                existingLast4={student.fatherIdLast4}
              />
              <ThaiIdInput
                name="motherNationalId"
                label={`เลขบัตรประชาชน 13 หลักมารดา${student.motherName ? ` (${student.motherName})` : ""}`}
                existingLast4={student.motherIdLast4}
              />
              <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
                หมายเหตุถึงครูทะเบียน (ไม่บังคับ)
                <input name="note" placeholder="เช่น อัปเดตชื่อภาษาอังกฤษตามหนังสือเดินทาง" className={inp} />
              </label>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <button
                  disabled={sendingReq}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {sendingReq ? "กำลังส่งคำขอ…" : "ส่งคำขอแก้ไขประวัติส่วนตัว"}
                </button>
                {reqState.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {reqState.ok}</span>}
                {reqState.error && <span className="text-xs font-semibold text-red-600 dark:text-red-400">{reqState.error}</span>}
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}

/** 3:4 student photo (private, own-photo route) or initial placeholder. */
function StudentPhoto({ url, name, className = "" }: { url: string | null; name: string; className?: string }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- private, own-photo route
    return <img src={url} alt="" className={`aspect-[3/4] shrink-0 object-cover ring-1 ring-zinc-200 dark:ring-zinc-700 ${className}`} />;
  }
  const initial = name.replace(/^(เด็กชาย|เด็กหญิง|นางสาว|นาย|นาง|ด\.ช\.|ด\.ญ\.)/, "").trim().slice(0, 1);
  return (
    <span
      aria-hidden
      className={`flex aspect-[3/4] shrink-0 items-center justify-center bg-gradient-to-br from-sky-100 to-indigo-100 text-2xl font-bold text-indigo-700/70 ring-1 ring-zinc-200 dark:from-sky-950 dark:to-indigo-950 dark:text-indigo-300/70 dark:ring-zinc-700 ${className}`}
    >
      {initial}
    </span>
  );
}
