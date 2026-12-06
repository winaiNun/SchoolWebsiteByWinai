"use client";

import { useActionState, useState } from "react";
import { addUser, type AddUserState } from "./actions";

const field = "rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export type UnlinkedStaffOption = { id: string; name: string; position: string };

export function AddUserForm({ schoolCode, unlinkedStaff }: { schoolCode: string; unlinkedStaff: UnlinkedStaffOption[] }) {
  const [state, action, pending] = useActionState<AddUserState, FormData>(addUser, {});
  const [staffId, setStaffId] = useState("");
  const [name, setName] = useState("");

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="schoolCode" value={schoolCode} />

      {unlinkedStaff.length > 0 && (
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          ผูกกับบุคลากรในทำเนียบ (ไม่บังคับ · เลือกแล้วเติมชื่อให้อัตโนมัติ)
          <select
            name="staffId"
            value={staffId}
            onChange={(e) => {
              const id = e.target.value;
              setStaffId(id);
              const found = unlinkedStaff.find((s) => s.id === id);
              if (found) setName(found.name);
            }}
            className={field}
          >
            <option value="">— ไม่ผูกกับทำเนียบบุคลากร (สร้างเฉพาะบัญชีล็อกอิน) —</option>
            {unlinkedStaff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.position})
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="flex flex-col gap-1 text-sm">
        ชื่อผู้ใช้ (ใช้ล็อกอิน)
        <input name="localId" required pattern="[a-zA-Z0-9._\-]{1,40}" placeholder="เช่น somchai" className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ชื่อ-สกุล
        <input name="name" required value={name} onChange={(e) => setName(e.target.value)} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        บทบาท
        <select name="role" className={field} defaultValue="TEACHER">
          <option value="TEACHER">ครู (เขียนข่าว ส่งขออนุมัติ / รับมอบหมายสิทธิ์)</option>
          <option value="SCHOOL_ADMIN">แอดมินโรงเรียน</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        รหัสผ่านเริ่มต้น (อย่างน้อย 8 ตัว)
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={field} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังเพิ่ม…" : staffId ? "เพิ่มผู้ใช้และผูกบุคลากร" : "เพิ่มผู้ใช้"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}
