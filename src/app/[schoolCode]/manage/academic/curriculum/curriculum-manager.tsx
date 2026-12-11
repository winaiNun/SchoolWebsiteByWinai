"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import {
  assignHomeroomTeacherToClassroomAction,
  autoGenerateOfferingsAction,
  bulkDeleteSubjectsAction,
  deleteAcademicProgramAction,
  deleteCourseOfferingAction,
  deleteSubjectAction,
  importObecTemplateAction,
  saveAcademicProgramAction,
  saveCourseOfferingAction,
  saveSubjectAction,
  toggleSubjectActiveAction,
  type ActionState,
} from "../actions";
import {
  CREDIT_UNITS,
  EDUCATION_STAGES,
  EDUCATION_STAGE_KEYS,
  getBlockPatternPresets,
  GRADING_CYCLES,
  PREFERRED_TIMES,
  SUBJECT_GROUPS,
  SUBJECT_GROUP_KEYS,
  SUBJECT_KINDS,
  TERM_NUMBER_LABELS,
  type EducationStageKey,
  type PreferredTimeKey,
  type SubjectGroupKey,
  type SubjectKindKey,
} from "@/core/academic/meta";
import { OBEC_CURRICULUM_TEMPLATES } from "@/core/academic/obec-templates";
import { GRADUATION_CRITERIA_GUIDE } from "@/core/academic/graduation-guide";
import { SUBJECT_CODE_DIGITS, SUBJECT_CODE_PREFIXES } from "@/core/academic/subject-code-guide";
import { GRADE_KEYS, GRADE_LEVELS, gradeLabel } from "@/core/students/grades";
import { submitWithoutReset } from "@/lib/form-submit";
import { ConfirmButton } from "@/components/confirm-button";
import { AppIcon } from "@/components/icons/registry";
import { btn } from "@/components/backoffice/styles";

const input =
  "rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-2xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

const STAGE_STYLE: Record<string, string> = {
  EARLY_CHILDHOOD: "border-l-4 border-l-pink-500",
  PRIMARY: "border-l-4 border-l-sky-500",
  LOWER_SECONDARY: "border-l-4 border-l-indigo-500",
  UPPER_SECONDARY: "border-l-4 border-l-violet-500",
  OTHER: "border-l-4 border-l-amber-500",
};

type ProgramItem = {
  id: string;
  code: string;
  name: string;
  stage: string;
  gradingCycle: string;
  creditUnit: string;
  description: string;
  subjectCount: number;
};

type SubjectItem = {
  id: string;
  programId: string;
  code: string;
  nameTh: string;
  nameEn: string;
  subjectGroup: string;
  kind: string;
  gradeLevel: string;
  credits: number | null;
  hoursPerYear: number | null;
  hoursPerWeek: number;
  blockSize: number;
  blockPattern: string;
  preferredTime: string;
  description: string;
  active: boolean;
  usageCount: number;
};

type YearItem = { id: string; year: number; isCurrent: boolean };
type ClassroomItem = { id: string; yearId: string; grade: string; room: number; label: string };
type TeacherItem = { id: string; name: string; position: string };
type OfferingItem = {
  id: string;
  yearId: string;
  termNumber: number;
  classroomId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  subjectGroup: string;
  teacherId: string;
  teacherName: string;
  roomId: string;
  roomName: string;
  roomPool: string;
  periodsPerWeek: number;
};
type RoomItem = {
  id: string;
  code: string;
  name: string;
  building: string;
  roomType: string;
  subjectGroup: string;
  ownerStaffName: string;
  shared: boolean;
};

