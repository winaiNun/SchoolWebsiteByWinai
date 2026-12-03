"use client";

import { useActionState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { SELF_EDIT_FIELDS, type SelfEditField } from "@/core/students/meta";
import { saveSelfEditPolicy, type StudentsState } from "./actions";

/** Admin: parts of the record students may edit themselves (takes effect with student accounts). */
export function SelfEditPolicyForm({ schoolCode, fields, approval }: { schoolCode: string; fields: string[]; approval: boolean }) {
  const [state, action, pending] = useActionState<StudentsState, FormData>(saveSelfEditPolicy.bind(null, schoolCode), {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="rounded-xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-1 font-semibold">ให้นักเรียนแก้ประวัติเอง</h2>
      <p className="mb-2 text-xs text-zinc-500">เริ่มใช้เมื่อเปิดบัญชีนักเรียน · ไม่เลือก = แก้เองไม่ได้</p>
      {(Object.keys(SELF_EDIT_FIELDS) as SelfEditField[]).map((f) => (
        <label key={f} className="flex items-center gap-2 py-0.5">
          <input type="checkbox" name="fields" value={f} defaultChecked={fields.includes(f)} />
          {SELF_EDIT_FIELDS[f].label}
          {SELF_EDIT_FIELDS[f].dmc && <span className="text-[11px] text-amber-700 dark:text-amber-400" title="ข้อมูลนี้มาจาก DMC ด้วย การนำเข้ารอบถัดไปจะเขียนทับ ถ้าไม่ได้แก้ใน DMC">DMC</span>}
        </label>
      ))}
      <label className="mt-2 flex items-start gap-2 border-t border-zinc-100 pt-2 dark:border-zinc-800">
        <input type="checkbox" name="approval" defaultChecked={approval} className="mt-0.5" />
        <span>
          ต้องมีครู/แอดมินอนุมัติก่อน
          <span className="block text-xs text-zinc-500">แนะนำให้เปิดไว้ — ข้อมูลเดิมไม่เปลี่ยนจนกว่าจะอนุมัติ</span>
        </span>
      </label>
      <p className="mt-2 text-[11px] text-zinc-500">ป้าย DMC = ข้อมูลที่ DMC ส่งมาด้วย การนำเข้ารอบถัดไปจะเขียนทับ ถ้าไม่ได้แก้ใน DMC</p>
      <div className="mt-2 flex items-center gap-2">
        <button disabled={pending} className="rounded-md border border-zinc-300 px-3 py-1 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800">
          บันทึก
        </button>
        {state.ok && <span className="text-xs text-green-700 dark:text-green-400">✓ {state.ok}</span>}
        {state.error && <span className="text-xs text-red-600 dark:text-red-400">{state.error}</span>}
      </div>
    </form>
  );
}
