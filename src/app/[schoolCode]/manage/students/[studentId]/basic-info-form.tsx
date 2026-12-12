"use client";

import { useActionState, useEffect, useState } from "react";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { btn } from "@/components/backoffice/styles";
import { submitWithoutReset } from "@/lib/form-submit";
import { updateStudentBasicInfo, type StudentFormState } from "./account-actions";

export type BasicInfo = {
  prefix: string | null;
  firstName: string;
  lastName: string;
  gender: "MALE" | "FEMALE" | null;
  birthDate: string | null; // YYYY-MM-DD
  nationality: string | null;
  ethnicity: string | null;
  religion: string | null;
  bloodGroup: string | null;
  houseNo: string | null;
  moo: string | null;
  road: string | null;
  subdistrict: string | null;
  district: string | null;
  province: string | null;
};

const inp = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

/** Edit the DMC basic info (admin). Opened from the "ข้อมูลพื้นฐาน" card. */
export function BasicInfoForm({ schoolCode, studentId, initial, onDone }: { schoolCode: string; studentId: string; initial: BasicInfo; onDone: (saved?: string) => void }) {
  const [state, action, pending] = useActionState<StudentFormState, FormData>(updateStudentBasicInfo.bind(null, schoolCode, studentId), {});
  const [birth, setBirth] = useState(initial.birthDate ?? "");
  useEffect(() => {
    if (state.ok) onDone(state.ok);
  }, [state, onDone]);

  const text = (name: keyof BasicInfo, label: string, opts: { required?: boolean; span?: string } = {}) => (
    <label className={`flex flex-col gap-1 text-xs font-medium ${opts.span ?? ""}`}>
      {label}
      <input name={name} defaultValue={(initial[name] as string | null) ?? ""} required={opts.required} className={inp} />
    </label>
  );

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-3">
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
        ⚠ ข้อมูลส่วนนี้มาจาก DMC — <b>การนำเข้า DMC รอบถัดไปจะเขียนทับ</b> ค่าที่แก้ที่นี่ จึงควรแก้ในระบบ DMC ให้ตรงกันด้วย
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {text("prefix", "คำนำหน้าชื่อ")}
        {text("firstName", "ชื่อ", { required: true })}
        {text("lastName", "นามสกุล", { required: true })}
        <label className="flex flex-col gap-1 text-xs font-medium">
          เพศ
          <select name="gender" defaultValue={initial.gender ?? ""} className={inp}>
            <option value="">—</option>
            <option value="MALE">ชาย</option>
            <option value="FEMALE">หญิง</option>
          </select>
        </label>
        <div className="flex flex-col gap-1 text-xs font-medium">
          วันเกิด
          <ThaiDatePicker name="birthDate" value={birth} onChange={setBirth} minYear={1990} placeholder="เลือกวันเกิด" />
        </div>
        <label className="flex flex-col gap-1 text-xs font-medium">
          กลุ่มเลือด
          <select name="bloodGroup" defaultValue={initial.bloodGroup ?? ""} className={inp}>
            <option value="">ไม่ทราบ</option>
            {["A", "B", "AB", "O"].map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        {text("nationality", "สัญชาติ")}
        {text("ethnicity", "เชื้อชาติ")}
        {text("religion", "ศาสนา")}
        {text("houseNo", "บ้านเลขที่")}
        {text("moo", "หมู่")}
        {text("road", "ถนน/ซอย")}
        {text("subdistrict", "ตำบล")}
        {text("district", "อำเภอ")}
        {text("province", "จังหวัด")}
      </div>
      {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={btn("primary", "sm")}>
          {pending ? "กำลังบันทึก…" : "บันทึก"}
        </button>
        <button type="button" onClick={() => onDone()} className={btn("ghost", "sm")}>
          ยกเลิก
        </button>
      </div>
    </form>
  );
}

/** "ข้อมูลพื้นฐาน" card: server-rendered details, with an edit button for the admin. */
export function BasicInfoCard({
  schoolCode,
  studentId,
  initial,
  source,
  children,
}: {
  schoolCode: string;
  studentId: string;
  initial: BasicInfo;
  source: React.ReactNode;
  children: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">ข้อมูลพื้นฐาน</h2>
          <p className="text-xs text-zinc-500">{source}</p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setSaved(null);
              setEditing(true);
            }}
            className={btn("secondary", "sm")}
          >
            แก้ไข
          </button>
        )}
      </div>
      {editing ? (
        <BasicInfoForm
          schoolCode={schoolCode}
          studentId={studentId}
          initial={initial}
          onDone={(msg) => {
            setEditing(false);
            setSaved(msg ?? null);
          }}
        />
      ) : (
        <>
          {saved && <p className="mb-3 text-xs text-emerald-700 dark:text-emerald-400">✓ {saved}</p>}
          {children}
        </>
      )}
    </section>
  );
}
