"use client";

import { useMemo, useState } from "react";
import {
  CREDIT_UNITS,
  DAYS_OF_WEEK,
  EDUCATION_STAGES,
  GRADING_CYCLES,
  SUBJECT_GROUPS,
  SUBJECT_KINDS,
  TERM_NUMBER_LABELS,
  type EducationStageKey,
  type SubjectGroupKey,
  type SubjectKindKey,
} from "@/core/academic/meta";
import { gradeLabel } from "@/core/students/grades";

type PublicAcademicTexts = {
  programsTitle: string;
  subjectsTitle: string;
  timetableTitle: string;
  pickYear: string;
  pickTerm: string;
  pickClassroom: string;
  allGrades: string;
  empty: string;
  timetableEmpty: string;
};

type PublicAcademicProps = {
  data: {
    showTimetable: boolean;
    currentYear: number | null;
    years: { id: string; year: number; isCurrent: boolean }[];
    programs: {
      id: string;
      code: string;
      name: string;
      stage: string;
      gradingCycle: string;
      creditUnit: string;
      description: string;
    }[];
    subjects: {
      id: string;
      code: string;
      nameTh: string;
      subjectGroup: string;
      kind: string;
      gradeLevel: string;
      credits: number | null;
      hoursPerYear: number | null;
      hoursPerWeek: number;
    }[];
    schedules: {
      id: string;
      name: string;
      stage: string;
      days: number[];
      periods: { periodNo: number; label: string; startTime: string; endTime: string; isBreak: boolean }[];
    }[];
    classrooms: { id: string; yearId: string; grade: string; room: number; label: string }[];
    slots: {
      yearId: string;
      termNumber: number;
      classroomId: string;
      scheduleId: string;
      dayOfWeek: number;
      periodNo: number;
      subjectCode: string;
      subjectName: string;
      subjectGroup: string;
      teacherName: string;
      roomName: string;
    }[];
  };
  texts: PublicAcademicTexts;
};

