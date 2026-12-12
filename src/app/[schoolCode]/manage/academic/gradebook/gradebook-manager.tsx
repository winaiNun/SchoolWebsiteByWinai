"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { BulkFillPanel, type FillColumn, type FillMode } from "./bulk-fill-panel";
import { useRouter } from "next/navigation";
import { submitWithoutReset } from "@/lib/form-submit";
import { guardSave, useDraftBackup } from "@/lib/draft-backup";
import { DraftStatus, RestoreDraftBanner } from "@/components/draft-status";
import { confirmDialog } from "@/components/confirm-dialog";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import {
  ACTIVITY_QUICK_TAGS,
  ATTENDANCE_STATUS_META,
  ATTENDANCE_STATUSES,
  computeObecGrade,
  GRADE_CHOICES,
  type AttendanceStatus,
} from "@/core/academic/grading";
import { saveAttendanceBatch, saveGradesBatch, saveRemedialGrade, syncCourseEnrollments, type GradebookState } from "./actions";
import { REMEDIAL_ELIGIBLE_GRADES, type EffectiveGradingAccess } from "@/core/academic/grading-window";
import type { CourseAssessmentData } from "@/core/academic/assessments";
import { sumUnitScores, type ScoringConfig } from "@/core/academic/scoring";
import { ScoringAndExcelPanel, type PendingRatioRequest } from "./scoring-and-excel-panel";
import { AssessmentTab } from "./assessment-tab";
import type { AssessmentAssistConfig } from "@/core/academic/assessment-assist";
import type { ActivityChecks, ActivityConfig, ActivityTemplate } from "@/core/academic/activity";
import { ActivitySheet } from "./activity-sheet";

export type GradebookPeriod = {
  periodNo: number;
  label: string;
  startTime: string;
  endTime: string;
  isBreak: boolean;
};

export type GradebookTimetableSlot = {
  dayOfWeek: number;
  periodNo: number;
  offeringId: string;
  subjectCode: string;
  subjectName: string;
  classroomLabel: string;
  roomName: string | null;
};

const DAYS_TH: Record<number, string> = { 1: "จันทร์", 2: "อังคาร", 3: "พุธ", 4: "พฤหัสฯ", 5: "ศุกร์" };

function getBangkokNow(): { dayOfWeek: number; hhmm: string } {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const dayMap: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return { dayOfWeek: dayMap[parts.weekday] ?? 0, hhmm: `${parts.hour ?? "00"}:${parts.minute ?? "00"}` };
}

function isoDateWeekday(iso: string): number {
  const d = new Date(`${iso}T12:00:00Z`);
  const g = d.getUTCDay(); // 0=Sun..6=Sat
  return g === 0 ? 7 : g;
}

export type GradebookYear = { id: string; year: number; isCurrent: boolean };
export type GradebookRoom = { id: string; label: string };
export type GradebookOffering = {
  id: string;
  classroomId: string;
  classroomLabel: string;
  subjectCode: string;
  subjectName: string;
  subjectType: string;
  teacherName: string | null;
  enrolledCount: number;
};
export type GradebookStudentRow = {
  enrollmentId: string;
  studentId: string;
  number: number | null;
  studentCode: string;
  fullName: string;
  unitScores: Record<string, string>;
  scoreCollect: string;
  scoreMidterm: string;
  scoreFinal: string;
  grade: string;
  originalGrade: string;
  remedialGrade: string;
  remedialScore: string;
  remedialRound: number;
  locked: boolean;
  note: string;
  attTotal: number;
  attPresent: number;
  attLate: number;
  activityChecks: ActivityChecks;
  todayStatus: AttendanceStatus;
  todayNote: string;
  assessments: CourseAssessmentData;
};

const inp =
  "rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-blue-600 dark:border-zinc-700 dark:bg-zinc-900";

