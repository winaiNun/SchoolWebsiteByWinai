"use client";

import { useActionState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { DESIRABLE_TRAITS_8 } from "@/core/academic/assessments";
import type { AssessmentAssistConfig } from "@/core/academic/assessment-assist";
import { saveAssessmentAssist, type MeasurementState } from "./actions";

const inp =
  "rounded-lg border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-950";

function Toggle({ name, defaultChecked, title, children }: { name: string; defaultChecked: boolean; title: string; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2.5 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-4" />
      <span className="text-sm">
        <span className="font-semibold">{title}</span>
        <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">{children}</span>
      </span>
    </label>
  );
}

function TraitPicker({ name, selected }: { name: string; selected: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {DESIRABLE_TRAITS_8.map((t) => (
        <label key={t.key} className="flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-0.5 text-xs dark:border-zinc-700">
          <input type="checkbox" name={name} value={t.key} defaultChecked={selected.includes(t.key)} />
          {t.short}
        </label>
      ))}
    </div>
  );
}

function LevelSelect({ name, value, levels, allowEmpty }: { name: string; value: number | null; levels: { v: number; l: string }[]; allowEmpty?: boolean }) {
  return (
    <select name={name} defaultValue={value === null ? "" : String(value)} className={inp}>
      {allowEmpty && <option value="">ไม่เติม (ปล่อยว่าง)</option>}
      {levels.map((x) => (
        <option key={x.v} value={x.v}>
          {x.l}
        </option>
      ))}
    </select>
  );
}

const Q = [
  { v: 3, l: "3 ดีเยี่ยม" },
  { v: 2, l: "2 ดี" },
  { v: 1, l: "1 ผ่าน" },
  { v: 0, l: "0 ไม่ผ่าน" },
];
const C = [
  { v: 4, l: "4 ดีเยี่ยม" },
  { v: 3, l: "3 ดี" },
  { v: 2, l: "2 พอใช้" },
  { v: 1, l: "1 ปรับปรุง" },
];

export function AssessmentAssistForm({ schoolCode, config }: { schoolCode: string; config: AssessmentAssistConfig }) {
  const [state, action, saving] = useActionState<MeasurementState, FormData>(saveAssessmentAssist.bind(null, schoolCode), {});
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-base font-bold">5. ตัวช่วยประเมินคุณลักษณะ / อ่าน·คิด·เขียน / สมรรถนะ</h2>
      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">ตั้งครั้งเดียวใช้ทั้งโรงเรียน ครูจะเห็นในแท็บ &quot;คุณลักษณะ/สมรรถนะ&quot; ของหน้าบันทึกคะแนน</p>
      <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
        ⚠ ตัวช่วยเป็นเพียง<b>ข้อเสนอ</b> — เติมเฉพาะช่องที่ยังว่าง ไม่ทับค่าที่ครูกรอก ทุกครั้งมีคำเตือนให้ยืนยันและกดย้อนกลับได้ ครูต้องตรวจทานรายคนก่อนบันทึก
        (ตามหลักสูตร คุณลักษณะประเมินแยกจากผลการเรียน)
      </p>

      <form onSubmit={submitWithoutReset(action)} className="mt-4 space-y-4">
        <Toggle name="showContext" defaultChecked={config.showContext} title="A. แสดงเกรด / เวลาเรียน / มาสาย ข้างชื่อนักเรียน">
          ดูอย่างเดียว ช่วยให้ครูเห็นภาพรวมนักเรียนแต่ละคนขณะประเมิน
        </Toggle>

        <div className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
          <Toggle name="rulesEnabled" defaultChecked={config.rulesEnabled} title="B. ปุ่ม “เติมตามเกณฑ์” (จากข้อมูลเช็คชื่อ)">
            ใช้พฤติกรรมจริงจากการเช็คชื่อ ไม่ใช้เกรด · ถ้าเข้าหลายเกณฑ์ ใช้ระดับที่ต่ำที่สุด
          </Toggle>
          <div className="space-y-2 pl-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <input type="checkbox" name="la.enabled" defaultChecked={config.lowAttendance.enabled} />
              เวลาเรียนต่ำกว่า
              <input name="la.belowPct" type="number" min={1} max={100} defaultValue={config.lowAttendance.belowPct} className={`${inp} w-20`} />% → ระดับ
              <LevelSelect name="la.level" value={config.lowAttendance.level} levels={Q} />
            </div>
            <TraitPicker name="la.traits" selected={config.lowAttendance.traits} />
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <input type="checkbox" name="ml.enabled" defaultChecked={config.manyLate.enabled} />
              มาสายตั้งแต่
              <input name="ml.atLeast" type="number" min={1} max={200} defaultValue={config.manyLate.atLeast} className={`${inp} w-20`} />
              ครั้ง → ระดับ
              <LevelSelect name="ml.level" value={config.manyLate.level} levels={Q} />
            </div>
            <TraitPicker name="ml.traits" selected={config.manyLate.traits} />
            <div className="flex flex-wrap items-center gap-2 pt-2">
              คุณลักษณะข้ออื่นที่ว่าง →
              <LevelSelect name="defaultTraitLevel" value={config.defaultTraitLevel} levels={Q} allowEmpty />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              สมรรถนะ (หลักสูตร 2568) ที่ว่าง →
              <LevelSelect name="defaultCompetencyLevel" value={config.defaultCompetencyLevel} levels={C} allowEmpty />
            </div>
          </div>
        </div>

        <Toggle name="rtwFromGrade" defaultChecked={config.rtwFromGrade} title="C. ปุ่ม “อ่าน·คิด·เขียนจากเกรด”">
          เกรด 4, 3.5 → 3 · 3, 2.5, 2 → 2 · 1.5, 1 → 1 · 0 → 0 (ข้าม ร / มส) — ใช้เฉพาะอ่าน·คิด·เขียน ไม่ใช้กับคุณลักษณะ
        </Toggle>

        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={saving}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? "กำลังบันทึก…" : "บันทึกการตั้งค่าตัวช่วย"}
          </button>
          {state.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {state.ok}</span>}
          {state.error && <span className="text-xs font-semibold text-red-600 dark:text-red-400">{state.error}</span>}
        </div>
      </form>
    </section>
  );
}
