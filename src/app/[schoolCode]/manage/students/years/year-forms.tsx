"use client";

import { startTransition, useActionState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { AppIcon } from "@/components/icons/registry";
import { confirmDialog } from "@/components/confirm-dialog";
import type { StudentsState } from "../actions";

type TermValue = { number: number; start: string; end: string };
const NAMES: Record<number, string> = { 1: "ภาคเรียนที่ 1", 2: "ภาคเรียนที่ 2", 3: "ภาคฤดูร้อน (ถ้ามี)" };

function TermRows({ terms, numbers }: { terms: TermValue[]; numbers: number[] }) {
  return (
    <div className="flex flex-col gap-2">
      {numbers.map((n) => {
        const t = terms.find((x) => x.number === n);
        return (
          <div key={n} className="grid items-center gap-2 sm:grid-cols-[9rem_1fr_auto_1fr]">
            <span className="text-sm font-medium">{NAMES[n]}</span>
            <ThaiDatePicker name={`start${n}`} value={t?.start ?? ""} placeholder="วันเปิดภาค" />
            <span className="hidden text-zinc-400 sm:block">–</span>
            <ThaiDatePicker name={`end${n}`} value={t?.end ?? ""} placeholder="วันปิดภาค" />
          </div>
        );
      })}
    </div>
  );
}

export function TermsForm({ action, yearId, terms }: { action: (p: StudentsState, f: FormData) => Promise<StudentsState>; yearId: string; terms: TermValue[] }) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form onSubmit={submitWithoutReset(run)} className="flex flex-col gap-3">
      <input type="hidden" name="yearId" value={yearId} />
      <TermRows terms={terms} numbers={[1, 2, 3]} />
      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : "บันทึกภาคเรียน"}
        </button>
        {state.ok && <span role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{state.ok}</span>}
        {state.error && <span role="alert" className="text-sm text-red-700 dark:text-red-400">{state.error}</span>}
      </div>
    </form>
  );
}

export function NewYearForm({
  action,
  to,
  terms,
  promote,
  finish,
}: {
  action: (p: StudentsState, f: FormData) => Promise<StudentsState>;
  to: number;
  terms: TermValue[];
  promote: number;
  finish: number;
}) {
  const [state, run, pending] = useActionState(action, {});
  if (state.ok)
    return (
      <p role="status" className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
        <AppIcon name="check" className="h-4 w-4" /> {state.ok}
      </p>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget); // read now: the event is gone after await
        const ok = await confirmDialog({
          title: `ขึ้นปีการศึกษา ${to}?`,
          message: `เลื่อนชั้นนักเรียน ${promote} คน${data.get("graduate") === "on" && finish ? ` และบันทึกจบช่วงชั้น ${finish} คน` : ""} · ปี ${to} จะเป็นปีปัจจุบัน ยกเลิกได้จนกว่าจะนำเข้า DMC ของปีใหม่`,
          confirmText: "ขึ้นปีใหม่",
          tone: "info",
          icon: "calendar",
        });
        if (ok) startTransition(() => run(data));
      }}
      className="flex flex-col gap-3"
    >
      <p className="text-sm font-medium">ภาคเรียนของปี {to} (แก้ได้ภายหลัง)</p>
      <TermRows terms={terms} numbers={[1, 2]} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="graduate" defaultChecked className="mt-0.5 h-4 w-4" />
        <span>บันทึก “จบช่วงชั้น” ให้นักเรียนชั้นสุดท้ายของแต่ละช่วง (อ.3 ป.6 ม.3 ม.6) {finish} คน — คนที่เรียนต่อที่นี่ (เช่น ม.3 → ม.4) ไฟล์ DMC รอบแรกจะดึงกลับมาเป็น “เรียนต่อ” ให้เอง</span>
      </label>
      {state.error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{state.error}</p>}
      <button disabled={pending} className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
        <AppIcon name="calendar" className="h-4 w-4" /> {pending ? "กำลังสร้างปีใหม่…" : `ขึ้นปีการศึกษา ${to}`}
      </button>
    </form>
  );
}

export function ManualYearForm({
  action,
  suggestedYear,
  hasCurrentRooms,
}: {
  action: (p: StudentsState, f: FormData) => Promise<StudentsState>;
  suggestedYear: number;
  hasCurrentRooms: boolean;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form onSubmit={submitWithoutReset(run)} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">ปีการศึกษา (พ.ศ.)</span>
          <input
            name="year"
            type="number"
            min={2540}
            max={2650}
            defaultValue={suggestedYear}
            required
            className="w-36 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-semibold tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <button
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <AppIcon name="add" className="h-4 w-4" /> {pending ? "กำลังสร้าง…" : "เพิ่มปีการศึกษา"}
        </button>
      </div>
      <div className="flex flex-col gap-1.5 text-sm text-zinc-700 dark:text-zinc-300">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="makeCurrent" className="h-4 w-4" />
          <span>ตั้งเป็นปีการศึกษาปัจจุบันทันที (ไม่ติ๊ก = สร้างไว้เตรียมงานล่วงหน้า)</span>
        </label>
        {hasCurrentRooms && (
          <label className="flex items-center gap-2">
            <input type="checkbox" name="copyClassrooms" defaultChecked className="h-4 w-4" />
            <span>คัดลอกโครงสร้างห้องเรียนจากปีปัจจุบัน (ไว้เปิดรายวิชาและจัดตารางสอนล่วงหน้าก่อนรับนักเรียนใหม่)</span>
          </label>
        )}
      </div>
      {state.ok && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">✓ {state.ok}</p>}
      {state.error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{state.error}</p>}
    </form>
  );
}
