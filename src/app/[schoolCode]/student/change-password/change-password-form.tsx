"use client";

import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { changeStudentPassword, type ChangePasswordState } from "./actions";

const inp =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-950";

export function ChangePasswordForm({ schoolCode }: { schoolCode: string }) {
  const [state, action, pending] = useActionState<ChangePasswordState, FormData>(changeStudentPassword.bind(null, schoolCode), {});
  const [show, setShow] = useState(false);
  const type = show ? "text" : "password";

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        รหัสผ่านปัจจุบัน
        <input name="current" type={type} required autoComplete="current-password" className={inp} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)
        <input name="next" type={type} required minLength={8} autoComplete="new-password" className={inp} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        ยืนยันรหัสผ่านใหม่
        <input name="confirm" type={type} required minLength={8} autoComplete="new-password" className={inp} />
      </label>
      <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="h-4 w-4" /> แสดงรหัสผ่าน
      </label>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
        {pending ? "กำลังบันทึก…" : "บันทึกรหัสผ่านใหม่"}
      </button>
    </form>
  );
}
