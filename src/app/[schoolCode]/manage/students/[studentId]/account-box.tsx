"use client";

import { useActionState, useState, useTransition } from "react";
import { confirmDialog } from "@/components/confirm-dialog";
import { btn } from "@/components/backoffice/styles";
import { submitWithoutReset } from "@/lib/form-submit";
import { createStudentAccountAction, resetToBirthDateAction, setStudentPasswordAction, type StudentFormState } from "./account-actions";

const STATUS = {
  none: { text: "ยังไม่มีบัญชี", cls: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400" },
  pending: { text: "ยังไม่เปลี่ยนรหัสเริ่มต้น", cls: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  active: { text: "ใช้งานแล้ว", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" },
} as const;

const inp = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

/** Student login account: create, reset to birth date, or admin sets a new password. */
export function StudentAccountBox({
  schoolCode,
  studentId,
  studentCode,
  status,
  hasBirthDate,
}: {
  schoolCode: string;
  studentId: string;
  studentCode: string;
  status: "none" | "pending" | "active";
  hasBirthDate: boolean;
}) {
  const [msg, setMsg] = useState<StudentFormState>({});
  const [busy, startBusy] = useTransition();
  const [showSet, setShowSet] = useState(false);
  const [setState, setAction, setting] = useActionState<StudentFormState, FormData>(setStudentPasswordAction.bind(null, schoolCode, studentId), {});
  const [show, setShow] = useState(false);

  const run = (fn: () => Promise<StudentFormState>) =>
    startBusy(async () => {
      setMsg(await fn().catch(() => ({ error: "เชื่อมต่อไม่สำเร็จ" })));
    });

  async function reset() {
    const ok = await confirmDialog({
      title: "รีเซ็ตรหัสผ่านเป็นวันเกิด?",
      message: "นักเรียนต้องตั้งรหัสใหม่เมื่อเข้าระบบ · อุปกรณ์ที่เข้าระบบอยู่จะถูกออกจากระบบ",
      confirmText: "รีเซ็ต",
    });
    if (ok) run(() => resetToBirthDateAction(schoolCode, studentId));
  }

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-3 font-semibold">บัญชีเข้าระบบผู้เรียน</h2>
      <dl className="flex flex-col gap-2 text-sm">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-zinc-500">สถานะ</dt>
          <dd>
            <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS[status].cls}`}>{STATUS[status].text}</span>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-zinc-500">ชื่อผู้ใช้</dt>
          <dd className="font-mono">{studentCode}</dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-col gap-2">
        {status === "none" ? (
          <>
            <button type="button" disabled={busy || !hasBirthDate} onClick={() => run(() => createStudentAccountAction(schoolCode, studentId))} className={btn("primary", "sm")}>
              {busy ? "กำลังสร้าง…" : "สร้างบัญชี"}
            </button>
            {!hasBirthDate && <p className="text-xs text-amber-700 dark:text-amber-400">ต้องมีวันเกิดก่อน (ใช้เป็นรหัสผ่านเริ่มต้น) — แก้ได้ที่ “ข้อมูลพื้นฐาน”</p>}
          </>
        ) : (
          <>
            <button type="button" disabled={busy || !hasBirthDate} onClick={reset} className={btn("secondary", "sm")} title={hasBirthDate ? "" : "ไม่มีวันเกิด"}>
              {busy ? "กำลังรีเซ็ต…" : "รีเซ็ตเป็นวันเกิด"}
            </button>
            <button type="button" onClick={() => setShowSet((v) => !v)} className={btn("secondary", "sm")}>
              {showSet ? "ปิด" : "ตั้งรหัสผ่านใหม่เอง"}
            </button>
          </>
        )}
      </div>

      {showSet && status !== "none" && (
        <form onSubmit={submitWithoutReset(setAction)} className="mt-3 flex flex-col gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <label className="text-xs font-medium">
            รหัสผ่านใหม่ (8 ตัวขึ้นไป)
            <input name="password" type={show ? "text" : "password"} required minLength={8} autoComplete="new-password" className={inp} />
          </label>
          <label className="text-xs font-medium">
            ยืนยันรหัสผ่าน
            <input name="confirm" type={show ? "text" : "password"} required minLength={8} autoComplete="new-password" className={inp} />
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> แสดงรหัสผ่าน
          </label>
          <label className="flex items-start gap-2 text-xs">
            <input type="checkbox" name="mustChange" defaultChecked className="mt-0.5" /> ให้นักเรียนเปลี่ยนรหัสเองเมื่อเข้าระบบครั้งถัดไป (แนะนำ)
          </label>
          <button type="submit" disabled={setting} className={btn("primary", "sm")}>
            {setting ? "กำลังบันทึก…" : "บันทึกรหัสผ่าน"}
          </button>
          <Msg state={setState} />
        </form>
      )}

      <Msg state={msg} />
    </section>
  );
}

function Msg({ state }: { state: StudentFormState }) {
  if (!state.ok && !state.error) return null;
  return (
    <p role="status" className={`mt-2 text-xs ${state.error ? "text-red-600 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`}>
      {state.error ?? state.ok}
    </p>
  );
}