export function PublicAcademicBoard({ data, texts }: PublicAcademicProps) {
  const [gradeFilter, setGradeFilter] = useState<string>("ALL");
  const defaultYearId = useMemo(() => {
    const yearWithSlots = data.years.find((y) => data.slots.some((sl) => sl.yearId === y.id));
    return yearWithSlots?.id ?? data.years[0]?.id ?? "";
  }, [data.years, data.slots]);
  const [selectedYearId, setSelectedYearId] = useState<string>(defaultYearId);

  const availableTerms = useMemo(() => {
    const set = new Set<number>();
    for (const sl of data.slots) {
      if (sl.yearId === selectedYearId) set.add(sl.termNumber);
    }
    const list = Array.from(set).sort((a, b) => a - b);
    return list.length > 0 ? list : [1, 2, 0];
  }, [data.slots, selectedYearId]);

  const [selectedTerm, setSelectedTerm] = useState<number>(availableTerms[0] ?? 1);
  const effectiveTerm = availableTerms.includes(selectedTerm) ? selectedTerm : (availableTerms[0] ?? 1);

  const yearClassrooms = useMemo(
    () => data.classrooms.filter((c) => c.yearId === selectedYearId),
    [data.classrooms, selectedYearId],
  );
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(yearClassrooms[0]?.id ?? "");
  const effectiveClassroomId = yearClassrooms.some((c) => c.id === selectedClassroomId)
    ? selectedClassroomId
    : (yearClassrooms[0]?.id ?? "");

  const selectedYearObj = data.years.find((y) => y.id === selectedYearId) ?? null;

  const availableGrades = useMemo(
    () => Array.from(new Set(data.subjects.map((s) => s.gradeLevel))),
    [data.subjects],
  );

  const filteredSubjects = useMemo(
    () => (gradeFilter === "ALL" ? data.subjects : data.subjects.filter((s) => s.gradeLevel === gradeFilter)),
    [data.subjects, gradeFilter],
  );

  const classSlots = useMemo(
    () =>
      data.slots.filter(
        (sl) =>
          sl.yearId === selectedYearId &&
          sl.termNumber === effectiveTerm &&
          sl.classroomId === effectiveClassroomId,
      ),
    [data.slots, selectedYearId, effectiveTerm, effectiveClassroomId],
  );

  const activeSchedule = useMemo(() => {
    const firstSlotSchedId = classSlots[0]?.scheduleId;
    if (firstSlotSchedId) {
      const found = data.schedules.find((sc) => sc.id === firstSlotSchedId);
      if (found) return found;
    }
    return data.schedules[0] ?? null;
  }, [classSlots, data.schedules]);

  const classSlotMap = useMemo(() => {
    const m = new Map<string, PublicAcademicProps["data"]["slots"][number]>();
    for (const sl of classSlots) {
      m.set(`${sl.dayOfWeek}-${sl.periodNo}`, sl);
    }
    return m;
  }, [classSlots]);

  const hasAnyContent = data.programs.length > 0 || data.subjects.length > 0 || (data.showTimetable && data.classrooms.length > 0);
  if (!hasAnyContent) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        {texts.empty}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* 1. Programs / Study Tracks */}
      {data.programs.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{texts.programsTitle}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {data.programs.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[var(--brand)]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[var(--brand-text,var(--brand))]">
                    {p.code}
                  </span>
                  <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">{p.name}</h3>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{EDUCATION_STAGES[p.stage as EducationStageKey]?.label ?? p.stage}</span>
                  <span>·</span>
                  <span>{GRADING_CYCLES[p.gradingCycle as keyof typeof GRADING_CYCLES] ?? p.gradingCycle}</span>
                  <span>·</span>
                  <span>{CREDIT_UNITS[p.creditUnit as keyof typeof CREDIT_UNITS] ?? p.creditUnit}</span>
                </div>
                {p.description && <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">{p.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Public Class Timetable (supports all academic years & terms for historical lookup) */}
      {data.showTimetable && activeSchedule && data.years.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{texts.timetableTitle}</h2>
              {selectedYearObj && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {texts.pickYear} {selectedYearObj.year} · {TERM_NUMBER_LABELS[effectiveTerm] ?? `ภาคเรียนที่ ${effectiveTerm}`} ·{" "}
                  {activeSchedule.name}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              <label className="flex items-center gap-1.5">
                <span className="text-xs text-zinc-600 dark:text-zinc-400">{texts.pickYear}</span>
                <select
                  value={selectedYearId}
                  onChange={(e) => setSelectedYearId(e.target.value)}
                  className="rounded-xl border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                >
                  {data.years.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.year}
                      {y.isCurrent ? " (ปัจจุบัน)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-xs text-zinc-600 dark:text-zinc-400">{texts.pickTerm}</span>
                <select
                  value={effectiveTerm}
                  onChange={(e) => setSelectedTerm(Number(e.target.value))}
                  className="rounded-xl border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                >
                  {[1, 2, 0].map((t) => {
                    const hasData = data.slots.some((sl) => sl.yearId === selectedYearId && sl.termNumber === t);
                    if (!hasData && !availableTerms.includes(t)) return null;
                    return (
                      <option key={t} value={t}>
                        {TERM_NUMBER_LABELS[t]}
                      </option>
                    );
                  })}
                </select>
              </label>
              {yearClassrooms.length > 0 && (
                <label className="flex items-center gap-1.5">
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">{texts.pickClassroom}</span>
                  <select
                    value={effectiveClassroomId}
                    onChange={(e) => setSelectedClassroomId(e.target.value)}
                    className="rounded-xl border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    {yearClassrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>

          {classSlotMap.size === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              {texts.timetableEmpty}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <table
                className="w-full table-fixed border-collapse text-center text-xs"
                style={{
                  minWidth: `${Math.max(
                    740,
                    96 + activeSchedule.periods.reduce((acc, p) => acc + (p.isBreak ? 56 : 112), 0),
                  )}px`,
                }}
              >
                <colgroup>
                  <col className="w-24" />
                  {activeSchedule.periods.map((p) => (
                    <col key={p.periodNo} className={p.isBreak ? "w-14" : undefined} />
                  ))}
                </colgroup>
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
                    <th className="border-r border-zinc-200 p-2.5 font-semibold dark:border-zinc-800">วัน / คาบ</th>
                    {activeSchedule.periods.map((p) => (
                      <th
                        key={p.periodNo}
                        className={`border-r border-zinc-200 px-1.5 py-2 last:border-r-0 dark:border-zinc-800 ${
                          p.isBreak ? "bg-amber-50/70 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300" : ""
                        }`}
                      >
                        <div className="truncate font-semibold">{p.label}</div>
                        <div className="mt-0.5 text-[10px] font-normal tabular-nums text-zinc-500 dark:text-zinc-400">
                          {p.startTime}–{p.endTime}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {DAYS_OF_WEEK.filter((d) => activeSchedule.days.includes(d.day)).map((d) => (
                    <tr key={d.day}>
                      <td className="border-r border-zinc-200 bg-zinc-50/70 p-2.5 font-semibold dark:border-zinc-800 dark:bg-zinc-950/60">
                        {d.label}
                      </td>
                      {activeSchedule.periods.map((p) => {
                        if (p.isBreak) {
                          return (
                            <td
                              key={p.periodNo}
                              className="border-r border-zinc-200 bg-amber-50/40 p-1 align-middle text-[10px] font-medium text-amber-700 last:border-r-0 dark:border-zinc-800 dark:bg-amber-950/20 dark:text-amber-400"
                            >
                              พัก
                            </td>
                          );
                        }
                        const sl = classSlotMap.get(`${d.day}-${p.periodNo}`);
                        const grp = sl ? SUBJECT_GROUPS[sl.subjectGroup as SubjectGroupKey] : null;
                        return (
                          <td
                            key={p.periodNo}
                            className="h-[74px] overflow-hidden border-r border-zinc-200 p-1.5 align-middle last:border-r-0 dark:border-zinc-800"
                          >
                            {sl ? (
                              <div
                                className={`flex h-full min-w-0 flex-col items-center justify-center rounded-lg px-1.5 py-1 text-center ${grp?.badge ?? "bg-zinc-100 dark:bg-zinc-800"}`}
                              >
                                <div className="w-full truncate font-mono text-[10px] font-bold">{sl.subjectCode}</div>
                                <div className="mt-0.5 w-full truncate font-semibold leading-tight" title={sl.subjectName}>
                                  {sl.subjectName}
                                </div>
                                {sl.teacherName && (
                                  <div className="mt-0.5 w-full truncate text-[10px] opacity-85" title={sl.teacherName}>
                                    {sl.teacherName}
                                  </div>
                                )}
                                {sl.roomName && (
                                  <div className="w-full truncate text-[10px] opacity-80" title={sl.roomName}>
                                    ห้อง {sl.roomName}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="h-full" />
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

      {/* 3. Subject Structure */}
      {data.subjects.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{texts.subjectsTitle}</h2>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="ALL">{texts.allGrades}</option>
              {availableGrades.map((g) => (
                <option key={g} value={g}>
                  {g === "ALL" ? texts.allGrades : gradeLabel(g)}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                  <th className="px-4 py-2.5">รหัสวิชา</th>
                  <th className="px-4 py-2.5">รายวิชา</th>
                  <th className="px-4 py-2.5">ระดับชั้น</th>
                  <th className="px-4 py-2.5">กลุ่มสาระ</th>
                  <th className="px-4 py-2.5">หน่วยกิต / ชม.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredSubjects.map((s) => {
                  const grp = SUBJECT_GROUPS[s.subjectGroup as SubjectGroupKey];
                  return (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold">{s.code}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">{s.nameTh}</div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          {SUBJECT_KINDS[s.kind as SubjectKindKey] ?? s.kind}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs">{s.gradeLevel === "ALL" ? texts.allGrades : gradeLabel(s.gradeLevel)}</td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${grp?.badge ?? ""}`}>
                          {grp?.short ?? s.subjectGroup}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                        {s.credits !== null ? `${s.credits} นก.` : s.hoursPerYear ? `${s.hoursPerYear} ชม./ปี` : `${s.hoursPerWeek} คาบ/สัปดาห์`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
