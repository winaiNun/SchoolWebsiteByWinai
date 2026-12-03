"use client";

import { useActionState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { EVENT_KIND, MANUAL_EVENTS } from "@/core/students/meta";
import { recordStudentEvent, type StudentsState } from "../actions";

const input = "rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export function StudentEventForm({ schoolCode, studentId, today }: { schoolCode: string; studentId: string; today: string }) {
  const [state, action, pending] = useActionState<StudentsState, FormData>(recordStudentEvent.bind(null, schoolCode), {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-2 text-sm">
      <input type="hidden" name="studentId" value={studentId} />
      <label className="flex flex-col gap-1">
        เหตุการณ์
        <select name="kind" className={input} defaultValue="">
          <option value="" disabled>
            — เลือก —
          </option>
          {MANUAL_EVENTS.map((k) => (
            <option key={k} value={k}>
              {EVENT_KIND[k]}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-col gap-1">
        วันที่
        <ThaiDatePicker name="date" value={today} allowClear={false} />
      </div>
      <label className="flex flex-col gap-1">
        เลขที่หนังสือ (ถ้ามี)
        <input name="reference" maxLength={100} className={input} />
      </label>
      <label className="flex flex-col gap-1">
        หมายเหตุ / เหตุผล
        <textarea name="note" maxLength={300} rows={2} className={input} />
      </label>
      <div className="flex items-center gap-2">
        <button disabled={pending} className="rounded-md bg-blue-700 px-4 py-1.5 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
          บันทึก
        </button>
        {state.ok && <span className="text-green-700 dark:text-green-400">✓ {state.ok}</span>}
        {state.error && <span className="text-red-600 dark:text-red-400">{state.error}</span>}
      </div>
    </form>
  );
}
