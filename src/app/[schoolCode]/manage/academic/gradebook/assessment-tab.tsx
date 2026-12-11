"use client";

import { useActionState, useMemo, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import {
  COMPETENCIES_2568,
  COMPETENCY_LEVELS_2568,
  computeModeLevel,
  DESIRABLE_TRAITS_8,
  OBEC_QUALITY_LEVELS,
  type CompetencyKey,
  type CompetencyLevel,
  type CourseAssessmentData,
  type ObecQualityLevel,
  type TraitKey,
} from "@/core/academic/assessments";
import { saveAssessmentsBatch, type GradebookState } from "./actions";

export type AssessmentStudent = {
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  assessments: CourseAssessmentData;
};

export function AssessmentTab({
  schoolCode,
  offeringId,
  defaultMode,
  students,
}: {
  schoolCode: string;
  offeringId: string;
  defaultMode: "obec2551" | "cbec2568";
  students: AssessmentStudent[];
}) {
  const [mode, setMode] = useState<"obec2551" | "cbec2568">(defaultMode);
  const [drafts, setDrafts] = useState<Record<string, CourseAssessmentData>>(() =>
    Object.fromEntries(students.map((s) => [s.enrollmentId, s.assessments])),
  );
  const [state, action, saving] = useActionState<GradebookState, FormData>(
    saveAssessmentsBatch.bind(null, schoolCode),
    {},
  );

  const setRtw = (enrId: string, val: ObecQualityLevel) =>
    setDrafts((p) => ({ ...p, [enrId]: { ...(p[enrId] ?? {}), rtw: val } }));

  const setTrait = (enrId: string, key: TraitKey, val: ObecQualityLevel) =>
    setDrafts((p) => {
      const cur = p[enrId] ?? {};
      const traits = { ...(cur.traits ?? {}), [key]: val };
      const vals = Object.values(traits).filter((x): x is ObecQualityLevel => x !== null && x !== undefined);
      return { ...p, [enrId]: { ...cur, traits, traitsSummary: computeModeLevel(vals) } };
    });

  const setComp = (enrId: string, key: CompetencyKey, val: CompetencyLevel) =>
    setDrafts((p) => {
      const cur = p[enrId] ?? {};
      const competencies = { ...(cur.competencies ?? {}), [key]: val };
      const vals = Object.values(competencies).filter((x): x is CompetencyLevel => x !== null && x !== undefined);
      return { ...p, [enrId]: { ...cur, competencies, competencySummary: computeModeLevel(vals) } };
    });

  const setNarrative = (enrId: string, narrative: string) =>
    setDrafts((p) => ({ ...p, [enrId]: { ...(p[enrId] ?? {}), narrative } }));

  const fillAll2551 = (level: ObecQualityLevel) => {
    const allTraits: Partial<Record<TraitKey, ObecQualityLevel>> = {};
    for (const t of DESIRABLE_TRAITS_8) allTraits[t.key] = level;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const s of students) {
        next[s.enrollmentId] = { ...(next[s.enrollmentId] ?? {}), rtw: level, traits: { ...allTraits }, traitsSummary: level };
      }
      return next;
    });
  };

  const fillAll2568 = (level: CompetencyLevel) => {
    const allComp: Partial<Record<CompetencyKey, CompetencyLevel>> = {};
    for (const c of COMPETENCIES_2568) allComp[c.key] = level;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const s of students) {
        next[s.enrollmentId] = { ...(next[s.enrollmentId] ?? {}), competencies: { ...allComp }, competencySummary: level };
      }
      return next;
    });
  };

  const serialized = useMemo(
    () => JSON.stringify(students.map((s) => ({ enrollmentId: s.enrollmentId, data: drafts[s.enrollmentId] ?? {} }))),
    [students, drafts],
  );

  return (
    <form onSubmit={submitWithoutReset(action)} className="mt-4 space-y-3">
      <input type="hidden" name="offeringId" value={offeringId} />
      <input type="hidden" name="entries" value={serialized} />

      {/* Mode Switch + 1-click Fill All */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/40">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode("obec2551")}
            className={`rounded-lg border px-3 py-1.5 font-semibold transition ${
              mode === "obec2551"
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
            }`}
          >
            หลักสูตร 2551 (อ่านคิดฯ + คุณลักษณะ 8 ข้อ)
          </button>
          <button
            type="button"
            onClick={() => setMode("cbec2568")}
            className={`rounded-lg border px-3 py-1.5 font-semibold transition ${
              mode === "cbec2568"
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
            }`}
          >
            ประถมฐานสมรรถนะ 2568 (6 สมรรถนะ · 4 ระดับ)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-zinc-500">ตั้งทั้งห้อง 1 คลิก:</span>
          {mode === "obec2551" ? (
            <>
              <button type="button" onClick={() => fillAll2551(3)} className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                ทั้งหมด = 3 (ดีเยี่ยม)
              </button>
              <button type="button" onClick={() => fillAll2551(2)} className="rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1 font-semibold text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                ทั้งหมด = 2 (ดี)
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => fillAll2568(3)} className="rounded-md border border-indigo-300 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
                ทั้งหมด = 3 (สามารถ)
              </button>
              <button type="button" onClick={() => fillAll2568(4)} className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                ทั้งหมด = 4 (เชี่ยวชาญ)
              </button>
            </>
          )}
        </div>
      </div>

      {mode === "obec2551" ? (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-800/70 dark:text-zinc-300">
              <tr>
                <th className="sticky left-0 z-10 min-w-[160px] whitespace-nowrap border-r border-zinc-200 bg-zinc-50 px-2 py-2 text-left dark:border-zinc-700 dark:bg-zinc-800">
                  นักเรียน
                </th>
                <th className="min-w-[76px] whitespace-nowrap bg-blue-50/70 px-1.5 py-2 text-center text-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                  อ่าน·คิด·เขียน
                </th>
                {DESIRABLE_TRAITS_8.map((t) => (
                  <th key={t.key} className="min-w-[68px] whitespace-nowrap px-1 py-2 text-center" title={t.label}>
                    {t.short}
                  </th>
                ))}
                <th className="min-w-[74px] whitespace-nowrap bg-zinc-100/70 px-2 py-2 text-center dark:bg-zinc-800">สรุปคุณลักษณะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {students.map((s, idx) => {
                const d = drafts[s.enrollmentId] ?? {};
                const sumLv = d.traitsSummary;
                return (
                  <tr key={s.enrollmentId} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                    <td className="sticky left-0 z-10 max-w-[180px] border-r border-zinc-200 bg-white px-2 py-1.5 font-medium dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="truncate">{s.fullName}</div>
                      <div className="font-mono text-[10px] text-zinc-500">
                        #{idx + 1} · {s.studentCode}
                      </div>
                    </td>
                    <td className="bg-blue-50/30 px-1 py-1.5 text-center dark:bg-blue-950/20">
                      <select
                        value={d.rtw ?? ""}
                        onChange={(e) => e.target.value !== "" && setRtw(s.enrollmentId, Number(e.target.value) as ObecQualityLevel)}
                        className="rounded border border-zinc-300 bg-white px-1.5 py-1 text-center font-semibold dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        <option value="">—</option>
                        {([3, 2, 1, 0] as ObecQualityLevel[]).map((lv) => (
                          <option key={lv} value={lv}>
                            {lv} ({OBEC_QUALITY_LEVELS[lv].label})
                          </option>
                        ))}
                      </select>
                    </td>
                    {DESIRABLE_TRAITS_8.map((t) => (
                      <td key={t.key} className="px-1 py-1.5 text-center">
                        <select
                          value={d.traits?.[t.key] ?? ""}
                          onChange={(e) => e.target.value !== "" && setTrait(s.enrollmentId, t.key, Number(e.target.value) as ObecQualityLevel)}
                          className="w-12 rounded border border-zinc-300 bg-white px-1 py-1 text-center font-semibold dark:border-zinc-700 dark:bg-zinc-900"
                        >
                          <option value="">—</option>
                          {([3, 2, 1, 0] as ObecQualityLevel[]).map((lv) => (
                            <option key={lv} value={lv}>
                              {lv}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                    <td className="bg-zinc-50/70 px-2 py-1.5 text-center dark:bg-zinc-800/40">
                      {sumLv !== null && sumLv !== undefined ? (
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-bold ${OBEC_QUALITY_LEVELS[sumLv].cls}`}>
                          {sumLv} {OBEC_QUALITY_LEVELS[sumLv].label}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-800/70 dark:text-zinc-300">
              <tr>
                <th className="sticky left-0 z-10 min-w-[160px] whitespace-nowrap border-r border-zinc-200 bg-zinc-50 px-2 py-2 text-left dark:border-zinc-700 dark:bg-zinc-800">
                  นักเรียน
                </th>
                {COMPETENCIES_2568.map((c) => (
                  <th key={c.key} className="min-w-[82px] whitespace-nowrap px-1 py-2 text-center" title={c.label}>
                    {c.short}
                  </th>
                ))}
                <th className="min-w-[92px] whitespace-nowrap bg-zinc-100/70 px-2 py-2 text-center dark:bg-zinc-800">ระดับรวม</th>
                <th className="min-w-[180px] whitespace-nowrap px-2 py-2 text-left">คำบรรยายพัฒนาการ (ปพ.6)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {students.map((s, idx) => {
                const d = drafts[s.enrollmentId] ?? {};
                const sumLv = d.competencySummary;
                return (
                  <tr key={s.enrollmentId} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                    <td className="sticky left-0 z-10 max-w-[180px] border-r border-zinc-200 bg-white px-2 py-1.5 font-medium dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="truncate">{s.fullName}</div>
                      <div className="font-mono text-[10px] text-zinc-500">
                        #{idx + 1} · {s.studentCode}
                      </div>
                    </td>
                    {COMPETENCIES_2568.map((c) => (
                      <td key={c.key} className="px-1 py-1.5 text-center">
                        <select
                          value={d.competencies?.[c.key] ?? ""}
                          onChange={(e) => e.target.value !== "" && setComp(s.enrollmentId, c.key, Number(e.target.value) as CompetencyLevel)}
                          className="w-16 rounded border border-zinc-300 bg-white px-1 py-1 text-center font-semibold dark:border-zinc-700 dark:bg-zinc-900"
                        >
                          <option value="">—</option>
                          {([4, 3, 2, 1] as CompetencyLevel[]).map((lv) => (
                            <option key={lv} value={lv}>
                              {lv}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                    <td className="bg-zinc-50/70 px-2 py-1.5 text-center dark:bg-zinc-800/40">
                      {sumLv ? (
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-bold ${COMPETENCY_LEVELS_2568[sumLv].cls}`}>
                          {COMPETENCY_LEVELS_2568[sumLv].label}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-1.5 py-1.5">
                      <input
                        value={d.narrative ?? ""}
                        onChange={(e) => setNarrative(s.enrollmentId, e.target.value)}
                        placeholder="จุดเด่น / ข้อเสนอแนะพัฒนาการ…"
                        className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
        <button
          disabled={saving}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? "กำลังบันทึกผลประเมิน…" : "บันทึกผลประเมินคุณลักษณะ / สมรรถนะ"}
        </button>
        {state.ok && <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">✓ {state.ok}</span>}
        {state.error && <span className="text-sm font-medium text-red-600 dark:text-red-400">{state.error}</span>}
      </div>
    </form>
  );
}
