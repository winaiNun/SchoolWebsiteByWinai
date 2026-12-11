"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { copyCourseOfferingsToNewTermAction, type ActionState } from "./actions";
import { TERM_NUMBER_LABELS } from "@/core/academic/meta";
import { submitWithoutReset } from "@/lib/form-submit";
import { btn } from "@/components/backoffice/styles";

const input =
  "rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-2xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

export function TermCopyPanel({
  schoolCode,
  basePath,
  years,
}: {
  schoolCode: string;
  basePath: string;
  years: { id: string; year: number; isCurrent: boolean; classroomCount: number }[];
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(copyCourseOfferingsToNewTermAction, {});
  const currentYear = years.find((y) => y.isCurrent) ?? years[0] ?? null;

  const [fromYearId, setFromYearId] = useState(currentYear?.id ?? "");
  const [fromTerm, setFromTerm] = useState(1);
  const [toYearId, setToYearId] = useState(currentYear?.id ?? "");
  const [toTerm, setToTerm] = useState(2);

  return (
    <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/40 p-5 shadow-2xs dark:border-indigo-900/50 dark:from-indigo-950/30 dark:via-zinc-900 dark:to-sky-950/20">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-indigo-950 dark:text-indigo-200">
            เริ่มภาคเรียนใหม่ / ปีการศึกษาใหม่ (ศูนย์ควบคุมรอบภาคเรียน)
          </h2>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            ปีการศึกษาปัจจุบัน:{" "}
            <b className="text-indigo-700 dark:text-indigo-300">
              {currentYear ? `ปีการศึกษา ${currentYear.year} (${currentYear.classroomCount} ห้องเรียน)` : "ยังไม่ได้สร้างปีการศึกษา"}
            </b>{" "}
            · หากขึ้นปีการศึกษาใหม่ ให้เปิดปีและนำเข้าห้องเรียน/นักเรียนที่เมนู <b>นักเรียน / DMC</b> ก่อน แล้วกลับมาคัดลอกโครงสร้างเปิดสอนด้านล่างได้เลย
          </p>
        </div>
        <Link href={`${basePath}/students`} className={btn("secondary", "sm")}>
          จัดการปีการศึกษา / นำเข้า DMC →
        </Link>
      </div>

      {years.length > 0 && (
        <form onSubmit={submitWithoutReset(action)} className="mt-4 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            คัดลอกโครงสร้างเปิดสอน (รายวิชา + ครูผู้สอน + ห้องเรียน/กลุ่มห้อง) ข้ามภาคเรียนหรือข้ามปีการศึกษาใน 1 คลิก
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            ช่วยประหยัดเวลาเมื่อขึ้นภาคเรียนที่ 2 หรือปีการศึกษาใหม่ — คัดลอกเฉพาะรายการที่ยังไม่มีในปลายทาง (ไม่เขียนทับของเดิม) จากนั้นค่อยปรับแก้บางวิชาแล้วกด Auto-Schedule ใหม่
          </p>
          <input type="hidden" name="schoolCode" value={schoolCode} />
          <div className="mt-3 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="flex flex-col gap-1 text-xs">
              <span>ต้นทาง: ปีการศึกษา</span>
              <select name="fromYearId" value={fromYearId} onChange={(e) => setFromYearId(e.target.value)} className={input}>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    ปีการศึกษา {y.year} {y.isCurrent ? "(ปัจจุบัน)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span>ต้นทาง: ภาคเรียน</span>
              <select name="fromTerm" value={fromTerm} onChange={(e) => setFromTerm(Number(e.target.value))} className={input}>
                {[1, 2, 0].map((t) => (
                  <option key={t} value={t}>
                    {TERM_NUMBER_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span>ปลายทาง: ปีการศึกษา</span>
              <select name="toYearId" value={toYearId} onChange={(e) => setToYearId(e.target.value)} className={input}>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    ปีการศึกษา {y.year} {y.isCurrent ? "(ปัจจุบัน)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span>ปลายทาง: ภาคเรียน</span>
              <select name="toTerm" value={toTerm} onChange={(e) => setToTerm(Number(e.target.value))} className={input}>
                {[1, 2, 0].map((t) => (
                  <option key={t} value={t}>
                    {TERM_NUMBER_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={pending} className={btn("primary", "sm")}>
              {pending ? "กำลังคัดลอก…" : "คัดลอกเปิดสอน (1 คลิก)"}
            </button>
          </div>
          {state.error && <p className="mt-2.5 text-xs text-red-600 dark:text-red-400">{state.error}</p>}
          {state.ok && <p className="mt-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">{state.ok}</p>}
        </form>
      )}
    </section>
  );
}
