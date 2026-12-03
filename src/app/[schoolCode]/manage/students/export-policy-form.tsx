"use client";

import { useActionState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { FIELD_GROUPS, type FieldGroup } from "@/core/students/meta";
import { saveExportPolicy, type StudentsState } from "./actions";

/** Admin: which field groups teachers may export. */
export function ExportPolicyForm({ schoolCode, groups }: { schoolCode: string; groups: string[] }) {
  const [state, action, pending] = useActionState<StudentsState, FormData>(saveExportPolicy.bind(null, schoolCode), {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="rounded-xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-1 font-semibold">สิทธิ์ส่งออกของครู</h2>
      <p className="mb-2 text-xs text-zinc-500">แอดมินส่งออกได้ทุกกลุ่มเสมอ</p>
      {(Object.keys(FIELD_GROUPS) as FieldGroup[]).map((g) => (
        <label key={g} className="flex items-center gap-2">
          <input type="checkbox" name="groups" value={g} defaultChecked={g === "general" || groups.includes(g)} disabled={g === "general"} />
          {FIELD_GROUPS[g].label}
          {g === "sensitive" && <span className="text-xs text-red-600 dark:text-red-400">(ข้อมูลอ่อนไหว)</span>}
        </label>
      ))}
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
