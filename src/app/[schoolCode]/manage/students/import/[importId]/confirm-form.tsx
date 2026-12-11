"use client";

import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { MISSING_ACTIONS } from "@/core/students/dmc-import-meta";
import { confirmDmcImport, type StudentsState } from "../../actions";

type MissingView = { studentId: string; name: string; code: string; label: string; year: number | null; finalGrade: boolean };
const input = "rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";

/** Missing-student choices + final confirm (one transaction on the server). */
export function ConfirmImportForm({
  schoolCode,
  importId,
  missing,
  finalCount,
  needSchoolConfirm,
  fileSchoolCode,
  disabled,
  total,
}: {
  schoolCode: string;
  importId: string;
  missing: MissingView[];
  finalCount: number;
  needSchoolConfirm: boolean;
  fileSchoolCode: string | null;
  disabled: boolean;
  total: number;
}) {
  const [state, action, pending] = useActionState<StudentsState, FormData>(confirmDmcImport.bind(null, schoolCode), {});
  const [mode, setMode] = useState<"sync" | "stats-only">("sync");
  const others = missing.length - finalCount;

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={importId} />
      <input type="hidden" name="mode" value={mode} />

      <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="font-semibold">เลือกรูปแบบการนำเข้า DMC</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode("sync")}
            className={`rounded-lg border p-3 text-left text-sm transition ${
              mode === "sync"
                ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:bg-blue-950/40"
                : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/50"
            }`}
          >
            <span className="block font-semibold">1. กระทบยอดและซิงก์ทะเบียนนักเรียน (แนะนำ)</span>
            <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">
              อัปเดตทะเบียนนักเรียน ห้องเรียน + เก็บยอดสารสนเทศ DMC (รักษาเลขบัตรผู้ปกครอง/ข้อมูล GPAX เดิมไว้ไม่ให้หาย)
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMode("stats-only")}
            className={`rounded-lg border p-3 text-left text-sm transition ${
              mode === "stats-only"
                ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:bg-blue-950/40"
                : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/50"
            }`}
          >
            <span className="block font-semibold">2. เก็บยอดสารสนเทศ DMC เท่านั้น (10 มิ.ย. / 10 พ.ย.)</span>
            <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">
              บันทึกเฉพาะตัวเลขสถิติทางการ ณ วันที่ยืนยัน โดยไม่แก้ไขห้องเรียน สถานะ หรือทะเบียนเรียนที่ครูจัดไว้แล้ว
            </span>
          </button>
        </div>
      </section>

      {mode === "sync" && missing.length > 0 && (
        <section id="missing" className="rounded-xl border border-orange-200 bg-white p-4 dark:border-orange-900 dark:bg-zinc-900">
          <h2 className="font-semibold">นักเรียนที่ไม่มีชื่อในไฟล์นี้ ({missing.length})</h2>
          <p className="mb-3 text-sm text-zinc-500">ระบบไม่เปลี่ยนสถานะเองอัตโนมัติ — เลือกว่าจะบันทึกอย่างไร (แก้รายคนภายหลังได้ที่หน้านักเรียน)</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {finalCount > 0 && (
              <label className="flex flex-col gap-1 text-sm">
                เรียนชั้นสุดท้ายของช่วงชั้นในปีก่อน (ป.6/ม.3/ม.6) — {finalCount} คน
                <select name="missingFinal" defaultValue="GRADUATED" className={input}>
                  {Object.entries(MISSING_ACTIONS).map(([k, t]) => (
                    <option key={k} value={k}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {others > 0 && (
              <label className="flex flex-col gap-1 text-sm">
                คนอื่น ๆ — {others} คน
                <select name="missingOther" defaultValue="KEEP" className={input}>
                  {Object.entries(MISSING_ACTIONS).map(([k, t]) => (
                    <option key={k} value={k}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-blue-700 dark:text-blue-400">ดูรายชื่อ</summary>
            <ul className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
              {missing.slice(0, 300).map((m) => (
                <li key={m.studentId} className="flex gap-2">
                  <span className="w-14 shrink-0 font-mono text-zinc-500">{m.code}</span>
                  <span className="flex-1 truncate">{m.name}</span>
                  <span className="shrink-0 text-zinc-500">
                    {m.label}
                    {m.year ? ` (${m.year})` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}

      <section className="rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/40">
        {needSchoolConfirm && (
          <label className="mb-3 flex items-start gap-2 text-sm">
            <input type="checkbox" name="confirmSchool" className="mt-1" />
            <span>
              ยืนยันว่าไฟล์นี้เป็นรายชื่อนักเรียนของโรงเรียนนี้{fileSchoolCode && <> (รหัสโรงเรียนในไฟล์ <b>{fileSchoolCode}</b> — ครั้งต่อไประบบจะตรวจรหัสนี้ให้อัตโนมัติ)</>}
            </span>
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={pending || disabled} className="rounded-md bg-blue-700 px-5 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50">
            {pending ? "กำลังบันทึก…" : `ยืนยันนำเข้า ${total.toLocaleString("th-TH")} คน`}
          </button>
          {state.error && <span className="text-sm text-red-600 dark:text-red-400">{state.error}</span>}
        </div>
        <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">บันทึกทั้งหมดในครั้งเดียว ถ้ามีข้อผิดพลาดจะไม่มีข้อมูลใดถูกเปลี่ยน · ระบบเก็บภาพนิ่ง “ข้อมูล ณ วันที่” ไว้ทำสารสนเทศ</p>
      </section>
    </form>
  );
}
