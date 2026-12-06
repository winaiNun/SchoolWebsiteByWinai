"use client";

import { useActionState } from "react";
import { createSchool, type CreateSchoolState } from "../actions";
import { SITE_TYPES, SITE_TYPE_KEYS } from "@/core/tenant/site-types";

const input = "rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export function CreateSchoolForm() {
  const [state, action, pending] = useActionState<CreateSchoolState, FormData>(createSchool, {});

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm">
        ประเภทเว็บไซต์
        <select name="siteType" defaultValue="SCHOOL" className={input}>
          {SITE_TYPE_KEYS.map((k) => (
            <option key={k} value={k}>
              {SITE_TYPES[k].label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        รหัสโรงเรียน / รหัสอ้างอิง (10 หลัก)
        <input name="code" required inputMode="numeric" pattern="\d{10}" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ชื่อโรงเรียน / หน่วยงาน / เว็บไซต์
        <input name="name" required className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        URL สั้น / Slug (ไม่บังคับ เช่น spt-bkk1, kru-winai)
        <input name="slug" placeholder="a-z, 0-9, -" className={`${input} font-mono`} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ชื่อผู้ใช้แอดมินโรงเรียน
        <input name="adminId" required defaultValue="admin" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ชื่อ-สกุลแอดมิน (ไม่บังคับ)
        <input name="adminName" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        รหัสผ่านเริ่มต้น (อย่างน้อย 8 ตัว)
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={input} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button
          disabled={pending}
          className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60"
        >
          {pending ? "กำลังบันทึก…" : "เพิ่มโรงเรียน"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}