export function CurriculumManager({
  schoolCode,
  programs,
  subjects,
  years,
  classrooms,
  teachers,
  offerings,
  rooms,
}: {
  schoolCode: string;
  programs: ProgramItem[];
  subjects: SubjectItem[];
  years: YearItem[];
  classrooms: ClassroomItem[];
  teachers: TeacherItem[];
  offerings: OfferingItem[];
  rooms: RoomItem[];
}) {
  const [tab, setTab] = useState<"programs" | "subjects" | "offerings">("programs");
  const [showWorkflowGuide, setShowWorkflowGuide] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showCodeGuideModal, setShowCodeGuideModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectItem | null>(null);
  const [editGradeLevel, setEditGradeLevel] = useState<string>("P1");
  const [editCredits, setEditCredits] = useState<string>("");
  const [editHoursPerYear, setEditHoursPerYear] = useState<string>("");
  const [editHoursPerWeek, setEditHoursPerWeek] = useState<number>(2);
  const [editBlockPattern, setEditBlockPattern] = useState<string>("");
  const [editSyncObec, setEditSyncObec] = useState<boolean>(true);

  const [newGradeLevel, setNewGradeLevel] = useState<string>("P1");
  const [newCredits, setNewCredits] = useState<string>("");
  const [newHoursPerYear, setNewHoursPerYear] = useState<string>("80");
  const [newHoursPerWeek, setNewHoursPerWeek] = useState<number>(2);
  const [newBlockPattern, setNewBlockPattern] = useState<string>("");
  const [newSyncObec, setNewSyncObec] = useState<boolean>(true);

  const isSecondaryGrade = (g: string) => /^M[1-6]$/.test(g);

  function openEditSubject(s: SubjectItem) {
    setEditingSubject(s);
    setEditGradeLevel(s.gradeLevel);
    setEditCredits(s.credits !== null ? String(s.credits) : "");
    setEditHoursPerYear(s.hoursPerYear !== null ? String(s.hoursPerYear) : "");
    setEditHoursPerWeek(s.hoursPerWeek);
    setEditBlockPattern(s.blockPattern);
    // Auto-enable sync if existing values match OBEC ratio (or if secondary without custom mismatch)
    const sec = isSecondaryGrade(s.gradeLevel);
    const matchesObec = sec
      ? s.credits === null || Math.round(s.credits * 2) === s.hoursPerWeek
      : s.hoursPerYear === null || Math.round(s.hoursPerYear / 40) === s.hoursPerWeek;
    setEditSyncObec(matchesObec);
  }

  function handleSyncChange(
    mode: "new" | "edit",
    field: "grade" | "credits" | "hours" | "periods",
    raw: string,
  ) {
    const sync = mode === "new" ? newSyncObec : editSyncObec;
    const curGrade = field === "grade" ? raw : mode === "new" ? newGradeLevel : editGradeLevel;
    const sec = isSecondaryGrade(curGrade);

    const setGrade = mode === "new" ? setNewGradeLevel : setEditGradeLevel;
    const setCred = mode === "new" ? setNewCredits : setEditCredits;
    const setHrs = mode === "new" ? setNewHoursPerYear : setEditHoursPerYear;
    const setPer = mode === "new" ? setNewHoursPerWeek : setEditHoursPerWeek;
    const setPat = mode === "new" ? setNewBlockPattern : setEditBlockPattern;
    const curPer = mode === "new" ? newHoursPerWeek : editHoursPerWeek;

    if (field === "grade") {
      setGrade(raw);
      if (sync) {
        if (sec) {
          setCred(String(curPer / 2));
          setHrs(String(curPer * 20));
        } else {
          setCred("");
          setHrs(String(curPer * 40));
        }
      }
      return;
    }

    if (field === "credits") {
      setCred(raw);
      if (!sync) return;
      const c = Number.parseFloat(raw);
      if (Number.isFinite(c) && c > 0) {
        const p = Math.max(1, Math.min(20, Math.round(c * 2)));
        setPer(p);
        setHrs(String(Math.round(c * 40)));
        setPat("");
      }
      return;
    }

    if (field === "hours") {
      setHrs(raw);
      if (!sync) return;
      const h = Number.parseInt(raw, 10);
      if (Number.isFinite(h) && h > 0) {
        const divisor = sec ? 20 : 40;
        const p = Math.max(1, Math.min(20, Math.round(h / divisor)));
        setPer(p);
        if (sec) setCred(String(Math.round((h / 40) * 2) / 2));
        setPat("");
      }
      return;
    }

    // field === "periods"
    const p = Math.max(1, Math.min(20, Number.parseInt(raw, 10) || 1));
    setPer(p);
    setPat("");
    if (!sync) return;
    if (sec) {
      setCred(String(p / 2));
      setHrs(String(p * 20));
    } else {
      setHrs(String(p * 40));
    }
  }

  const [importState, importAction, importPending] = useActionState<ActionState, FormData>(importObecTemplateAction, {});
  const [progState, progAction, progPending] = useActionState<ActionState, FormData>(saveAcademicProgramAction, {});
  const [subjState, subjAction, subjPending] = useActionState<ActionState, FormData>(saveSubjectAction, {});
  const [bulkDelState, bulkDelAction, bulkDelPending] = useActionState<ActionState, FormData>(bulkDeleteSubjectsAction, {});
  const [offState, offAction, offPending] = useActionState<ActionState, FormData>(saveCourseOfferingAction, {});
  const [autoState, autoAction, autoPending] = useActionState<ActionState, FormData>(autoGenerateOfferingsAction, {});
  const [homeroomState, homeroomAction, homeroomPending] = useActionState<ActionState, FormData>(
    assignHomeroomTeacherToClassroomAction,
    {},
  );

  const [progStage, setProgStage] = useState<EducationStageKey>("PRIMARY");

  const [filterGrade, setFilterGrade] = useState<string>("ALL");
  const [filterGroup, setFilterGroup] = useState<string>("ALL");
  const [searchSubject, setSearchSubject] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteStage, setBulkDeleteStage] = useState<string>("PRIMARY");

  const filteredSubjects = useMemo(() => {
    const q = searchSubject.trim().toLowerCase();
    return subjects.filter((s) => {
      if (filterGrade !== "ALL" && s.gradeLevel !== filterGrade) return false;
      if (filterGroup !== "ALL" && s.subjectGroup !== filterGroup) return false;
      if (q && !s.code.toLowerCase().includes(q) && !s.nameTh.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [subjects, filterGrade, filterGroup, searchSubject]);

  const validSelectedIds = useMemo(() => {
    const existing = new Set(subjects.map((s) => s.id));
    return selectedIds.filter((id) => existing.has(id));
  }, [selectedIds, subjects]);

  const allFilteredSelected =
    filteredSubjects.length > 0 && filteredSubjects.every((s) => validSelectedIds.includes(s.id));

  function toggleSelectAllFiltered() {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredSubjects.map((s) => s.id));
      setSelectedIds(validSelectedIds.filter((id) => !filteredSet.has(id)));
    } else {
      setSelectedIds(Array.from(new Set([...validSelectedIds, ...filteredSubjects.map((s) => s.id)])));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds(validSelectedIds.includes(id) ? validSelectedIds.filter((x) => x !== id) : [...validSelectedIds, id]);
  }

  const [selectedYearId, setSelectedYearId] = useState<string>(years[0]?.id ?? "");
  const [selectedTerm, setSelectedTerm] = useState<number>(1);
  const yearClassrooms = useMemo(() => classrooms.filter((c) => c.yearId === selectedYearId), [classrooms, selectedYearId]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(yearClassrooms[0]?.id ?? "");
  const effectiveClassroom = yearClassrooms.find((c) => c.id === selectedClassroomId) ?? yearClassrooms[0] ?? null;
  const effectiveClassroomId = effectiveClassroom?.id ?? "";
  const isSecondaryRoom = Boolean(effectiveClassroom && effectiveClassroom.grade.startsWith("M"));

  const distinctBuildings = useMemo(
    () => Array.from(new Set(rooms.map((r) => r.building).filter(Boolean))),
    [rooms],
  );
  const distinctRoomGroups = useMemo(
    () => Array.from(new Set(rooms.map((r) => r.subjectGroup).filter(Boolean))),
    [rooms],
  );

  const currentOfferings = useMemo(
    () =>
      offerings.filter(
        (o) => o.yearId === selectedYearId && o.termNumber === selectedTerm && o.classroomId === effectiveClassroomId,
      ),
    [offerings, selectedYearId, selectedTerm, effectiveClassroomId],
  );

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Tabs + Graduation Guide Popup Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-3 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "programs", label: "1. แผนการเรียน / นำเข้า สพฐ.", count: programs.length },
              { id: "subjects", label: "2. คลังรายวิชา", count: subjects.length },
              { id: "offerings", label: "3. เปิดสอนรายห้อง & ครู", count: offerings.length },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={
                tab === t.id
                  ? "inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs"
                  : "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }
            >
              <span>{t.label}</span>
              <span
                className={
                  tab === t.id
                    ? "rounded-full bg-white/20 px-2 py-0.5 text-xs"
                    : "rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                }
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowWorkflowGuide(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
          >
            📖 คู่มือขั้นตอนการใช้งาน
          </button>
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-950/70"
          >
            <AppIcon name="library" className="h-4 w-4" />
            คู่มือเกณฑ์การจบแต่ละช่วงชั้น (สพฐ. 2551 &amp; 2568)
          </button>
        </div>
      </div>

      {/* Responsive Workflow Guide Popup Modal (Curriculum) */}
      {showWorkflowGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-6"
          onClick={() => setShowWorkflowGuide(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-bold text-zinc-900 sm:text-lg dark:text-zinc-100">
                  คู่มือขั้นตอนการใช้งาน — งานหลักสูตรและรายวิชา
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  เตรียมข้อมูลหลักสูตร รายวิชา และครูผู้สอนให้ครบก่อนเริ่มจัดตารางเรียน–ตารางสอน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWorkflowGuide(false)}
                className="rounded-lg px-2.5 py-1 text-sm font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                ปิด ✕
              </button>
            </div>
            <ol className="mt-4 space-y-3 text-xs leading-relaxed text-zinc-700 sm:text-sm dark:text-zinc-300">
              <li className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                <b className="text-indigo-700 dark:text-indigo-400">ขั้นที่ 1 — นำเข้าหลักสูตร สพฐ. (แท็บ แผนการเรียน):</b> กดนำเข้า 1 คลิก (รองรับทั้งหลักสูตร 2551/2560 และประถมฐานสมรรถนะ 2568) หรือสร้างแผนการเรียนเฉพาะทางเพิ่มเองได้
              </li>
              <li className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                <b className="text-indigo-700 dark:text-indigo-400">ขั้นที่ 2 — ตรวจคลังรายวิชา &amp; ตั้งเงื่อนไขคาบ (แท็บ คลังรายวิชา):</b> ปรับหน่วยกิต/ชั่วโมง/คาบ (มีสวิตช์คำนวณอัตโนมัติตามเกณฑ์ สพฐ.) และเลือก <b>รูปแบบแบ่งคาบ</b> เช่น <code className="font-mono">2+2</code> (คู่ 2 วันคนละวัน), <code className="font-mono">3+1</code>, <code className="font-mono">4</code> คาบติด, หรือ <code className="font-mono">1+1+1+1</code> รวมถึงช่วงเวลา (เช้า/บ่าย)
              </li>
              <li className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                <b className="text-indigo-700 dark:text-indigo-400">ขั้นที่ 3 — เปิดสอนรายห้องและมอบหมายครู (แท็บ เปิดสอนรายห้อง):</b> เลือกปีการศึกษา/ภาคเรียน/ห้องเรียน แล้วกด <b>ดึงรายวิชาประจำชั้นเข้าห้องนี้ (1 คลิก)</b>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-zinc-600 dark:text-zinc-400">
                  <li><b>โรงเรียนประถม/ปฐมวัย:</b> ใช้กล่อง <b>กำหนดครูประจำชั้นสอนทั้งห้อง (1 คลิก)</b> แล้วค่อยสลับครูเฉพาะวิชาพิเศษ (เช่น อังกฤษ/พละ/คอมพ์)</li>
                  <li><b>โรงเรียนมัธยม (เดินเรียน):</b> ระบุครูผู้สอนและห้องเรียน/ห้องปฏิบัติการให้ครบเพื่อให้ระบบตรวจชนแม่นยำ 100%</li>
                </ul>
              </li>
              <li className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                <b>ขั้นต่อไป:</b> เมื่อมอบหมายครูครบแล้ว กดปุ่ม <b>ไปจัดตารางเรียน–ตารางสอน →</b> ด้านขวาบนเพื่อเริ่มจัดตารางอัตโนมัติและพิมพ์ A4 ได้ทันที
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* Graduation Criteria Popup Modal */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  คู่มือเกณฑ์การจบการศึกษาแต่ละช่วงชั้น (สพฐ.)
                </h2>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  เกณฑ์ด้านล่างคือเกณฑ์ขั้นต่ำตามหลักสูตรแกนกลาง สพฐ. — งานหลักสูตรของแต่ละโรงเรียนสามารถกำหนดรายวิชาเพิ่มเติมและหน่วยกิตสูงกว่าขั้นต่ำได้ตามหลักสูตรสถานศึกษา
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg px-2.5 py-1 text-sm font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                ปิด ✕
              </button>
            </div>
            <div className="mt-4 space-y-4">
              {GRADUATION_CRITERIA_GUIDE.map((sec) => (
                <div key={sec.id} className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-zinc-900 dark:text-zinc-100">{sec.stage}</h3>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sec.badgeColor}`}>
                      {sec.standard}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">{sec.summary}</p>
                  <ul className="mt-2.5 list-disc space-y-1 pl-5 text-xs text-zinc-700 dark:text-zinc-300">
                    {sec.criteria.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                  <p className="mt-2.5 rounded-lg bg-white px-3 py-2 text-[11px] text-indigo-700 dark:bg-zinc-900 dark:text-indigo-300">
                    <b>บทบาทงานหลักสูตรโรงเรียน:</b> {sec.schoolCustomization}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit Subject Popup Modal */}
      {editingSubject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setEditingSubject(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <h2 className="text-base font-bold">แก้ไขรายวิชา: {editingSubject.code}</h2>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="rounded-lg px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                ปิด ✕
              </button>
            </div>
            <form
              onSubmit={submitWithoutReset(subjAction)}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <input type="hidden" name="schoolCode" value={schoolCode} />
              <input type="hidden" name="id" value={editingSubject.id} />
              <label className="flex flex-col gap-1 text-sm">
                <span>รหัสวิชา</span>
                <input name="code" required defaultValue={editingSubject.code} className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>ระดับชั้น</span>
                <select
                  name="gradeLevel"
                  value={editGradeLevel}
                  onChange={(e) => handleSyncChange("edit", "grade", e.target.value)}
                  className={input}
                >
                  {GRADE_KEYS.map((g) => (
                    <option key={g} value={g}>
                      {GRADE_LEVELS[g].label} ({GRADE_LEVELS[g].full})
                    </option>
                  ))}
                  <option value="ALL">ใช้ได้ทุกระดับชั้น</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                <span>ชื่อวิชาภาษาไทย</span>
                <input name="nameTh" required defaultValue={editingSubject.nameTh} className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>กลุ่มสาระการเรียนรู้</span>
                <select name="subjectGroup" defaultValue={editingSubject.subjectGroup} className={input}>
                  {SUBJECT_GROUP_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {SUBJECT_GROUPS[k].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>ประเภทวิชา</span>
                <select name="kind" defaultValue={editingSubject.kind} className={input}>
                  {(Object.keys(SUBJECT_KINDS) as SubjectKindKey[]).map((k) => (
                    <option key={k} value={k}>
                      {SUBJECT_KINDS[k]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-indigo-800 dark:text-indigo-300">
                  <input
                    type="checkbox"
                    checked={editSyncObec}
                    onChange={(e) => setEditSyncObec(e.target.checked)}
                  />
                  <span>
                    คำนวณหน่วยกิต–ชั่วโมง–คาบ/สัปดาห์ สัมพันธ์อัตโนมัติตามเกณฑ์ สพฐ.{" "}
                    <span className="font-normal text-zinc-500 dark:text-zinc-400">
                      (มัธยม 0.5 นก. = 20 ชม. = 1 คาบ · ประถม 40 ชม./ปี = 1 คาบ — เอาออกเพื่อกรอกเองอิสระ)
                    </span>
                  </span>
                </label>
              </div>
              <label className="flex flex-col gap-1 text-sm">
                <span>หน่วยกิต (มัธยม)</span>
                <input
                  name="credits"
                  type="number"
                  step="0.5"
                  min="0"
                  max="10"
                  value={editCredits}
                  onChange={(e) => handleSyncChange("edit", "credits", e.target.value)}
                  className={input}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-sm">
                  <span>{isSecondaryGrade(editGradeLevel) ? "ชม./ภาค" : "ชม./ปี"}</span>
                  <input
                    name="hoursPerYear"
                    type="number"
                    min="0"
                    value={editHoursPerYear}
                    onChange={(e) => handleSyncChange("edit", "hours", e.target.value)}
                    className={input}
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span>คาบ/สัปดาห์</span>
                  <input
                    name="hoursPerWeek"
                    type="number"
                    min="1"
                    max="20"
                    value={editHoursPerWeek}
                    onChange={(e) => handleSyncChange("edit", "periods", e.target.value)}
                    className={input}
                  />
                </label>
              </div>
              <div className="space-y-1.5 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 sm:col-span-2 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-indigo-950 dark:text-indigo-200">
                    รูปแบบแบ่งคาบ/สัปดาห์ (1 ก้อนต่อ 1 วัน ไม่ข้ามพักเที่ยง)
                  </span>
                  <input
                    name="blockPattern"
                    value={editBlockPattern}
                    onChange={(e) => setEditBlockPattern(e.target.value)}
                    placeholder="เช่น 2+2, 3+1, 4 (เว้นว่าง=อัตโนมัติ)"
                    className={`${input} w-44 py-1 text-xs font-mono`}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditBlockPattern("")}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      editBlockPattern === ""
                        ? "border-indigo-500 bg-indigo-600 text-white"
                        : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    อัตโนมัติ
                  </button>
                  {getBlockPatternPresets(editHoursPerWeek).map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setEditBlockPattern(p.value)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        editBlockPattern === p.value
                          ? "border-indigo-500 bg-indigo-600 text-white"
                          : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex flex-col gap-1 text-sm">
                <span>ช่วงเวลาที่เหมาะสำหรับจัดตาราง</span>
                <select name="preferredTime" defaultValue={editingSubject.preferredTime} className={input}>
                  {(Object.keys(PREFERRED_TIMES) as PreferredTimeKey[]).map((k) => (
                    <option key={k} value={k}>
                      {PREFERRED_TIMES[k]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>สังกัดแผนการเรียน</span>
                <select name="programId" defaultValue={editingSubject.programId} className={input}>
                  <option value="">— ใช้ได้ทุกแผนในระดับนั้น —</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </option>
                  ))}
                </select>
              </label>
              {(editingSubject.kind === "ACTIVITY" || editingSubject.subjectGroup === "ACTIVITY") && (
                <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-900 sm:col-span-2 dark:border-teal-900/50 dark:bg-teal-950/30 dark:text-teal-200">
                  <b>คำแนะนำกิจกรรมพัฒนาผู้เรียน (ลูกเสือ/ชุมนุม/แนะแนว):</b> หากต้องการให้เรียนพร้อมกันทั้งระดับในวันและคาบเดียวกัน ให้ไปที่หน้า{" "}
                  <b>จัดตารางเรียน–ตารางสอน → ปุ่ม + ฟิกคาบกิจกรรม</b> แล้วเลือกรหัสวิชา <b>{editingSubject.code}</b> เพื่อล็อกเวลาพร้อมกันทั้งระดับได้เลย
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2 sm:col-span-2">
                <button type="button" onClick={() => setEditingSubject(null)} className={btn("secondary", "sm")}>
                  ยกเลิก
                </button>
                <button disabled={subjPending} className={btn("primary", "sm")}>
                  {subjPending ? "กำลังบันทึก…" : "บันทึกการแก้ไข"}
                </button>
              </div>
              {subjState.error && <p className="text-sm text-red-600 sm:col-span-2 dark:text-red-400">{subjState.error}</p>}
              {subjState.ok && <p className="text-sm text-emerald-700 sm:col-span-2 dark:text-emerald-400">{subjState.ok}</p>}
            </form>
          </div>
        </div>
      )}

      {/* Subject Code 6-Digit Guide Popup Modal */}
      {showCodeGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowCodeGuideModal(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  คู่มือการตั้งรหัสวิชา 6 หลัก (มาตรฐาน สพฐ. / SGS)
                </h2>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  ตัวอย่าง: <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">ท21101</span> = ภาษาไทย (ท) · ม.ต้น (2) · ม.1 (1) · พื้นฐาน (1) · วิชาลำดับที่ 01 (ภาค 1)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCodeGuideModal(false)}
                className="rounded-lg px-2.5 py-1 text-sm font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                ปิด ✕
              </button>
            </div>

            <div className="mt-4 space-y-5">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">1. โครงสร้างรหัส 6 หลัก</h3>
                <div className="mt-2 divide-y divide-zinc-200 rounded-xl border border-zinc-200 text-xs dark:divide-zinc-800 dark:border-zinc-800">
                  {SUBJECT_CODE_DIGITS.map((d) => (
                    <div key={d.pos} className="grid gap-1 px-3.5 py-2.5 sm:grid-cols-3">
                      <div className="font-semibold text-indigo-700 dark:text-indigo-400">{d.pos}</div>
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">{d.meaning}</div>
                      <div className="text-zinc-600 dark:text-zinc-400">{d.detail}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">2. ตัวอักษรย่อกลุ่มสาระการเรียนรู้</h3>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {SUBJECT_CODE_PREFIXES.map((p) => (
                    <div
                      key={p.code}
                      className="flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/60 p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/50"
                    >
                      <span className="inline-flex min-w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 px-2 py-1 font-mono font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                        {p.code}
                      </span>
                      <div>
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">{p.group}</div>
                        <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">{p.example}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: Programs & OBEC 1-Click Import */}
      {tab === "programs" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/50 p-5 shadow-2xs dark:border-indigo-900/50 dark:from-indigo-950/30 dark:via-zinc-900 dark:to-sky-950/20">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-indigo-950 dark:text-indigo-200">
                  นำเข้าโครงสร้างหลักสูตรมาตรฐาน สพฐ. (1 คลิก)
                </h2>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  รองรับทั้ง <b>หลักสูตรแกนกลาง 2551/2560</b> และ <b>หลักสูตรประถมศึกษาฐานสมรรถนะ พ.ศ. 2568</b> — นำเข้าหลายระดับพร้อมกันในโรงเรียนเดียวได้โดยไม่ทับรหัสวิชาเดิม
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {OBEC_CURRICULUM_TEMPLATES.map((tpl) => {
                const isNew68 = tpl.key.startsWith("PRIMARY_2568");
                return (
                  <div
                    key={tpl.key}
                    className={`flex flex-col justify-between gap-3 rounded-xl border bg-white p-4 shadow-2xs transition hover:shadow-sm dark:bg-zinc-900 ${
                      isNew68
                        ? "border-emerald-300 dark:border-emerald-800/80"
                        : "border-zinc-200 dark:border-zinc-800"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">{tpl.title}</div>
                        {tpl.badge && (
                          <span
                            className={
                              isNew68
                                ? "shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-950 dark:text-sky-300"
                            }
                          >
                            {tpl.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{tpl.subtitle}</p>
                    </div>
                    <form action={importAction}>
                      <input type="hidden" name="schoolCode" value={schoolCode} />
                      <input type="hidden" name="templateKey" value={tpl.key} />
                      <button
                        disabled={importPending}
                        className={
                          isNew68
                            ? "inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            : "inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        }
                      >
                        {importPending ? "กำลังนำเข้า…" : "+ นำเข้าชุดหลักสูตรนี้"}
                      </button>
                    </form>
                  </div>
                );
              })}
            </div>
            {importState.error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{importState.error}</p>}
            {importState.ok && <p className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">{importState.ok}</p>}
          </section>

          {/* Add custom program */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-base font-bold">สร้างแผนการเรียน / หลักสูตรสถานศึกษาเพิ่มเติมเอง</h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              เช่น ม.ปลาย วิทย์–คณิต, ศิลป์–ภาษา, ห้องเรียนพิเศษ MEP, ปวช. หรือ กศน.
            </p>
            <form action={progAction} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input type="hidden" name="schoolCode" value={schoolCode} />
              <label className="flex flex-col gap-1 text-sm">
                <span>รหัสหลักสูตร/แผน</span>
                <input name="code" required placeholder="เช่น USEC-SCI" className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                <span>ชื่อหลักสูตร / แผนการเรียน</span>
                <input name="name" required placeholder="เช่น มัธยมปลาย แผนการเรียนวิทยาศาสตร์–คณิตศาสตร์" className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>ระดับการศึกษา</span>
                <select
                  name="stage"
                  value={progStage}
                  onChange={(e) => setProgStage(e.target.value as EducationStageKey)}
                  className={input}
                >
                  {EDUCATION_STAGE_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {EDUCATION_STAGES[k].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>รอบการตัดสินผล</span>
                <select
                  name="gradingCycle"
                  key={`cycle-${progStage}`}
                  defaultValue={EDUCATION_STAGES[progStage].defaultCycle}
                  className={input}
                >
                  {(Object.keys(GRADING_CYCLES) as Array<keyof typeof GRADING_CYCLES>).map((k) => (
                    <option key={k} value={k}>
                      {GRADING_CYCLES[k]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>หน่วยนับเวลาเรียน</span>
                <select
                  name="creditUnit"
                  key={`unit-${progStage}`}
                  defaultValue={EDUCATION_STAGES[progStage].defaultUnit}
                  className={input}
                >
                  {(Object.keys(CREDIT_UNITS) as Array<keyof typeof CREDIT_UNITS>).map((k) => (
                    <option key={k} value={k}>
                      {CREDIT_UNITS[k]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2 lg:col-span-3">
                <span>คำอธิบายสั้น ๆ</span>
                <input name="description" placeholder="รายละเอียดแผนการเรียนหรือจุดเน้น" className={input} />
              </label>
              <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-3">
                <button disabled={progPending} className={btn("primary", "sm")}>
                  {progPending ? "กำลังบันทึก…" : "+ เพิ่มแผนการเรียน"}
                </button>
                {progState.error && <p className="text-sm text-red-600 dark:text-red-400">{progState.error}</p>}
                {progState.ok && <p className="text-sm text-emerald-700 dark:text-emerald-400">{progState.ok}</p>}
              </div>
            </form>
          </section>

          {/* Existing programs list */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-base font-bold">หลักสูตรและแผนการเรียนทั้งหมด ({programs.length})</h2>
            {programs.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                ยังไม่มีหลักสูตร กดนำเข้าหลักสูตรมาตรฐาน สพฐ. ด้านบนเพื่อเริ่มต้นได้เลย
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {programs.map((p) => (
                  <div
                    key={p.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/40 px-4 py-3.5 text-sm dark:border-zinc-800 dark:bg-zinc-950/40 ${
                      STAGE_STYLE[p.stage] ?? ""
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-indigo-100 px-2 py-0.5 font-mono text-xs font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                          {p.code}
                        </span>
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">{p.name}</span>
                        <span className="rounded-full bg-zinc-200/80 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {p.subjectCount} วิชา
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        <span>{EDUCATION_STAGES[p.stage as EducationStageKey]?.label ?? p.stage}</span>
                        <span>·</span>
                        <span>{GRADING_CYCLES[p.gradingCycle as keyof typeof GRADING_CYCLES] ?? p.gradingCycle}</span>
                        <span>·</span>
                        <span>{CREDIT_UNITS[p.creditUnit as keyof typeof CREDIT_UNITS] ?? p.creditUnit}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {p.subjectCount > 0 && (
                        <form action={deleteAcademicProgramAction}>
                          <input type="hidden" name="schoolCode" value={schoolCode} />
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="deleteSubjects" value="true" />
                          <ConfirmButton
                            message={`ลบแผน "${p.name}" พร้อมรายวิชาทั้งหมด?`}
                            detail={`ระบบจะลบทั้งแผนการเรียนและรายวิชาในแผนนี้จำนวน ${p.subjectCount} วิชา`}
                            confirmText="ยืนยันลบทั้งหมด"
                            className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                          >
                            ลบแผน + รายวิชา ({p.subjectCount})
                          </ConfirmButton>
                        </form>
                      )}
                      <form action={deleteAcademicProgramAction}>
                        <input type="hidden" name="schoolCode" value={schoolCode} />
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="deleteSubjects" value="false" />
                        <ConfirmButton
                          tone="warning"
                          message={`ลบเฉพาะแผน "${p.name}"?`}
                          detail="รายวิชาในคลังจะยังคงอยู่เหมือนเดิม"
                          confirmText="ลบเฉพาะแผน"
                          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                        >
                          ลบเฉพาะแผน
                        </ConfirmButton>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Subject Catalog */}
      {tab === "subjects" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">เพิ่มรายวิชาใหม่</h2>
              <button
                type="button"
                onClick={() => setShowCodeGuideModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300"
              >
                <AppIcon name="document" className="h-3.5 w-3.5" />
                วิธีตั้งรหัสวิชา &amp; ตัวย่อกลุ่มสาระ (สพฐ.)
              </button>
            </div>
            <form action={subjAction} className="mt-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input type="hidden" name="schoolCode" value={schoolCode} />
              <label className="flex flex-col gap-1 text-sm">
                <span>รหัสวิชา *</span>
                <input name="code" required placeholder="เช่น ว21201" className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm lg:col-span-2">
                <span>ชื่อวิชาภาษาไทย *</span>
                <input name="nameTh" required placeholder="เช่น การเขียนโปรแกรมเบื้องต้น" className={input} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>ระดับชั้น</span>
                <select
                  name="gradeLevel"
                  value={newGradeLevel}
                  onChange={(e) => handleSyncChange("new", "grade", e.target.value)}
                  className={input}
                >
                  {GRADE_KEYS.map((g) => (
                    <option key={g} value={g}>
                      {GRADE_LEVELS[g].label} ({GRADE_LEVELS[g].full})
                    </option>
                  ))}
                  <option value="ALL">ใช้ได้ทุกระดับชั้น</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>กลุ่มสาระการเรียนรู้</span>
                <select name="subjectGroup" defaultValue="THAI" className={input}>
                  {SUBJECT_GROUP_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {SUBJECT_GROUPS[k].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>ประเภทวิชา</span>
                <select name="kind" defaultValue="CORE" className={input}>
                  {(Object.keys(SUBJECT_KINDS) as SubjectKindKey[]).map((k) => (
                    <option key={k} value={k}>
                      {SUBJECT_KINDS[k]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>หน่วยกิต (มัธยม)</span>
                <input
                  name="credits"
                  type="number"
                  step="0.5"
                  min="0"
                  max="10"
                  value={newCredits}
                  onChange={(e) => handleSyncChange("new", "credits", e.target.value)}
                  placeholder="เช่น 1.5"
                  className={input}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-sm">
                  <span>{isSecondaryGrade(newGradeLevel) ? "ชม./ภาค" : "ชม./ปี"}</span>
                  <input
                    name="hoursPerYear"
                    type="number"
                    min="0"
                    value={newHoursPerYear}
                    onChange={(e) => handleSyncChange("new", "hours", e.target.value)}
                    placeholder="เช่น 80"
                    className={input}
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span>คาบ/สัปดาห์</span>
                  <input
                    name="hoursPerWeek"
                    type="number"
                    min="1"
                    max="20"
                    value={newHoursPerWeek}
                    onChange={(e) => handleSyncChange("new", "periods", e.target.value)}
                    className={input}
                  />
                </label>
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-indigo-800 dark:text-indigo-300">
                  <input
                    type="checkbox"
                    checked={newSyncObec}
                    onChange={(e) => setNewSyncObec(e.target.checked)}
                  />
                  <span>
                    คำนวณหน่วยกิต–ชั่วโมง–คาบ/สัปดาห์ สัมพันธ์อัตโนมัติตามเกณฑ์ สพฐ.{" "}
                    <span className="font-normal text-zinc-500 dark:text-zinc-400">
                      (มัธยม 0.5 นก. = 20 ชม. = 1 คาบ · ประถม 40 ชม./ปี = 1 คาบ — เอาออกเพื่อกรอกเองอิสระ)
                    </span>
                  </span>
                </label>
              </div>
              <div className="space-y-1.5 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 sm:col-span-2 lg:col-span-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-indigo-950 dark:text-indigo-200">
                    รูปแบบแบ่งคาบ/สัปดาห์ (เช่น 2+2 = คาบคู่ 2 วันคนละวัน, 3+1, 4 คาบติด)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      name="blockPattern"
                      value={newBlockPattern}
                      onChange={(e) => setNewBlockPattern(e.target.value)}
                      placeholder="เช่น 2+2, 3+1, 4"
                      className={`${input} w-40 py-1 text-xs font-mono`}
                    />
                    <select name="preferredTime" defaultValue="ANY" className={`${input} py-1 text-xs`}>
                      {(Object.keys(PREFERRED_TIMES) as PreferredTimeKey[]).map((k) => (
                        <option key={k} value={k}>
                          {PREFERRED_TIMES[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewBlockPattern("")}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      newBlockPattern === ""
                        ? "border-indigo-500 bg-indigo-600 text-white"
                        : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    อัตโนมัติ
                  </button>
                  {getBlockPatternPresets(newHoursPerWeek).map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setNewBlockPattern(p.value)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        newBlockPattern === p.value
                          ? "border-indigo-500 bg-indigo-600 text-white"
                          : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                <span>สังกัดแผนการเรียน (ไม่บังคับ)</span>
                <select name="programId" defaultValue="" className={input}>
                  <option value="">— ใช้ได้ทุกแผนในระดับนั้น —</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                <span>ชื่อภาษาอังกฤษ (ไม่บังคับ)</span>
                <input name="nameEn" placeholder="เช่น Basic Programming" className={input} />
              </label>
              <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
                <button disabled={subjPending} className={btn("primary", "sm")}>
                  {subjPending ? "กำลังบันทึก…" : "+ เพิ่มรายวิชา"}
                </button>
                {subjState.error && <p className="text-sm text-red-600 dark:text-red-400">{subjState.error}</p>}
                {subjState.ok && <p className="text-sm text-emerald-700 dark:text-emerald-400">{subjState.ok}</p>}
              </div>
            </form>
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold">คลังรายวิชา ({filteredSubjects.length} รายการ)</h2>
              <div className="flex flex-wrap gap-2">
                <input
                  value={searchSubject}
                  onChange={(e) => setSearchSubject(e.target.value)}
                  placeholder="ค้นหารหัสหรือชื่อวิชา…"
                  className={input}
                />
                <select value={filterGrade} onChange={(e) => setFilterGrade(e.target.value)} className={input}>
                  <option value="ALL">ทุกระดับชั้น</option>
                  {GRADE_KEYS.map((g) => (
                    <option key={g} value={g}>
                      {GRADE_LEVELS[g].label}
                    </option>
                  ))}
                </select>
                <select value={filterGroup} onChange={(e) => setFilterGroup(e.target.value)} className={input}>
                  <option value="ALL">ทุกกลุ่มสาระ</option>
                  {SUBJECT_GROUP_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {SUBJECT_GROUPS[k].short}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Bulk actions bar with styled ConfirmButton */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/80 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-zinc-600 dark:text-zinc-400">
                  เลือกแล้ว <b>{validSelectedIds.length}</b> วิชา
                </span>
                {validSelectedIds.length > 0 && (
                  <form action={bulkDelAction}>
                    <input type="hidden" name="schoolCode" value={schoolCode} />
                    <input type="hidden" name="mode" value="ids" />
                    {validSelectedIds.map((id) => (
                      <input key={id} type="hidden" name="ids" value={id} />
                    ))}
                    <ConfirmButton
                      message={`ลบรายวิชาที่เลือก ${validSelectedIds.length} วิชา?`}
                      detail="ระบบจะลบเฉพาะวิชาที่ยังไม่ถูกเปิดสอน/จัดตาราง (วิชาที่ใช้งานอยู่จะถูกข้ามให้อัตโนมัติ)"
                      confirmText="ยืนยันลบที่เลือก"
                      className={btn("danger", "sm")}
                    >
                      {bulkDelPending ? "กำลังลบ…" : `ลบที่เลือก (${validSelectedIds.length})`}
                    </ConfirmButton>
                  </form>
                )}
                {filterGrade !== "ALL" && filteredSubjects.length > 0 && (
                  <form action={bulkDelAction}>
                    <input type="hidden" name="schoolCode" value={schoolCode} />
                    <input type="hidden" name="mode" value="grade" />
                    <input type="hidden" name="gradeLevel" value={filterGrade} />
                    <ConfirmButton
                      message={`ลบรายวิชาทั้งหมดของชั้น ${gradeLabel(filterGrade)}?`}
                      detail="วิชาที่ถูกเปิดสอนหรือจัดตารางอยู่แล้วจะถูกข้ามเพื่อป้องกันข้อมูลตารางสอนหาย"
                      confirmText={`ลบชั้น ${gradeLabel(filterGrade)}`}
                      className="rounded-lg border border-red-300 bg-white px-2.5 py-1.5 font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:bg-zinc-900 dark:text-red-400"
                    >
                      ลบทั้งชั้น {gradeLabel(filterGrade)}
                    </ConfirmButton>
                  </form>
                )}
              </div>

              <form action={bulkDelAction} className="flex flex-wrap items-center gap-1.5">
                <input type="hidden" name="schoolCode" value={schoolCode} />
                <input type="hidden" name="mode" value="stage" />
                <span className="text-zinc-500 dark:text-zinc-400">ลบทั้งช่วงชั้น:</span>
                <select
                  name="stage"
                  value={bulkDeleteStage}
                  onChange={(e) => setBulkDeleteStage(e.target.value)}
                  className={`${input} py-1 text-xs`}
                >
                  <option value="EARLY_CHILDHOOD">ปฐมวัย (อ.1–อ.3)</option>
                  <option value="PRIMARY">ประถมศึกษา (ป.1–ป.6)</option>
                  <option value="LOWER_SECONDARY">มัธยมต้น (ม.1–ม.3)</option>
                  <option value="UPPER_SECONDARY">มัธยมปลาย (ม.4–ม.6)</option>
                </select>
                <ConfirmButton
                  message={`ลบรายวิชาทั้งหมดในช่วงชั้น "${EDUCATION_STAGES[bulkDeleteStage as EducationStageKey]?.label ?? bulkDeleteStage}"?`}
                  detail="ระบบจะลบเฉพาะวิชาที่ยังไม่ถูกใช้งาน และข้ามวิชาที่เปิดสอน/จัดตารางอยู่แล้ว"
                  confirmText="ยืนยันลบทั้งช่วงชั้น"
                  className="rounded-lg border border-red-300 bg-white px-2.5 py-1.5 font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:bg-zinc-900 dark:text-red-400"
                >
                  ลบช่วงชั้นนี้
                </ConfirmButton>
              </form>
            </div>
            {bulkDelState.error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{bulkDelState.error}</p>}
            {bulkDelState.ok && <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">{bulkDelState.ok}</p>}

            {filteredSubjects.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">ไม่พบรายวิชาตามเงื่อนไข</p>
            ) : (
              <>
                {/* Mobile Card List (< md) */}
                <div className="mt-4 space-y-2.5 md:hidden">
                  <label className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-950">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAllFiltered}
                    />
                    <span>เลือกทั้งหมดที่แสดง ({filteredSubjects.length} วิชา)</span>
                  </label>
                  {filteredSubjects.map((s) => {
                    const grp = SUBJECT_GROUPS[s.subjectGroup as SubjectGroupKey];
                    const checked = validSelectedIds.includes(s.id);
                    return (
                      <div
                        key={s.id}
                        className={`rounded-xl border p-3.5 text-sm ${
                          checked
                            ? "border-indigo-300 bg-indigo-50/40 dark:border-indigo-800 dark:bg-indigo-950/20"
                            : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                        } ${!s.active ? "opacity-60" : ""}`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectOne(s.id)}
                            className="mt-1"
                            aria-label={`เลือก ${s.code}`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400">{s.code}</span>
                              <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] font-semibold dark:bg-zinc-800">
                                {s.gradeLevel === "ALL" ? "ทุกชั้น" : gradeLabel(s.gradeLevel)}
                              </span>
                              <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${grp?.badge ?? ""}`}>
                                {grp?.short ?? s.subjectGroup}
                              </span>
                            </div>
                            <div className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100">{s.nameTh}</div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                              <span>{SUBJECT_KINDS[s.kind as SubjectKindKey] ?? s.kind}</span>
                              <span>·</span>
                              <span>{s.hoursPerWeek} คาบ/สัปดาห์</span>
                              {s.credits !== null && (
                                <>
                                  <span>·</span>
                                  <span>{s.credits} นก.</span>
                                </>
                              )}
                              {s.hoursPerYear && s.credits === null && (
                                <>
                                  <span>·</span>
                                  <span>{s.hoursPerYear} ชม./ปี</span>
                                </>
                              )}
                            </div>
                            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                              <div className="text-xs">
                                {s.usageCount > 0 ? (
                                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                    ใช้อยู่ ({s.usageCount} ห้อง)
                                  </span>
                                ) : s.active ? (
                                  <span className="text-zinc-500 dark:text-zinc-400">พร้อมใช้</span>
                                ) : (
                                  <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                                    ปิดใช้งาน
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditSubject(s)}
                                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300"
                                >
                                  แก้ไข
                                </button>
                                {s.usageCount > 0 || !s.active ? (
                                  <form action={toggleSubjectActiveAction} className="inline">
                                    <input type="hidden" name="schoolCode" value={schoolCode} />
                                    <input type="hidden" name="id" value={s.id} />
                                    <input type="hidden" name="active" value={s.active ? "false" : "true"} />
                                    <button className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                                      {s.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}
                                    </button>
                                  </form>
                                ) : (
                                  <form action={deleteSubjectAction} className="inline">
                                    <input type="hidden" name="schoolCode" value={schoolCode} />
                                    <input type="hidden" name="id" value={s.id} />
                                    <ConfirmButton
                                      message={`ลบรายวิชา "${s.code} ${s.nameTh}"?`}
                                      detail="วิชานี้ยังไม่ถูกใช้งานในตารางสอน สามารถลบออกจากคลังได้ทันที"
                                      confirmText="ลบรายวิชา"
                                      className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                                    >
                                      ลบ
                                    </ConfirmButton>
                                  </form>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="mt-4 hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50/70 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                        <th className="w-8 px-2 py-2.5">
                          <input
                            type="checkbox"
                            checked={allFilteredSelected}
                            onChange={toggleSelectAllFiltered}
                            aria-label="เลือกทั้งหมด"
                          />
                        </th>
                        <th className="px-2 py-2.5">รหัสวิชา</th>
                        <th className="px-2 py-2.5">ชื่อรายวิชา</th>
                        <th className="px-2 py-2.5">ชั้น</th>
                        <th className="px-2 py-2.5">กลุ่มสาระ</th>
                        <th className="px-2 py-2.5">หน่วยกิต/ชม.</th>
                        <th className="px-2 py-2.5">สถานะ</th>
                        <th className="px-2 py-2.5 text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {filteredSubjects.map((s) => {
                        const grp = SUBJECT_GROUPS[s.subjectGroup as SubjectGroupKey];
                        const checked = validSelectedIds.includes(s.id);
                        return (
                          <tr
                            key={s.id}
                            className={`${checked ? "bg-indigo-50/40 dark:bg-indigo-950/20" : ""} ${
                              !s.active ? "opacity-60" : ""
                            }`}
                          >
                            <td className="px-2 py-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelectOne(s.id)}
                                aria-label={`เลือก ${s.code}`}
                              />
                            </td>
                            <td className="px-2 py-2.5 font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400">
                              {s.code}
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="font-medium text-zinc-900 dark:text-zinc-100">{s.nameTh}</div>
                              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                                {SUBJECT_KINDS[s.kind as SubjectKindKey] ?? s.kind} · {s.hoursPerWeek} คาบ/สัปดาห์
                              </div>
                            </td>
                            <td className="px-2 py-2.5 font-medium">
                              {s.gradeLevel === "ALL" ? "ทุกชั้น" : gradeLabel(s.gradeLevel)}
                            </td>
                            <td className="px-2 py-2.5">
                              <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${grp?.badge ?? ""}`}>
                                {grp?.short ?? s.subjectGroup}
                              </span>
                            </td>
                            <td className="px-2 py-2.5 text-xs">
                              {s.credits !== null ? `${s.credits} นก.` : s.hoursPerYear ? `${s.hoursPerYear} ชม.` : "—"}
                            </td>
                            <td className="px-2 py-2.5 text-xs">
                              {s.usageCount > 0 ? (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                  ใช้อยู่ ({s.usageCount} ห้อง)
                                </span>
                              ) : s.active ? (
                                <span className="text-zinc-500 dark:text-zinc-400">พร้อมใช้</span>
                              ) : (
                                <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                                  ปิดใช้งาน
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditSubject(s)}
                                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300"
                                >
                                  แก้ไข
                                </button>
                                {s.usageCount > 0 || !s.active ? (
                                  <form action={toggleSubjectActiveAction} className="inline">
                                    <input type="hidden" name="schoolCode" value={schoolCode} />
                                    <input type="hidden" name="id" value={s.id} />
                                    <input type="hidden" name="active" value={s.active ? "false" : "true"} />
                                    <button className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                                      {s.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}
                                    </button>
                                  </form>
                                ) : (
                                  <form action={deleteSubjectAction} className="inline">
                                    <input type="hidden" name="schoolCode" value={schoolCode} />
                                    <input type="hidden" name="id" value={s.id} />
                                    <ConfirmButton
                                      message={`ลบรายวิชา "${s.code} ${s.nameTh}"?`}
                                      detail="วิชานี้ยังไม่ถูกใช้งานในตารางสอน สามารถลบออกจากคลังได้ทันที"
                                      confirmText="ลบรายวิชา"
                                      className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                                    >
                                      ลบ
                                    </ConfirmButton>
                                  </form>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: Course Offerings & Teacher Assignments */}
      {tab === "offerings" && (
        <div className="space-y-6">
          {years.length === 0 || classrooms.length === 0 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              กรุณาสร้างปีการศึกษาและห้องเรียนในเมนู <b>นักเรียน / ปีการศึกษา</b> (หรือนำเข้า DMC) ก่อนจึงจะเปิดสอนรายวิชาให้แต่ละห้องเรียนได้
            </div>
          ) : (
            <>
              <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-sm">
                    <span>ปีการศึกษา</span>
                    <select value={selectedYearId} onChange={(e) => setSelectedYearId(e.target.value)} className={input}>
                      {years.map((y) => (
                        <option key={y.id} value={y.id}>
                          ปีการศึกษา {y.year} {y.isCurrent ? "(ปัจจุบัน)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm">
                    <span>ภาคเรียน</span>
                    <select value={selectedTerm} onChange={(e) => setSelectedTerm(Number(e.target.value))} className={input}>
                      {[1, 2, 0].map((t) => (
                        <option key={t} value={t}>
                          {TERM_NUMBER_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm">
                    <span>ห้องเรียน</span>
                    <select value={effectiveClassroomId} onChange={(e) => setSelectedClassroomId(e.target.value)} className={input}>
                      {yearClassrooms.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {isSecondaryRoom && (
                  <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-2.5 text-xs text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200">
                    <b>คำแนะนำระดับมัธยมศึกษา (ระบบเดินเรียน):</b> แนะนำให้ระบุ <b>ห้องเรียน / ห้องปฏิบัติการ</b> (เช่น ห้อง 214, ห้องวิทย์ 1, ห้องคอม 2) ในทุกวิชา เพื่อให้ระบบตารางสอนตรวจจับการชนของห้องเรียนได้แม่นยำ 100%
                  </div>
                )}

                {effectiveClassroomId && (
                  <div className="mt-4 space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        ดึงรายวิชาทั้งหมดในคลังที่ตรงกับระดับชั้นของห้องนี้เข้ามาเปิดสอนอัตโนมัติใน 1 คลิก
                      </div>
                      <form action={autoAction}>
                        <input type="hidden" name="schoolCode" value={schoolCode} />
                        <input type="hidden" name="yearId" value={selectedYearId} />
                        <input type="hidden" name="termNumber" value={selectedTerm} />
                        <input type="hidden" name="classroomId" value={effectiveClassroomId} />
                        <button disabled={autoPending} className={btn("primary", "sm")}>
                          {autoPending ? "กำลังดึงรายวิชา…" : "ดึงรายวิชาประจำชั้นเข้าห้องนี้ (1 คลิก)"}
                        </button>
                      </form>
                    </div>

                    {/* 1-Click Homeroom Teacher Assignment (especially handy for Primary / Early Childhood) */}
                    {currentOfferings.length > 0 && (
                      <div className="rounded-xl border border-sky-200/80 bg-sky-50/60 p-3.5 dark:border-sky-900/50 dark:bg-sky-950/25">
                        <div className="text-xs font-semibold text-sky-950 dark:text-sky-200">
                          สำหรับประถม/ปฐมวัย: กำหนดครูประจำชั้นสอนทั้งห้อง (1 คลิก)
                        </div>
                        <p className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                          มอบหมายครู 1 คนสอนทุกรายวิชาในห้องนี้ทันที จากนั้นสามารถสลับครูเฉพาะบางวิชา (เช่น อังกฤษ/พละ/คอมพ์) หรือให้ครูคนนี้ไปสอนบางชั่วโมงในชั้นอื่นได้ — ระบบตรวจชนเวลาข้ามห้องให้อัตโนมัติ
                        </p>
                        <form onSubmit={submitWithoutReset(homeroomAction)} className="mt-2.5 flex flex-wrap items-center gap-2">
                          <input type="hidden" name="schoolCode" value={schoolCode} />
                          <input type="hidden" name="yearId" value={selectedYearId} />
                          <input type="hidden" name="termNumber" value={selectedTerm} />
                          <input type="hidden" name="classroomId" value={effectiveClassroomId} />
                          <select name="teacherId" required className={`${input} py-1.5 text-xs`}>
                            <option value="">— เลือกครูประจำชั้น —</option>
                            {teachers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                          <label className="inline-flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                            <input type="checkbox" name="overwriteExisting" />
                            <span>แทนที่ครูเดิมทุกวิชา</span>
                          </label>
                          <button disabled={homeroomPending} className={btn("secondary", "sm")}>
                            {homeroomPending ? "กำลังกำหนด…" : "กำหนดครูประจำชั้นทั้งห้อง"}
                          </button>
                        </form>
                        {homeroomState.error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{homeroomState.error}</p>}
                        {homeroomState.ok && <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">{homeroomState.ok}</p>}
                      </div>
                    )}
                  </div>
                )}
                {autoState.error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{autoState.error}</p>}
                {autoState.ok && <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">{autoState.ok}</p>}
              </section>

              {effectiveClassroomId && (
                <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                  <h2 className="text-base font-bold">เพิ่มรายวิชา / มอบหมายครูผู้สอนและห้องเรียน</h2>
                  <form onSubmit={submitWithoutReset(offAction)} className="mt-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <input type="hidden" name="schoolCode" value={schoolCode} />
                    <input type="hidden" name="yearId" value={selectedYearId} />
                    <input type="hidden" name="termNumber" value={selectedTerm} />
                    <input type="hidden" name="classroomId" value={effectiveClassroomId} />
                    <label className="flex flex-col gap-1 text-sm">
                      <span className="truncate">รายวิชา</span>
                      <select name="subjectId" required className={input}>
                        <option value="">— เลือกรายวิชา —</option>
                        {subjects
                          .filter((s) => s.active)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.code} · {s.nameTh} ({s.gradeLevel === "ALL" ? "ทุกชั้น" : gradeLabel(s.gradeLevel)})
                            </option>
                          ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                      <span className="truncate">ครูผู้สอน</span>
                      <select name="teacherId" defaultValue="" className={input}>
                        <option value="">— ยังไม่ระบุครูผู้สอน —</option>
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                      <span className="flex items-center justify-between gap-2 truncate">
                        <span>
                          ห้องเรียน / อาคาร {isSecondaryRoom && <span className="font-semibold text-indigo-600 dark:text-indigo-400">*</span>}
                        </span>
                        <Link
                          href={`/${schoolCode}/manage/academic/timetable`}
                          className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          จัดการคลังห้อง ({rooms.length}) →
                        </Link>
                      </span>
                      {rooms.length > 0 ? (
                        <select name="roomId" required={isSecondaryRoom} defaultValue="" className={input}>
                          <option value="">{isSecondaryRoom ? "— เลือกห้องเรียนหรือกลุ่มห้องอัตโนมัติ —" : "— ห้องประจำชั้น (ไม่บังคับ) —"}</option>
                          <optgroup label="🔄 จัดสรรห้องว่างอัตโนมัติ (Room Pool)">
                            <option value="POOL:ANY">ห้องว่างใดก็ได้ในคลัง</option>
                            {distinctRoomGroups.map((gk) => (
                              <option key={`g-${gk}`} value={`POOL:GROUP:${gk}`}>
                                ห้องว่างในหมวด{SUBJECT_GROUPS[gk as SubjectGroupKey]?.label ?? gk}
                              </option>
                            ))}
                            {distinctBuildings.map((b) => (
                              <option key={`b-${b}`} value={`POOL:BUILDING:${b}`}>
                                ห้องว่างใน {b}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="🏫 ห้องเรียนเจาะจง (เจ้าของห้อง/ห้องเฉพาะ)">
                            {rooms.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.code} · {r.name}
                                {r.ownerStaffName ? ` (เจ้าของ: ${r.ownerStaffName})` : ""}
                                {r.shared ? " (ใช้ร่วม)" : ""}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      ) : (
                        <input
                          name="roomName"
                          required={isSecondaryRoom}
                          placeholder={isSecondaryRoom ? "เช่น อาคาร 2 ห้อง 214" : "เช่น ห้องคอม 1 (ไม่บังคับ)"}
                          className={input}
                        />
                      )}
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                      <span className="truncate">จำนวนคาบ/สัปดาห์</span>
                      <input name="periodsPerWeek" type="number" min="1" max="20" defaultValue={2} className={input} />
                    </label>
                    <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
                      <button disabled={offPending} className={btn("primary", "sm")}>
                        {offPending ? "กำลังบันทึก…" : "บันทึกรายวิชา/ครู/ห้อง"}
                      </button>
                      {offState.error && <p className="text-sm text-red-600 dark:text-red-400">{offState.error}</p>}
                      {offState.ok && <p className="text-sm text-emerald-700 dark:text-emerald-400">{offState.ok}</p>}
                    </div>
                  </form>

                  <div className="mt-5">
                    <h3 className="text-sm font-bold">รายวิชาที่เปิดสอนในห้องนี้ ({currentOfferings.length} วิชา)</h3>
                    {currentOfferings.length === 0 ? (
                      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                        ยังไม่มีรายวิชาในห้องนี้ กดปุ่ม &ldquo;ดึงรายวิชาประจำชั้นเข้าห้องนี้&rdquo; ด้านบนเพื่อเริ่มต้น
                      </p>
                    ) : (
                      <div className="mt-3 divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                        {currentOfferings.map((o) => (
                          <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                            <div>
                              <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400">{o.subjectCode}</span>
                              <span className="ml-2 font-medium">{o.subjectName}</span>
                              <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">({o.periodsPerWeek} คาบ/สัปดาห์)</span>
                              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                ครูผู้สอน: {o.teacherName || "ยังไม่ระบุ"} · ห้อง:{" "}
                                {o.roomName ? (
                                  <span className="font-medium text-zinc-700 dark:text-zinc-200">{o.roomName}</span>
                                ) : isSecondaryRoom ? (
                                  <span className="font-medium text-amber-700 dark:text-amber-400">ยังไม่ระบุห้องเรียน</span>
                                ) : (
                                  "ห้องประจำชั้น"
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <form onSubmit={submitWithoutReset(offAction)} className="flex flex-wrap items-center gap-1.5">
                                <input type="hidden" name="schoolCode" value={schoolCode} />
                                <input type="hidden" name="yearId" value={o.yearId} />
                                <input type="hidden" name="termNumber" value={o.termNumber} />
                                <input type="hidden" name="classroomId" value={o.classroomId} />
                                <input type="hidden" name="subjectId" value={o.subjectId} />
                                <input type="hidden" name="periodsPerWeek" value={o.periodsPerWeek} />
                                <select name="teacherId" defaultValue={o.teacherId} className={`${input} py-1 text-xs`}>
                                  <option value="">— เลือกครูผู้สอน —</option>
                                  {teachers.map((t) => (
                                    <option key={t.id} value={t.id}>
                                      {t.name}
                                    </option>
                                  ))}
                                </select>
                                {rooms.length > 0 ? (
                                  <select
                                    name="roomId"
                                    defaultValue={o.roomPool ? `POOL:${o.roomPool}` : o.roomId}
                                    className={`${input} max-w-52 py-1 text-xs`}
                                  >
                                    <option value="">— ห้องประจำชั้น —</option>
                                    <optgroup label="🔄 ห้องว่างอัตโนมัติ (Room Pool)">
                                      <option value="POOL:ANY">ห้องว่างใดก็ได้</option>
                                      {distinctRoomGroups.map((gk) => (
                                        <option key={`g-${gk}`} value={`POOL:GROUP:${gk}`}>
                                          หมวด{SUBJECT_GROUPS[gk as SubjectGroupKey]?.short ?? gk} (ว่าง)
                                        </option>
                                      ))}
                                      {distinctBuildings.map((b) => (
                                        <option key={`b-${b}`} value={`POOL:BUILDING:${b}`}>
                                          {b} (ห้องว่าง)
                                        </option>
                                      ))}
                                    </optgroup>
                                    <optgroup label="🏫 ห้องเจาะจง">
                                      {rooms.map((r) => (
                                        <option key={r.id} value={r.id}>
                                          {r.code} · {r.name}
                                          {r.ownerStaffName ? ` (${r.ownerStaffName})` : ""}
                                        </option>
                                      ))}
                                    </optgroup>
                                  </select>
                                ) : (
                                  <input
                                    name="roomName"
                                    defaultValue={o.roomName}
                                    placeholder="ห้องเรียน/Lab"
                                    className={`${input} w-32 py-1 text-xs`}
                                  />
                                )}
                                <button className={btn("secondary", "sm")}>บันทึก</button>
                              </form>
                              <form action={deleteCourseOfferingAction}>
                                <input type="hidden" name="schoolCode" value={schoolCode} />
                                <input type="hidden" name="id" value={o.id} />
                                <ConfirmButton
                                  message={`ลบวิชา "${o.subjectCode} ${o.subjectName}" ออกจากห้องนี้?`}
                                  detail="คาบตารางสอนของวิชานี้ในห้องนี้จะถูกลบออกด้วย"
                                  confirmText="ยืนยันลบ"
                                  className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                                >
                                  ลบ
                                </ConfirmButton>
                              </form>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
