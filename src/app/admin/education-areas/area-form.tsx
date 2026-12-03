"use client";

import { useActionState } from "react";
import { AREA_KINDS } from "@/core/school-info/meta";
import { createEducationArea, type InfoState } from "../schools/actions";

const input = "rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

/** "Create" form: clearing after save is what we want, so plain `action` is fine here. */
export function AreaForm({ provinces }: { provinces: { code: number; name: string }[] }) {
  const [state, action, pending] = useActionState<InfoState, FormData>(createEducationArea, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[8rem_1fr_12rem_auto] sm:items-end">
      <label className="flex flex-col gap-1 text-sm">
        ประเภท
        <select name="kind" required className={input}>
          {Object.entries(AREA_KINDS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ชื่อ
        <input name="name" required placeholder="เช่น สพม.นครราชสีมา" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        จังหวัด
        <select name="provinceCode" className={input}>
          <option value="">— ไม่ระบุ —</option>
          {provinces.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <button disabled={pending} className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
        เพิ่ม
      </button>
      {(state.error || state.ok) && (
        <p className={`text-sm sm:col-span-4 ${state.error ? "text-red-600 dark:text-red-400" : "text-green-700 dark:text-green-400"}`}>
          {state.error ?? state.ok}
        </p>
      )}
    </form>
  );
}
