"use client";

import { useActionState } from "react";
import { savePlan, type PlanActionState } from "./actions";
import { MODULE_KEYS, MODULES } from "@/core/site/modules";
import { submitWithoutReset } from "@/lib/form-submit";
import { btn } from "@/components/backoffice/styles";

const input = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export function PlanForm({
  initial,
}: {
  initial?: {
    id: string;
    code: string;
    name: string;
    description: string | null;
    rank: number;
    storageQuotaMb: number;
    includedModules: string[];
  };
}) {
  const [state, action, pending] = useActionState<PlanActionState, FormData>(savePlan, {});
  const isEdit = Boolean(initial);

  return (
    <form
      action={isEdit ? undefined : action}
      onSubmit={isEdit ? submitWithoutReset(action) : undefined}
      className="grid gap-3 sm:grid-cols-2"
    >
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <label className="flex flex-col gap-1 text-sm">
        <span>รหัสแพ็กเกจ (ภาษาอังกฤษ)</span>
        <input
          name="code"
          required
          defaultValue={initial?.code ?? ""}
          readOnly={isEdit}
          placeholder="เช่น pro, plus"
          className={`${input} font-mono ${isEdit ? "opacity-60" : ""}`}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>ชื่อแพ็กเกจ</span>
        <input name="name" required defaultValue={initial?.name ?? ""} placeholder="เช่น แพ็กเกจโปร (Pro)" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>ระดับสิทธิ์ (Rank — ยิ่งสูงยิ่งปลดล็อกสื่อระดับล่างได้)</span>
        <input name="rank" type="number" min={0} max={999} required defaultValue={initial?.rank ?? 10} className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>โควตาพื้นที่เก็บไฟล์ (MB)</span>
        <input name="storageQuotaMb" type="number" min={100} required defaultValue={initial?.storageQuotaMb ?? 5120} className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>คำอธิบายสั้น ๆ</span>
        <input name="description" defaultValue={initial?.description ?? ""} placeholder="อธิบายสิ่งที่รวมในแพ็กเกจนี้" className={input} />
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-medium">ระบบย่อยที่รวมในแพ็กเกจ</legend>
        <div className="flex flex-wrap gap-2">
          {MODULE_KEYS.map((k) => (
            <label
              key={k}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs dark:border-zinc-700"
            >
              <input
                type="checkbox"
                name="includedModules"
                value={k}
                defaultChecked={initial ? initial.includedModules.includes(k) : MODULES[k].default}
              />
              <span>{MODULES[k].label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={btn("primary", "sm")}>
          {pending ? "กำลังบันทึก…" : isEdit ? "บันทึกการแก้ไข" : "เพิ่มแพ็กเกจ"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}