export function GradebookManager({
  schoolCode,
  basePath,
  canSyncAll,
  gradingAccess,
  years,
  selectedYearId,
  selectedTerm,
  rooms,
  selectedRoomId,
  offerings,
  selectedOfferingId,
  defaultAssessmentMode,
  selectedDate,
  selectedPeriod,
  initialTab,
  students,
  scoringConfig,
  assist,
  activityConfig,
  activityTemplates,
  pendingRatioRequests,
  totalEnrolledInTerm,
  totalOfferingsInTerm,
  timetableTitle,
  timetablePeriods,
  timetableSlots,
}: {
  schoolCode: string;
  basePath: string;
  canSyncAll: boolean;
  gradingAccess: EffectiveGradingAccess;
  years: GradebookYear[];
  selectedYearId: string;
  selectedTerm: number;
  rooms: GradebookRoom[];
  selectedRoomId: string;
  offerings: GradebookOffering[];
  selectedOfferingId: string;
  defaultAssessmentMode: "obec2551" | "cbec2568";
  selectedDate: string;
  selectedPeriod: number;
  initialTab: "grades" | "attendance" | "assessments";
  students: GradebookStudentRow[];
  scoringConfig: ScoringConfig;
  assist: AssessmentAssistConfig;
  activityConfig: (ActivityConfig & { isDefault: boolean }) | null;
  activityTemplates: ActivityTemplate[];
  pendingRatioRequests: PendingRatioRequest[];
  totalEnrolledInTerm: number;
  totalOfferingsInTerm: number;
  timetableTitle: string;
  timetablePeriods: GradebookPeriod[];
  timetableSlots: GradebookTimetableSlot[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"grades" | "attendance" | "assessments">(initialTab);
  const [showTimetable, setShowTimetable] = useState(false);
  const [entryDir, setEntryDir] = useState<"down" | "right">("down");
  // Default-locked (empty set = all columns read-only until teacher ticks which column(s) to edit!)
  const [unlockedCols, setUnlockedCols] = useState<string[]>([]);
  const [bkkNow, setBkkNow] = useState<{ dayOfWeek: number; hhmm: string } | null>(null);
  useEffect(() => {
    const tick = () => setBkkNow(getBangkokNow());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  const [syncState, syncAction, syncing] = useActionState<GradebookState, FormData>(
    syncCourseEnrollments.bind(null, schoolCode),
    {},
  );
  const [gradeState, gradeAction, savingGrades] = useActionState<GradebookState, FormData>(
    guardSave(saveGradesBatch.bind(null, schoolCode), "คะแนน"),
    {},
  );
  const [attState, attAction, savingAtt] = useActionState<GradebookState, FormData>(
    guardSave(saveAttendanceBatch.bind(null, schoolCode), "เช็คชื่อ"),
    {},
  );
  const [remedialState, remedialAction, savingRemedial] = useActionState<GradebookState, FormData>(
    saveRemedialGrade.bind(null, schoolCode),
    {},
  );
  const [remedialTarget, setRemedialTarget] = useState<GradebookStudentRow | null>(null);
  const [activityDirty, setActivityDirty] = useState(0);

  const allowCollect = canSyncAll || gradingAccess.collectOpen;
  const allowMidterm = canSyncAll || gradingAccess.midtermOpen;
  const allowFinal = canSyncAll || gradingAccess.finalOpen;
  const allowRemedial = canSyncAll || gradingAccess.remedialOpen;

  const activeOffering = offerings.find((o) => o.id === selectedOfferingId) ?? null;
  const isActivity = activeOffering?.subjectType === "ACTIVITY";

  const [gradeDrafts, setGradeDrafts] = useState<
    Record<string, { unitScores: Record<string, string>; collect: string; midterm: string; final: string; overrideGrade: string; note: string }>
  >(() =>
    Object.fromEntries(
      students.map((s) => [
        s.enrollmentId,
        {
          unitScores: { ...s.unitScores },
          collect: s.scoreCollect,
          midterm: s.scoreMidterm,
          final: s.scoreFinal,
          overrideGrade: ["ร", "มส", "ผ", "มผ"].includes(s.grade) ? s.grade : "",
          note: s.note,
        },
      ]),
    ),
  );

  const [attDrafts, setAttDrafts] = useState<Record<string, AttendanceStatus>>(() =>
    Object.fromEntries(students.map((s) => [s.studentId, s.todayStatus])),
  );
  const [attNotes, setAttNotes] = useState<Record<string, string>>(() =>
    Object.fromEntries(students.map((s) => [s.studentId, s.todayNote])),
  );

  // ── Unsaved-draft safety (backup in this browser, warn before leaving, offline-safe save) ──
  type GradeDraft = (typeof gradeDrafts)[string];
  const normScore = (v: string | undefined) => {
    const t = String(v ?? "").trim();
    return t === "" ? "" : Number.isFinite(Number(t)) ? String(Number(t)) : t;
  };
  const gradeDirtyCount = (drafts: Record<string, GradeDraft>) => {
    let n = 0;
    for (const s of students) {
      const d = drafts[s.enrollmentId];
      if (!d) continue;
      for (const u of scoringConfig.units) if (normScore(d.unitScores[u.id]) !== normScore(s.unitScores[u.id])) n++;
      if (scoringConfig.units.length === 0 && normScore(d.collect) !== normScore(s.scoreCollect)) n++;
      if (normScore(d.midterm) !== normScore(s.scoreMidterm)) n++;
      if (normScore(d.final) !== normScore(s.scoreFinal)) n++;
      if (d.overrideGrade !== (["ร", "มส", "ผ", "มผ"].includes(s.grade) ? s.grade : "")) n++;
      if ((d.note ?? "").trim() !== (s.note ?? "").trim()) n++;
    }
    return n;
  };
  const gradesDirty = gradeDirtyCount(gradeDrafts);
  const gradeBackup = useDraftBackup({
    key: `grades:${selectedOfferingId}`,
    value: gradeDrafts,
    dirtyCount: gradesDirty,
    differsFromServer: (data) => gradeDirtyCount(data) > 0,
  });

  type AttDraft = { statuses: Record<string, AttendanceStatus>; notes: Record<string, string> };
  const attDirtyCount = (data: AttDraft) =>
    students.filter((s) => (data.statuses[s.studentId] ?? s.todayStatus) !== s.todayStatus || (data.notes[s.studentId] ?? "").trim() !== (s.todayNote ?? "").trim()).length;
  const attDraftValue = useMemo<AttDraft>(() => ({ statuses: attDrafts, notes: attNotes }), [attDrafts, attNotes]);
  const attDirty = attDirtyCount(attDraftValue);
  const attBackup = useDraftBackup({
    key: `attendance:${selectedOfferingId}:${selectedDate}:${selectedPeriod}`,
    value: attDraftValue,
    dirtyCount: attDirty,
    differsFromServer: (data) => attDirtyCount(data) > 0,
  });

  const restoreGrades = () => {
    const data = gradeBackup.restore();
    if (!data) return;
    // only students still in this course
    setGradeDrafts((prev) => {
      const next = { ...prev };
      for (const s of students) if (data[s.enrollmentId]) next[s.enrollmentId] = data[s.enrollmentId];
      return next;
    });
  };
  const restoreAttendance = () => {
    const data = attBackup.restore();
    if (!data) return;
    const ids = new Set(students.map((s) => s.studentId));
    setAttDrafts((prev) => ({ ...prev, ...Object.fromEntries(Object.entries(data.statuses).filter(([id]) => ids.has(id))) }));
    setAttNotes((prev) => ({ ...prev, ...Object.fromEntries(Object.entries(data.notes).filter(([id]) => ids.has(id))) }));
  };

  // Periods scheduled for the active offering on the selected date's weekday
  const selectedDayOfWeek = isoDateWeekday(selectedDate);
  const scheduledPeriodsForDay = useMemo(() => {
    if (!activeOffering) return [];
    return timetableSlots
      .filter((sl) => sl.offeringId === activeOffering.id && sl.dayOfWeek === selectedDayOfWeek)
      .map((sl) => sl.periodNo)
      .sort((a, b) => a - b);
  }, [activeOffering, timetableSlots, selectedDayOfWeek]);

  const [checkedPeriods, setCheckedPeriods] = useState<number[]>(() => {
    if (selectedPeriod > 0) return [selectedPeriod];
    if (scheduledPeriodsForDay.length > 0) return scheduledPeriodsForDay;
    return [0];
  });

  const togglePeriod = (pNo: number) => {
    setCheckedPeriods((prev) => {
      if (pNo === 0) return [0];
      const withoutZero = prev.filter((x) => x !== 0);
      if (withoutZero.includes(pNo)) {
        const next = withoutZero.filter((x) => x !== pNo);
        return next.length > 0 ? next : [0];
      }
      return [...withoutZero, pNo].sort((a, b) => a - b);
    });
  };

  const navigate = async (next: { year?: string; term?: number; room?: string; offering?: string; date?: string; period?: number; tab?: string }) => {
    // switching course / date / period reloads the sheet: confirm when something is unsaved
    const leavesSheet =
      (next.year !== undefined && next.year !== selectedYearId) ||
      (next.term !== undefined && next.term !== selectedTerm) ||
      (next.room !== undefined && next.room !== selectedRoomId) ||
      (next.offering !== undefined && next.offering !== selectedOfferingId) ||
      (next.date !== undefined && next.date !== selectedDate) ||
      (next.period !== undefined && next.period !== selectedPeriod);
    const unsaved = gradesDirty + attDirty + activityDirty;
    if (leavesSheet && unsaved > 0) {
      const ok = await confirmDialog({
        title: "มีข้อมูลที่ยังไม่บันทึก",
        message: `ยังไม่บันทึก ${unsaved} รายการ — ถ้าเปลี่ยนหน้าตอนนี้ ข้อมูลยังสำรองอยู่ในเครื่องนี้ และกู้คืนได้เมื่อกลับมาที่วิชา/วันที่เดิม`,
        confirmText: "เปลี่ยนหน้า",
      });
      if (!ok) return;
    }
    const p = new URLSearchParams();
    p.set("year", next.year ?? selectedYearId);
    p.set("term", String(next.term ?? selectedTerm));
    const rm = next.room !== undefined ? next.room : selectedRoomId;
    if (rm) p.set("room", rm);
    const off = next.offering !== undefined ? next.offering : selectedOfferingId;
    if (off) p.set("offering", off);
    p.set("date", next.date ?? selectedDate);
    p.set("period", String(next.period ?? selectedPeriod));
    p.set("tab", next.tab ?? tab);
    router.push(`${basePath}/academic/gradebook?${p.toString()}`);
  };

  const serializedGrades = useMemo(
    () =>
      JSON.stringify(
        students.map((s) => ({
          enrollmentId: s.enrollmentId,
          ...(gradeDrafts[s.enrollmentId] ?? { unitScores: {}, collect: "", midterm: "", final: "", overrideGrade: "", note: "" }),
        })),
      ),
    [students, gradeDrafts],
  );

  const serializedAttendance = useMemo(
    () =>
      JSON.stringify(
        students.map((s) => ({
          studentId: s.studentId,
          status: attDrafts[s.studentId] ?? "PRESENT",
          note: attNotes[s.studentId] ?? "",
        })),
      ),
    [students, attDrafts, attNotes],
  );

  const setAllAttendance = (st: AttendanceStatus) => {
    setAttDrafts(Object.fromEntries(students.map((s) => [s.studentId, st])));
  };

  // Ordered editable score column keys for keyboard navigation & multi-column unlock (respects Measurement locks)
  const scoreColKeys = useMemo(() => {
    const cols: string[] = [];
    if (allowCollect) {
      for (const u of scoringConfig.units) cols.push(`unit:${u.id}`);
    }
    if (scoringConfig.midtermMax > 0 && allowMidterm) cols.push("midterm");
    if (scoringConfig.finalMax > 0 && allowFinal) cols.push("final");
    return cols;
  }, [scoringConfig, allowCollect, allowMidterm, allowFinal]);

  const activeScoreColKeys = useMemo(
    () => scoreColKeys.filter((k) => unlockedCols.includes(k)),
    [scoreColKeys, unlockedCols],
  );

  const toggleUnlockCol = (cKey: string) => {
    setUnlockedCols((prev) => (prev.includes(cKey) ? prev.filter((k) => k !== cKey) : [...prev, cKey]));
  };

  // ⚡ เติมคะแนนทั้งห้อง: every score column with its two locks (งานวัดผล window + teacher tick)
  const fillColumns = useMemo<FillColumn[]>(() => {
    const cols: FillColumn[] = scoringConfig.units.map((u) => ({
      key: `unit:${u.id}`,
      label: u.name,
      max: u.maxScore,
      windowOpen: allowCollect,
      unlocked: unlockedCols.includes(`unit:${u.id}`),
    }));
    if (scoringConfig.midtermMax > 0) cols.push({ key: "midterm", label: "กลางภาค", max: scoringConfig.midtermMax, windowOpen: allowMidterm, unlocked: unlockedCols.includes("midterm") });
    if (scoringConfig.finalMax > 0) cols.push({ key: "final", label: "ปลายภาค", max: scoringConfig.finalMax, windowOpen: allowFinal, unlocked: unlockedCols.includes("final") });
    return cols;
  }, [scoringConfig, allowCollect, allowMidterm, allowFinal, unlockedCols]);

  const EMPTY_DRAFT = { unitScores: {}, collect: "", midterm: "", final: "", overrideGrade: "", note: "" };
  const cellOf = (d: (typeof gradeDrafts)[string], key: string) =>
    key.startsWith("unit:") ? (d.unitScores[key.slice(5)] ?? "") : key === "midterm" ? d.midterm : d.final;

  const previewFill = (key: string, mode: FillMode) => {
    const r = { fill: 0, overwrite: 0, locked: 0 };
    for (const s of students) {
      if (s.locked) {
        r.locked++;
        continue;
      }
      const cur = cellOf(gradeDrafts[s.enrollmentId] ?? EMPTY_DRAFT, key);
      if (cur === "") r.fill++;
      else if (mode === "all") {
        r.fill++;
        r.overwrite++;
      }
    }
    return r;
  };

  const [fillHistory, setFillHistory] = useState<{ label: string; drafts: typeof gradeDrafts }[]>([]);
  const applyFill = (key: string, value: string, mode: FillMode, label: string) => {
    let n = 0;
    const next = { ...gradeDrafts };
    for (const s of students) {
      if (s.locked) continue;
      const d = next[s.enrollmentId] ?? EMPTY_DRAFT;
      if (mode === "empty" && cellOf(d, key) !== "") continue;
      next[s.enrollmentId] = key.startsWith("unit:")
        ? { ...d, unitScores: { ...d.unitScores, [key.slice(5)]: value } }
        : { ...d, [key]: value };
      n++;
    }
    setFillHistory((h) => [...h.slice(-9), { label, drafts: gradeDrafts }]);
    setGradeDrafts(next);
    return n;
  };
  const undoFill = () => {
    const last = fillHistory[fillHistory.length - 1];
    if (!last) return;
    setGradeDrafts(last.drafts);
    setFillHistory((h) => h.slice(0, -1));
  };

  const handleScoreKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, rowIdx: number, colKey: string) => {
    const colIdx = activeScoreColKeys.indexOf(colKey);
    if (colIdx === -1) return;

    const focusCell = (r: number, cKey: string) => {
      const el = document.querySelector<HTMLInputElement>(`input[data-score-cell="${r}|${cKey}"]`);
      if (el) {
        el.focus();
        el.select();
      }
    };

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (rowIdx + 1 < students.length) focusCell(rowIdx + 1, colKey);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (rowIdx - 1 >= 0) focusCell(rowIdx - 1, colKey);
      return;
    }
    if (e.key === "ArrowRight" && colIdx + 1 < activeScoreColKeys.length) {
      e.preventDefault();
      focusCell(rowIdx, activeScoreColKeys[colIdx + 1]);
      return;
    }
    if (e.key === "ArrowLeft" && colIdx - 1 >= 0) {
      e.preventDefault();
      focusCell(rowIdx, activeScoreColKeys[colIdx - 1]);
      return;
    }

    if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      const backward = e.shiftKey;
      const moveDown = activeScoreColKeys.length === 1 || entryDir === "down";
      if (moveDown) {
        const nextRow = backward ? rowIdx - 1 : rowIdx + 1;
        if (nextRow >= 0 && nextRow < students.length) {
          focusCell(nextRow, colKey);
        } else if (!backward && colIdx + 1 < activeScoreColKeys.length) {
          focusCell(0, activeScoreColKeys[colIdx + 1]);
        }
      } else {
        const nextCol = backward ? colIdx - 1 : colIdx + 1;
        if (nextCol >= 0 && nextCol < activeScoreColKeys.length) {
          focusCell(rowIdx, activeScoreColKeys[nextCol]);
        } else if (!backward && rowIdx + 1 < students.length) {
          focusCell(rowIdx + 1, activeScoreColKeys[0]);
        } else if (backward && rowIdx - 1 >= 0) {
          focusCell(rowIdx - 1, activeScoreColKeys[activeScoreColKeys.length - 1]);
        }
      }
    }
  };

  const attSummary = useMemo(() => {
    const c: Record<AttendanceStatus, number> = { PRESENT: 0, LATE: 0, ACTIVITY: 0, SICK: 0, LEAVE: 0, ABSENT: 0 };
    for (const s of students) {
      const st = attDrafts[s.studentId] ?? "PRESENT";
      c[st]++;
    }
    return c;
  }, [students, attDrafts]);

  // Live current period detection on the timetable
  const teachingPeriods = useMemo(() => timetablePeriods.filter((p) => !p.isBreak), [timetablePeriods]);
  const livePeriodNo = useMemo(() => {
    if (!bkkNow) return null;
    const hit = teachingPeriods.find((p) => bkkNow.hhmm >= p.startTime && bkkNow.hhmm <= p.endTime);
    return hit?.periodNo ?? null;
  }, [bkkNow, teachingPeriods]);
  const liveSlot = useMemo(() => {
    if (!bkkNow || livePeriodNo === null) return null;
    return timetableSlots.find((sl) => sl.dayOfWeek === bkkNow.dayOfWeek && sl.periodNo === livePeriodNo) ?? null;
  }, [bkkNow, livePeriodNo, timetableSlots]);

  return (
    <div className="space-y-5">
      {/* 1. Filter bar + 1-click Bulk Course Enrollment */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            ปีการศึกษา
            <select
              value={selectedYearId}
              onChange={(e) => navigate({ year: e.target.value, room: "", offering: "" })}
              className={inp}
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  ปี {y.year} {y.isCurrent ? "(ปัจจุบัน)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            ภาคเรียน
            <select
              value={selectedTerm}
              onChange={(e) => navigate({ term: Number(e.target.value), offering: "" })}
              className={inp}
            >
              <option value={1}>ภาคเรียนที่ 1</option>
              <option value={2}>ภาคเรียนที่ 2</option>
              <option value={0}>ตลอดปีการศึกษา (ประถม)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            ห้องเรียน
            <select
              value={selectedRoomId}
              onChange={(e) => navigate({ room: e.target.value, offering: "" })}
              className={inp}
            >
              <option value="">ทุกห้องเรียน ({rooms.length} ห้อง)</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-[240px] flex-1 flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            รายวิชาที่เปิดสอน ({offerings.length} วิชา)
            <select
              value={selectedOfferingId}
              onChange={(e) => navigate({ offering: e.target.value })}
              className={inp}
            >
              <option value="">— เลือกรายวิชา —</option>
              {offerings.map((o) => (
                <option key={o.id} value={o.id}>
                  [{o.classroomLabel}] {o.subjectCode} {o.subjectName}
                  {o.teacherName ? ` · ${o.teacherName}` : ""} ({o.enrolledCount} คน)
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Toggleable Timetable Drawer synced to selected Year & Term */}
        {timetableSlots.length > 0 && (
          <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowTimetable((v) => !v)}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <span>📅 {showTimetable ? "ซ่อนตารางสอน" : "ดูตารางสอน"}</span>
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                  {timetableSlots.length} คาบ/สัปดาห์
                </span>
              </button>

              {liveSlot && (
                <button
                  type="button"
                  onClick={() => navigate({ offering: liveSlot.offeringId, period: liveSlot.periodNo, tab: "attendance" })}
                  className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 shadow-xs transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                >
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  </span>
                  <span>
                    กำลังสอนคาบ {liveSlot.periodNo}: {liveSlot.classroomLabel} ({liveSlot.subjectCode}) — คลิกเช็คชื่อทันที
                  </span>
                </button>
              )}
            </div>

            {showTimetable && (
              <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 dark:border-zinc-800 dark:bg-zinc-950/40">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">{timetableTitle}</span>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" /> คาบปัจจุบัน (เวลาจริง)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-blue-600" /> ห้อง/วิชาที่กำลังเปิดดู
                    </span>
                    <span>คลิกที่ช่องใดก็ได้เพื่อสลับห้องเรียนทันที</span>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-xs">
                    <thead>
                      <tr className="bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        <th className="w-16 border border-zinc-200 px-2 py-1.5 text-center dark:border-zinc-700">วัน / คาบ</th>
                        {teachingPeriods.map((p) => {
                          const isNowCol = livePeriodNo === p.periodNo;
                          return (
                            <th
                              key={p.periodNo}
                              className={`border border-zinc-200 px-1.5 py-1.5 text-center dark:border-zinc-700 ${
                                isNowCol ? "bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200" : ""
                              }`}
                            >
                              <div className="font-semibold">คาบ {p.periodNo}</div>
                              <div className="text-[10px] font-normal opacity-75">
                                {p.startTime}–{p.endTime}
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {[1, 2, 3, 4, 5].map((day) => {
                        const isToday = bkkNow?.dayOfWeek === day;
                        return (
                          <tr key={day}>
                            <td
                              className={`border border-zinc-200 px-2 py-2 text-center font-semibold dark:border-zinc-700 ${
                                isToday ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-white dark:bg-zinc-900"
                              }`}
                            >
                              {DAYS_TH[day]}
                            </td>
                            {teachingPeriods.map((p) => {
                              const sl = timetableSlots.find((x) => x.dayOfWeek === day && x.periodNo === p.periodNo);
                              const isLive = isToday && livePeriodNo === p.periodNo;
                              const isSelected = Boolean(sl && activeOffering && sl.offeringId === activeOffering.id);
                              return (
                                <td
                                  key={p.periodNo}
                                  className={`border border-zinc-200 p-1 align-top dark:border-zinc-700 ${
                                    isLive ? "bg-emerald-50/70 dark:bg-emerald-950/30" : "bg-white dark:bg-zinc-900"
                                  }`}
                                >
                                  {sl ? (
                                    <button
                                      type="button"
                                      onClick={() => navigate({ offering: sl.offeringId, period: sl.periodNo, tab })}
                                      className={`relative flex w-full flex-col items-center rounded-lg p-1.5 text-center transition hover:brightness-95 ${
                                        isLive
                                          ? "bg-emerald-100 text-emerald-950 ring-2 ring-emerald-500 dark:bg-emerald-900/60 dark:text-emerald-100"
                                          : isSelected
                                            ? "bg-blue-100 text-blue-950 ring-2 ring-blue-600 dark:bg-blue-900/50 dark:text-blue-100"
                                            : "bg-zinc-100/80 text-zinc-800 hover:bg-blue-50 dark:bg-zinc-800 dark:text-zinc-200"
                                      }`}
                                    >
                                      {(isLive || isSelected) && (
                                        <span className="absolute right-1 top-1 flex h-2 w-2">
                                          <span
                                            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                                              isLive ? "bg-emerald-500" : "bg-blue-500"
                                            }`}
                                          />
                                          <span
                                            className={`relative inline-flex h-2 w-2 rounded-full ${
                                              isLive ? "bg-emerald-600" : "bg-blue-600"
                                            }`}
                                          />
                                        </span>
                                      )}
                                      <span className="font-bold leading-tight">{sl.classroomLabel}</span>
                                      <span className="text-[10px] opacity-80">{sl.subjectCode}</span>
                                      {sl.roomName && <span className="truncate text-[9px] opacity-65">{sl.roomName}</span>}
                                    </button>
                                  ) : (
                                    <div className="h-10" />
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 1-click Bulk Enrollment bar (Academic Admin only) */}
        {canSyncAll === true && (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3 dark:border-blue-900/60 dark:bg-blue-950/30">
              <div className="text-xs text-zinc-700 dark:text-zinc-300">
                <span className="font-semibold text-blue-950 dark:text-blue-200">ลงทะเบียนเรียนอัตโนมัติ (Course Enrollment): </span>
                ภาคเรียนนี้มีรายวิชาเปิดสอน <b>{totalOfferingsInTerm.toLocaleString("th-TH")}</b> วิชา · ลงทะเบียนนักเรียนแล้ว{" "}
                <b>{totalEnrolledInTerm.toLocaleString("th-TH")}</b> รายการ
                <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                  กดซิงก์ซ้ำได้ตลอดเมื่อมีนักเรียนย้ายเข้าใหม่ ระบบจะเพิ่มเฉพาะคนที่ยังไม่มีชื่อโดยไม่ทับคะแนนเดิม
                </span>
              </div>
              <form onSubmit={submitWithoutReset(syncAction)} className="flex items-center gap-2">
                <input type="hidden" name="yearId" value={selectedYearId} />
                <input type="hidden" name="termNumber" value={selectedTerm} />
                <input type="hidden" name="classroomId" value={selectedRoomId} />
                <button
                  disabled={syncing}
                  className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {syncing
                    ? "กำลังลงทะเบียน…"
                    : selectedRoomId
                      ? "ลงทะเบียนนักเรียนห้องนี้ทุกวิชา"
                      : "ลงทะเบียนนักเรียนทั้งโรงเรียน (1 คลิก)"}
                </button>
              </form>
            </div>
            {syncState.ok && <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">✓ {syncState.ok}</p>}
            {syncState.error && <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">{syncState.error}</p>}
          </>
        )}
      </section>

      {/* 2. Active Offering Workspace */}
      {!activeOffering ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          เลือกรายวิชาจากด้านบน (หรือกด <b>ลงทะเบียนนักเรียนทั้งโรงเรียน</b> ก่อนหากยังไม่ได้ลงทะเบียน) เพื่อเปิดสมุดเช็คชื่อและบันทึกคะแนน ปพ.5
        </div>
      ) : (
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <div>
              <h2 className="text-base font-bold">
                {activeOffering.subjectCode} {activeOffering.subjectName}{" "}
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-zinc-800">
                  {activeOffering.classroomLabel}
                </span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                ครูผู้สอน: {activeOffering.teacherName ?? "ยังไม่ระบุ"} · นักเรียนลงทะเบียน {students.length} คน
                {isActivity && " · วิชากิจกรรม (ประเมิน ผ / มผ)"}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                <a
                  href={`${basePath}/academic/gradebook/print?offering=${activeOffering.id}`}
                  target="_blank"
                  rel="noopener"
                  className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  🖨 พิมพ์ ปพ.5 (A4)
                </a>
                {canSyncAll && selectedRoomId && (
                  <a
                    href={`${basePath}/academic/gradebook/print?room=${selectedRoomId}&year=${selectedYearId}&term=${selectedTerm}`}
                    target="_blank"
                    rel="noopener"
                    className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    🖨 ปพ.5 ทุกวิชาของห้องนี้
                  </a>
                )}
                {canSyncAll && (selectedRoomId || activeOffering.classroomId) && (
                  <a
                    href={`/${schoolCode}/manage/students/transcript?class=${selectedRoomId || activeOffering.classroomId}`}
                    target="_blank"
                    rel="noopener"
                    className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    📄 ใบตรวจสอบผลการเรียนสะสม (ทั้งห้อง)
                  </a>
                )}
              </div>
            </div>
            <div className="flex rounded-lg bg-zinc-100 p-1 text-xs font-semibold dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => setTab("grades")}
                className={`rounded-md px-3 py-1.5 transition ${
                  tab === "grades" ? "bg-white text-blue-700 shadow-sm dark:bg-zinc-900 dark:text-blue-400" : "text-zinc-600 dark:text-zinc-400"
                }`}
              >
                บันทึกคะแนน & เกรด ปพ.5
              </button>
              <button
                type="button"
                onClick={() => setTab("attendance")}
                className={`rounded-md px-3 py-1.5 transition ${
                  tab === "attendance" ? "bg-white text-blue-700 shadow-sm dark:bg-zinc-900 dark:text-blue-400" : "text-zinc-600 dark:text-zinc-400"
                }`}
              >
                เช็คชื่อเข้าเรียน (มส.)
              </button>
              <button
                type="button"
                onClick={() => setTab("assessments")}
                className={`rounded-md px-3 py-1.5 transition ${
                  tab === "assessments" ? "bg-white text-blue-700 shadow-sm dark:bg-zinc-900 dark:text-blue-400" : "text-zinc-600 dark:text-zinc-400"
                }`}
              >
                คุณลักษณะ · สมรรถนะ
              </button>
            </div>
          </div>

          {students.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              ยังไม่มีนักเรียนลงทะเบียนในรายวิชานี้ — กดปุ่ม <b>ลงทะเบียนนักเรียน</b> ด้านบนเพื่อดึงรายชื่อทั้งห้องเข้ามาอัตโนมัติ
            </p>
          ) : tab === "assessments" ? (
            <AssessmentTab
              schoolCode={schoolCode}
              offeringId={activeOffering.id}
              defaultMode={defaultAssessmentMode}
              assist={assist}
              isActivity={isActivity}
              students={students.map((s) => {
                const sc = (v: string) => (v.trim() === "" ? null : Number(v));
                const collect = scoringConfig.units.length > 0 ? sumUnitScores(scoringConfig.units, s.unitScores) : sc(s.scoreCollect);
                const parts = [collect, sc(s.scoreMidterm), sc(s.scoreFinal)];
                const total = parts.some((x) => x !== null) ? Math.min(100, Math.round(parts.reduce<number>((a, x) => a + (x ?? 0), 0) * 100) / 100) : null;
                return {
                  enrollmentId: s.enrollmentId,
                  studentCode: s.studentCode,
                  fullName: s.fullName,
                  assessments: s.assessments,
                  context: { grade: s.grade, total, attTotal: s.attTotal, attPresent: s.attPresent, attLate: s.attLate },
                };
              })}
            />
          ) : tab === "grades" && isActivity && activityConfig ? (
            <ActivitySheet
              schoolCode={schoolCode}
              offeringId={activeOffering.id}
              subjectName={`${activeOffering.subjectCode} ${activeOffering.subjectName}`}
              config={activityConfig}
              isDefaultConfig={activityConfig.isDefault}
              templates={activityTemplates}
              canEdit={canSyncAll || gradingAccess.collectOpen || gradingAccess.finalOpen}
              onDirtyChange={setActivityDirty}
              students={students.map((s) => ({
                enrollmentId: s.enrollmentId,
                number: s.number,
                studentCode: s.studentCode,
                fullName: s.fullName,
                attTotal: s.attTotal,
                attPresent: s.attPresent,
                grade: s.grade,
                locked: s.locked,
                checks: s.activityChecks,
              }))}
            />
          ) : tab === "grades" ? (
            <div className="mt-4 space-y-4">
              {/* Measurement Grading Window Status Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">สิทธิ์กรอกคะแนน (งานวัดผล):</span>
                  <span className={gradingAccess.collectOpen ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
                    เก็บ {gradingAccess.collectOpen ? "🔓 เปิด" : "🔒 ปิด"}
                  </span>
                  <span className="opacity-30">|</span>
                  <span className={gradingAccess.midtermOpen ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
                    กลางภาค {gradingAccess.midtermOpen ? "🔓 เปิด" : "🔒 ปิด"}
                  </span>
                  <span className="opacity-30">|</span>
                  <span className={gradingAccess.finalOpen ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
                    ปลายภาค {gradingAccess.finalOpen ? "🔓 เปิด" : "🔒 ปิด"}
                  </span>
                  <span className="opacity-30">|</span>
                  <span className={gradingAccess.remedialOpen ? "text-emerald-700 dark:text-emerald-400" : "text-zinc-500"}>
                    แก้ตัว 0/ร/มส {gradingAccess.remedialOpen ? "🔓 เปิด" : "🔒 ปิด"}
                  </span>
                </div>
                {gradingAccess.source !== "GLOBAL" && (
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                    ✦ สิทธิ์พิเศษเฉพาะบุคคล{gradingAccess.expiresAt ? ` (ถึง ${new Date(gradingAccess.expiresAt).toLocaleString("th-TH")})` : ""}
                  </span>
                )}
              </div>

              <ScoringAndExcelPanel
                schoolCode={schoolCode}
                offeringId={activeOffering.id}
                canEditRatio={canSyncAll}
                initialConfig={scoringConfig}
                pendingRatioRequests={pendingRatioRequests}
              />

              <form onSubmit={submitWithoutReset(gradeAction)} className="space-y-3">
                <input type="hidden" name="offeringId" value={activeOffering.id} />
                <input type="hidden" name="grades" value={serializedGrades} />

                {gradeBackup.backup && (
                  <RestoreDraftBanner
                    what="คะแนน"
                    savedAt={gradeBackup.backup.savedAt}
                    count={gradeDirtyCount(gradeBackup.backup.data)}
                    onRestore={restoreGrades}
                    onDiscard={gradeBackup.discard}
                  />
                )}

                {/* Fast-Entry Direction & Safe Default-Lock Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/40">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">ทิศทาง Tab / Enter:</span>
                    <button
                      type="button"
                      onClick={() => setEntryDir("down")}
                      className={`rounded-md border px-2.5 py-1 font-semibold transition ${
                        entryDir === "down"
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      }`}
                    >
                      ⬇ ลงล่างทีละคน
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryDir("right")}
                      className={`rounded-md border px-2.5 py-1 font-semibold transition ${
                        entryDir === "right"
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      }`}
                    >
                      ➡ ซ้ายไปขวา
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-zinc-600 dark:text-zinc-400">
                    {unlockedCols.length === 0 ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                        🔒 ล็อกทุกคอลัมน์ไว้กันพลาด — ติ๊ก ☑ หัวคอลัมน์ที่ต้องการแก้ไข
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                        🔓 เปิดแก้ไข {unlockedCols.length} คอลัมน์
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setUnlockedCols(unlockedCols.length === scoreColKeys.length ? [] : [...scoreColKeys])}
                      className="rounded-md border border-zinc-300 bg-white px-2 py-0.5 font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      {unlockedCols.length === scoreColKeys.length ? "🔒 ล็อกทั้งหมด" : "🔓 เปิดทุกคอลัมน์"}
                    </button>
                  </div>
                </div>

                {fillColumns.length > 0 && (
                  <BulkFillPanel
                    columns={fillColumns}
                    preview={previewFill}
                    onFill={applyFill}
                    onUnlock={(k) => setUnlockedCols((prev) => (prev.includes(k) ? prev : [...prev, k]))}
                    onUndo={undoFill}
                    undoLabel={fillHistory[fillHistory.length - 1]?.label ?? null}
                  />
                )}

                <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                  <table className="w-full border-collapse text-sm">
                    <thead className="bg-zinc-50 text-left text-xs text-zinc-600 dark:bg-zinc-800/70 dark:text-zinc-300">
                      <tr>
                        <th className="hidden w-12 whitespace-nowrap px-2 py-2.5 text-center md:table-cell">เลขที่</th>
                        <th className="hidden w-20 whitespace-nowrap px-2 py-2.5 md:table-cell">รหัส</th>
                        <th className="sticky left-0 z-20 min-w-[145px] max-w-[165px] whitespace-nowrap border-r border-zinc-200 bg-zinc-50 px-2 py-2.5 shadow-[2px_0_6px_-3px_rgba(0,0,0,0.12)] sm:min-w-[180px] sm:max-w-none dark:border-zinc-700 dark:bg-zinc-800">
                          ชื่อ–นามสกุล
                        </th>
                        {scoringConfig.units.map((u) => {
                          const cKey = `unit:${u.id}`;
                          const isUnlocked = allowCollect && unlockedCols.includes(cKey);
                          return (
                            <th
                              key={u.id}
                              className={`min-w-[74px] whitespace-nowrap px-1.5 py-2 text-center transition ${isUnlocked ? "bg-blue-100/80 text-blue-950 dark:bg-blue-950/60 dark:text-blue-100" : ""}`}
                            >
                              <label className={`inline-flex flex-col items-center gap-0.5 ${allowCollect ? "cursor-pointer" : "opacity-60"}`}>
                                <span className="inline-flex items-center gap-1">
                                  <input
                                    type="checkbox"
                                    disabled={!allowCollect}
                                    checked={isUnlocked}
                                    onChange={() => toggleUnlockCol(cKey)}
                                    title={allowCollect ? (isUnlocked ? `ล็อก ${u.name}` : `เปิดแก้ไข ${u.name}`) : "งานวัดผลปิดการกรอกคะแนนเก็บ"}
                                    className="h-3 w-3 accent-blue-600"
                                  />
                                  <span className="max-w-[72px] truncate">{u.name}</span>
                                </span>
                                <span className="text-[10px] font-normal opacity-75">
                                  ({u.maxScore}) {!allowCollect ? "🔒วัดผล" : isUnlocked ? "🔓" : "🔒"}
                                </span>
                              </label>
                            </th>
                          );
                        })}
                        <th className="min-w-[64px] whitespace-nowrap bg-zinc-100/70 px-2 py-2 text-center dark:bg-zinc-800">
                          รวมเก็บ
                          <span className="block text-[10px] font-normal opacity-75">({scoringConfig.collectMax})</span>
                        </th>
                        {scoringConfig.midtermMax > 0 && (() => {
                          const isUnlocked = allowMidterm && unlockedCols.includes("midterm");
                          return (
                            <th
                              className={`min-w-[76px] whitespace-nowrap px-1.5 py-2 text-center transition ${isUnlocked ? "bg-blue-100/80 text-blue-950 dark:bg-blue-950/60 dark:text-blue-100" : ""}`}
                            >
                              <label className={`inline-flex flex-col items-center gap-0.5 ${allowMidterm ? "cursor-pointer" : "opacity-60"}`}>
                                <span className="inline-flex items-center gap-1">
                                  <input
                                    type="checkbox"
                                    disabled={!allowMidterm}
                                    checked={isUnlocked}
                                    onChange={() => toggleUnlockCol("midterm")}
                                    title={allowMidterm ? (isUnlocked ? "ล็อกกลางภาค" : "เปิดแก้ไขกลางภาค") : "งานวัดผลปิดการกรอกกลางภาค"}
                                    className="h-3 w-3 accent-blue-600"
                                  />
                                  <span>กลางภาค</span>
                                </span>
                                <span className="text-[10px] font-normal opacity-75">
                                  ({scoringConfig.midtermMax}) {!allowMidterm ? "🔒วัดผล" : isUnlocked ? "🔓" : "🔒"}
                                </span>
                              </label>
                            </th>
                          );
                        })()}
                        {scoringConfig.finalMax > 0 && (() => {
                          const isUnlocked = allowFinal && unlockedCols.includes("final");
                          return (
                            <th
                              className={`min-w-[76px] whitespace-nowrap px-1.5 py-2 text-center transition ${isUnlocked ? "bg-blue-100/80 text-blue-950 dark:bg-blue-950/60 dark:text-blue-100" : ""}`}
                            >
                              <label className={`inline-flex flex-col items-center gap-0.5 ${allowFinal ? "cursor-pointer" : "opacity-60"}`}>
                                <span className="inline-flex items-center gap-1">
                                  <input
                                    type="checkbox"
                                    disabled={!allowFinal}
                                    checked={isUnlocked}
                                    onChange={() => toggleUnlockCol("final")}
                                    title={allowFinal ? (isUnlocked ? "ล็อกปลายภาค" : "เปิดแก้ไขปลายภาค") : "งานวัดผลปิดการกรอกปลายภาค"}
                                    className="h-3 w-3 accent-blue-600"
                                  />
                                  <span>ปลายภาค</span>
                                </span>
                                <span className="text-[10px] font-normal opacity-75">
                                  ({scoringConfig.finalMax}) {!allowFinal ? "🔒วัดผล" : isUnlocked ? "🔓" : "🔒"}
                                </span>
                              </label>
                            </th>
                          );
                        })()}
                        <th className="min-w-[56px] whitespace-nowrap px-2 py-2 text-center">รวม</th>
                        <th className="min-w-[56px] whitespace-nowrap px-2 py-2 text-center">เกรด</th>
                        <th className="min-w-[82px] whitespace-nowrap px-2 py-2 text-center">พิเศษ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {students.map((s, idx) => {
                        const d = gradeDrafts[s.enrollmentId] ?? { unitScores: {}, collect: "", midterm: "", final: "", overrideGrade: "", note: "" };
                        const setField = (k: "collect" | "midterm" | "final" | "overrideGrade" | "note", v: string) =>
                          setGradeDrafts((prev) => ({ ...prev, [s.enrollmentId]: { ...d, [k]: v } }));
                        const setUnitScore = (unitId: string, v: string) =>
                          setGradeDrafts((prev) => ({
                            ...prev,
                            [s.enrollmentId]: { ...d, unitScores: { ...d.unitScores, [unitId]: v } },
                          }));
                        const collectSum = scoringConfig.units.length > 0 ? sumUnitScores(scoringConfig.units, d.unitScores) : d.collect ? Number(d.collect) : null;
                        const hasScore = collectSum !== null || Boolean(d.midterm || d.final);
                        const total = hasScore
                          ? Math.min(100, Math.round(((collectSum ?? 0) + (Number(d.midterm) || 0) + (Number(d.final) || 0)) * 100) / 100)
                          : null;
                        const autoGrade = total !== null ? computeObecGrade(total, isActivity).grade : "—";
                        const finalGrade = d.overrideGrade || autoGrade;
                        const attPct = s.attTotal > 0 ? Math.round((s.attPresent / s.attTotal) * 100) : null;

                        return (
                          <tr key={s.enrollmentId} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                            <td className="hidden px-2 py-1.5 text-center tabular-nums text-zinc-500 md:table-cell">{idx + 1}</td>
                            <td className="hidden whitespace-nowrap px-2 py-1.5 font-mono text-xs text-zinc-600 md:table-cell dark:text-zinc-400">{s.studentCode}</td>
                            <td className="sticky left-0 z-10 max-w-[165px] border-r border-zinc-200 bg-white px-2 py-1.5 font-medium shadow-[2px_0_6px_-3px_rgba(0,0,0,0.12)] sm:max-w-none dark:border-zinc-800 dark:bg-zinc-900">
                              <div className="truncate text-xs sm:text-sm">{s.fullName}</div>
                              <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 md:hidden">
                                <span className="tabular-nums">#{idx + 1}</span>
                                <span className="font-mono">{s.studentCode}</span>
                              </div>
                              {attPct !== null && attPct < 80 && (
                                <span className="mt-0.5 inline-block rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">
                                  เข้าเรียน {attPct}% เสี่ยง มส.
                                </span>
                              )}
                            </td>
                            {scoringConfig.units.map((u) => {
                              const cKey = `unit:${u.id}`;
                              const isUnlocked = unlockedCols.includes(cKey);
                              const rawVal = d.unitScores[u.id] ?? "";
                              const over = rawVal !== "" && Number(rawVal) > u.maxScore;
                              return (
                                <td key={u.id} className={`px-1 py-1.5 ${isUnlocked ? "bg-blue-50/70 dark:bg-blue-950/30" : ""}`}>
                                  <input
                                    type="number"
                                    min={0}
                                    max={u.maxScore}
                                    step="0.5"
                                    disabled={s.locked || !isUnlocked}
                                    tabIndex={isUnlocked ? 0 : -1}
                                    data-score-cell={`${idx}|${cKey}`}
                                    onKeyDown={(e) => handleScoreKeyDown(e, idx, cKey)}
                                    value={rawVal}
                                    onChange={(e) => setUnitScore(u.id, e.target.value)}
                                    className={`w-full rounded border px-1.5 py-1 text-center tabular-nums text-sm transition ${
                                      over
                                        ? "border-red-500 bg-white ring-1 ring-red-400 dark:bg-zinc-900"
                                        : isUnlocked
                                          ? "border-blue-500 bg-white ring-1 ring-blue-400/40 dark:bg-zinc-900"
                                          : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400"
                                    }`}
                                  />
                                </td>
                              );
                            })}
                            <td className="bg-zinc-50/70 px-1.5 py-1.5 text-center font-semibold tabular-nums dark:bg-zinc-800/40">
                              {collectSum !== null ? collectSum : "—"}
                            </td>
                            {scoringConfig.midtermMax > 0 && (() => {
                              const isUnlocked = unlockedCols.includes("midterm");
                              return (
                                <td className={`px-1 py-1.5 ${isUnlocked ? "bg-blue-50/70 dark:bg-blue-950/30" : ""}`}>
                                  <input
                                    type="number"
                                    min={0}
                                    max={scoringConfig.midtermMax}
                                    step="0.5"
                                    disabled={s.locked || !isUnlocked}
                                    tabIndex={isUnlocked ? 0 : -1}
                                    data-score-cell={`${idx}|midterm`}
                                    onKeyDown={(e) => handleScoreKeyDown(e, idx, "midterm")}
                                    value={d.midterm}
                                    onChange={(e) => setField("midterm", e.target.value)}
                                    className={`w-full rounded border px-1.5 py-1 text-center tabular-nums text-sm transition ${
                                      d.midterm !== "" && Number(d.midterm) > scoringConfig.midtermMax
                                        ? "border-red-500 bg-white ring-1 ring-red-400 dark:bg-zinc-900"
                                        : isUnlocked
                                          ? "border-blue-500 bg-white ring-1 ring-blue-400/40 dark:bg-zinc-900"
                                          : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400"
                                    }`}
                                  />
                                </td>
                              );
                            })()}
                            {scoringConfig.finalMax > 0 && (() => {
                              const isUnlocked = unlockedCols.includes("final");
                              return (
                                <td className={`px-1 py-1.5 ${isUnlocked ? "bg-blue-50/70 dark:bg-blue-950/30" : ""}`}>
                                  <input
                                    type="number"
                                    min={0}
                                    max={scoringConfig.finalMax}
                                    step="0.5"
                                    disabled={s.locked || !isUnlocked}
                                    tabIndex={isUnlocked ? 0 : -1}
                                    data-score-cell={`${idx}|final`}
                                    onKeyDown={(e) => handleScoreKeyDown(e, idx, "final")}
                                    value={d.final}
                                    onChange={(e) => setField("final", e.target.value)}
                                    className={`w-full rounded border px-1.5 py-1 text-center tabular-nums text-sm transition ${
                                      d.final !== "" && Number(d.final) > scoringConfig.finalMax
                                        ? "border-red-500 bg-white ring-1 ring-red-400 dark:bg-zinc-900"
                                        : isUnlocked
                                          ? "border-blue-500 bg-white ring-1 ring-blue-400/40 dark:bg-zinc-900"
                                          : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400"
                                    }`}
                                  />
                                </td>
                              );
                            })()}
                            <td className="px-2 py-1.5 text-center font-bold tabular-nums">{total !== null ? total : "—"}</td>
                            <td className="px-2 py-1.5 text-center">
                              <div className="flex flex-col items-center gap-1">
                                <span
                                  className={`inline-block min-w-[2.25rem] rounded-full px-2 py-0.5 text-xs font-bold ${
                                    finalGrade === "0" || finalGrade === "มส" || finalGrade === "มผ" || finalGrade === "ร"
                                      ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                                      : finalGrade === "—"
                                        ? "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"
                                        : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                  }`}
                                >
                                  {s.originalGrade && s.remedialGrade ? `${s.originalGrade}→${s.remedialGrade}` : finalGrade}
                                </span>
                                {allowRemedial && (REMEDIAL_ELIGIBLE_GRADES.has(s.originalGrade || finalGrade)) && (
                                  <button
                                    type="button"
                                    onClick={() => setRemedialTarget(s)}
                                    className="rounded border border-purple-300 bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800 hover:bg-purple-100 dark:border-purple-800 dark:bg-purple-950/60 dark:text-purple-200"
                                  >
                                    แก้ตัว
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="px-1.5 py-1.5">
                              <select
                                disabled={s.locked}
                                value={d.overrideGrade}
                                onChange={(e) => setField("overrideGrade", e.target.value)}
                                className="w-full min-w-[4.5rem] rounded border border-zinc-300 bg-white px-1.5 py-1 text-center text-xs dark:border-zinc-700 dark:bg-zinc-900"
                              >
                                <option value="">ปกติ</option>
                                {GRADE_CHOICES.map((g) => (
                                  <option key={g} value={g}>
                                    {g}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <button
                    disabled={savingGrades}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingGrades ? "กำลังบันทึก…" : "บันทึกคะแนน & เกรด ปพ.5"}
                  </button>
                  <DraftStatus dirtyCount={gradesDirty} online={gradeBackup.online} />
                  {gradeState.ok && <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">✓ {gradeState.ok}</span>}
                  {gradeState.error && <span className="text-sm font-medium text-red-600 dark:text-red-400">{gradeState.error}</span>}
                </div>
              </form>

              {/* Remedial / Re-exam Modal (0 / ร / มส / มผ) */}
              {remedialTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
                  <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold">บันทึกผลสอบแก้ตัว (0 / ร / มส)</h3>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {remedialTarget.studentCode} {remedialTarget.fullName} · เกรดเดิม{" "}
                          <b className="text-red-600 dark:text-red-400">{remedialTarget.originalGrade || remedialTarget.grade}</b>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRemedialTarget(null)}
                        className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="mt-2 rounded-lg bg-purple-50 p-2.5 text-[11px] text-purple-900 dark:bg-purple-950/40 dark:text-purple-200">
                      กติกา สพฐ.: แก้ <b>0 / มส</b> ผ่านเกณฑ์ (≥ 50) ได้เกรดสูงสุด <b>1</b> · แก้ <b>ร</b> ได้เกรดตามคะแนนจริง (1–4) · ระบบเก็บประวัติเกรดเดิมไว้คู่กัน
                    </p>
                    <form onSubmit={submitWithoutReset(remedialAction)} className="mt-3 space-y-3">
                      <input type="hidden" name="offeringId" value={activeOffering.id} />
                      <input type="hidden" name="enrollmentId" value={remedialTarget.enrollmentId} />
                      <label className="flex flex-col gap-1 text-xs font-medium">
                        คะแนนรวมหลังสอบแก้ตัว (เต็ม 100)
                        <input
                          name="remedialScore"
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          defaultValue={remedialTarget.remedialScore || "50"}
                          required
                          className={inp}
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-medium">
                        หมายเหตุ (เช่น สอบซ่อมครั้งที่ 1 / ส่งงานครบแล้ว)
                        <input name="remedialNote" placeholder="สอบซ่อมครั้งที่ 1" className={inp} />
                      </label>
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setRemedialTarget(null)}
                          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700"
                        >
                          ปิด
                        </button>
                        <button
                          disabled={savingRemedial}
                          className="rounded-lg bg-purple-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-60"
                        >
                          {savingRemedial ? "กำลังบันทึก…" : "บันทึกผลแก้ตัว"}
                        </button>
                      </div>
                      {remedialState.ok && <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {remedialState.ok}</p>}
                      {remedialState.error && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{remedialState.error}</p>}
                    </form>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={submitWithoutReset(attAction)} className="mt-4 space-y-3">
              <input type="hidden" name="offeringId" value={activeOffering.id} />
              <input type="hidden" name="date" value={selectedDate} />
              <input type="hidden" name="periodNo" value={checkedPeriods[0] ?? 0} />
              <input type="hidden" name="periodNos" value={JSON.stringify(checkedPeriods)} />
              <input type="hidden" name="entries" value={serializedAttendance} />

              {attBackup.backup && (
                <RestoreDraftBanner
                  what="การเช็คชื่อ"
                  savedAt={attBackup.backup.savedAt}
                  count={attDirtyCount(attBackup.backup.data)}
                  onRestore={restoreAttendance}
                  onDiscard={attBackup.discard}
                />
              )}

              {/* Thai Date Picker (พ.ศ.) + Timetable Period Checkboxes + Quick Mark All */}
              <div className="space-y-3 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/50">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    <span>วันที่เช็คชื่อ (พ.ศ.)</span>
                    <ThaiDatePicker
                      name="attDatePicker"
                      value={selectedDate}
                      allowClear={false}
                      onChange={(v) => v && navigate({ date: v, tab: "attendance" })}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAllAttendance("PRESENT")}
                    className="w-full rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 sm:w-auto dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    ✓ เช็คมาเรียนทุกคน ({students.length} คน)
                  </button>
                </div>

                {/* Period checkboxes (auto-populated from timetable for this weekday, or pick manually) */}
                <div className="flex flex-col gap-1.5 text-xs">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    คาบที่เช็คชื่อ{" "}
                    {scheduledPeriodsForDay.length > 0 ? (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        (ดึงจากตารางสอนวัน{DAYS_TH[selectedDayOfWeek] ?? ""}อัตโนมัติ — ติ๊กเลือก/เอาออกเพื่อแยกเช็คทีละคาบได้)
                      </span>
                    ) : (
                      <span className="text-zinc-500">(วัน{DAYS_TH[selectedDayOfWeek] ?? "นี้"}ไม่มีในตารางสอน — เลือกรายวันหรือระบุคาบสอนชดเชยได้)</span>
                    )}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => togglePeriod(0)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        checkedPeriods.includes(0)
                          ? "border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600 dark:bg-blue-950/50 dark:text-blue-200"
                          : "border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                      }`}
                    >
                      {checkedPeriods.includes(0) ? "☑" : "☐"} รายวัน
                    </button>
                    {(teachingPeriods.length > 0 ? teachingPeriods : [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ periodNo: n, startTime: "", endTime: "" }))).map(
                      (p) => {
                        const isScheduled = scheduledPeriodsForDay.includes(p.periodNo);
                        const checked = checkedPeriods.includes(p.periodNo);
                        return (
                          <button
                            key={p.periodNo}
                            type="button"
                            onClick={() => togglePeriod(p.periodNo)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                              checked
                                ? "border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600 dark:bg-blue-950/50 dark:text-blue-200"
                                : isScheduled
                                  ? "border-emerald-300 bg-emerald-50/50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
                                  : "border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                            }`}
                          >
                            {checked ? "☑" : "☐"} คาบ {p.periodNo}
                            {isScheduled && " ★"}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              </div>

              {/* Live Attendance Summary Counter (6 statuses) */}
              <div className="grid grid-cols-3 gap-1.5 text-center sm:grid-cols-6">
                {ATTENDANCE_STATUSES.map((k) => {
                  const m = ATTENDANCE_STATUS_META[k];
                  return (
                    <div key={k} className={`rounded-lg border px-1.5 py-1.5 text-xs ${m.cls}`}>
                      <span className="block text-[10px] opacity-80">{m.short}</span>
                      <span className="text-sm font-bold tabular-nums">{attSummary[k]}</span>
                    </div>
                  );
                })}
              </div>

              {/* Mobile View: Thumb-friendly cards with 3x2 grid (all 6 buttons 100% visible, zero scroll) */}
              <div className="space-y-2 md:hidden">
                {students.map((s, idx) => {
                  const st = attDrafts[s.studentId] ?? "PRESENT";
                  const pct = s.attTotal > 0 ? Math.round((s.attPresent / s.attTotal) * 100) : null;
                  return (
                    <div
                      key={s.studentId}
                      className="rounded-xl border border-zinc-200 bg-white p-3 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-bold tabular-nums text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            {s.number ?? idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{s.fullName}</p>
                            <p className="font-mono text-[11px] text-zinc-500">{s.studentCode}</p>
                          </div>
                        </div>
                        {pct !== null && (
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                              pct < 80
                                ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                                : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                            }`}
                          >
                            {pct}%
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {ATTENDANCE_STATUSES.map((k) => {
                          const m = ATTENDANCE_STATUS_META[k];
                          const active = st === k;
                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() => setAttDrafts((prev) => ({ ...prev, [s.studentId]: k }))}
                              className={`rounded-lg border py-2 text-center text-xs font-semibold transition active:scale-95 ${
                                active
                                  ? `${m.cls} ring-1 ring-current`
                                  : "border-zinc-200 bg-zinc-50/70 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-zinc-400"
                              }`}
                            >
                              {m.short}
                            </button>
                          );
                        })}
                      </div>
                      {st === "ACTIVITY" && (
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          {ACTIVITY_QUICK_TAGS.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => setAttNotes((prev) => ({ ...prev, [s.studentId]: tag }))}
                              className={`rounded-full border px-2 py-0.5 text-[10px] ${
                                attNotes[s.studentId] === tag
                                  ? "border-cyan-500 bg-cyan-100 font-semibold text-cyan-900 dark:bg-cyan-950 dark:text-cyan-200"
                                  : "border-zinc-200 text-zinc-500 dark:border-zinc-700"
                              }`}
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop View: Compact single-line table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
                    <tr>
                      <th className="w-12 px-2 py-2 text-center">เลขที่</th>
                      <th className="w-24 px-2 py-2">รหัส</th>
                      <th className="px-2 py-2">ชื่อ–นามสกุล</th>
                      <th className="px-2 py-2">สถานะวันนี้</th>
                      <th className="w-32 px-2 py-2 text-right">เข้าเรียนสะสม</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {students.map((s, idx) => {
                      const st = attDrafts[s.studentId] ?? "PRESENT";
                      const pct = s.attTotal > 0 ? Math.round((s.attPresent / s.attTotal) * 100) : null;
                      return (
                        <tr key={s.studentId} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                          <td className="px-2 py-2 text-center tabular-nums text-zinc-500">{s.number ?? idx + 1}</td>
                          <td className="px-2 py-2 font-mono text-xs text-zinc-600 dark:text-zinc-400">{s.studentCode}</td>
                          <td className="px-2 py-2 font-medium">{s.fullName}</td>
                          <td className="px-2 py-2">
                            <div className="flex flex-nowrap gap-1">
                              {ATTENDANCE_STATUSES.map((k) => {
                                const m = ATTENDANCE_STATUS_META[k];
                                const active = st === k;
                                return (
                                  <button
                                    key={k}
                                    type="button"
                                    onClick={() => setAttDrafts((prev) => ({ ...prev, [s.studentId]: k }))}
                                    className={`whitespace-nowrap rounded-md border px-2 py-1 text-xs font-medium transition ${
                                      active
                                        ? `${m.cls} ring-1 ring-current`
                                        : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                                    }`}
                                  >
                                    {m.short}
                                  </button>
                                );
                              })}
                            </div>
                            {st === "ACTIVITY" && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                {ACTIVITY_QUICK_TAGS.map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => setAttNotes((prev) => ({ ...prev, [s.studentId]: tag }))}
                                    className={`rounded-full border px-2 py-0.5 text-[10px] ${
                                      attNotes[s.studentId] === tag
                                        ? "border-cyan-500 bg-cyan-100 font-semibold text-cyan-900 dark:bg-cyan-950 dark:text-cyan-200"
                                        : "border-zinc-200 text-zinc-500 dark:border-zinc-700"
                                    }`}
                                  >
                                    {tag}
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-2 py-2 text-right tabular-nums text-xs">
                            {pct !== null ? (
                              <span className={pct < 80 ? "font-bold text-red-600 dark:text-red-400" : "text-zinc-600 dark:text-zinc-400"}>
                                {s.attPresent}/{s.attTotal} ({pct}%)
                              </span>
                            ) : (
                              <span className="text-zinc-400">ยังไม่มีประวัติ</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Sticky Save Bar (thumb-friendly on mobile) */}
              <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-zinc-200 bg-white/95 py-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
                <button
                  disabled={savingAtt}
                  className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 sm:w-auto sm:py-2"
                >
                  {savingAtt ? "กำลังบันทึกเช็คชื่อ…" : "บันทึกเช็คชื่อวันนี้"}
                </button>
                <DraftStatus dirtyCount={attDirty} online={attBackup.online} unit="คน" />
                {attState.ok && <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">✓ {attState.ok}</span>}
                {attState.error && <span className="text-sm font-medium text-red-600 dark:text-red-400">{attState.error}</span>}
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
