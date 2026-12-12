"use client";

import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { ThaiIdInput } from "@/components/thai-id-input";
import { saveStudentGpaxProfile, type StudentsState } from "../actions";

type ContactInit = {
  prefix: string | null;
  firstName: string | null;
  lastName: string | null;
  occupation: string | null;
  relation: string | null;
  phone: string | null;
  nationalIdLast4: string | null;
};

const inp =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 dark:border-zinc-700 dark:bg-zinc-900";

export function GpaxProfileForm({
  schoolCode,
  studentId,
  initial,
}: {
  schoolCode: string;
  studentId: string;
  initial: {
    studentNationalIdLast4: string | null;
    firstNameEn: string | null;
    lastNameEn: string | null;
    phone: string | null;
    email: string | null;
    previousSchool: string | null;
    profileVerifiedAt: string | null;
    father: ContactInit | null;
    mother: ContactInit | null;
    guardian: ContactInit | null;
  };
}) {
  const [state, action, pending] = useActionState<StudentsState, FormData>(
    saveStudentGpaxProfile.bind(null, schoolCode),
    {},
  );

  // Pre-tick when the saved guardian is the same person as the father / mother
  const same = (a: ContactInit | null, b: ContactInit | null) =>
    Boolean(a?.firstName && b?.firstName && a.firstName === b.firstName && (a.lastName ?? "") === (b.lastName ?? ""));
  const [guardianFrom, setGuardianFrom] = useState<"" | "FATHER" | "MOTHER">(
    same(initial.guardian, initial.father) ? "FATHER" : same(initial.guardian, initial.mother) ? "MOTHER" : "",
  );

  const missing: string[] = [];
  if (!initial.studentNationalIdLast4) missing.push("เลขบัตร 13 หลักนักเรียน");
  if (!initial.firstNameEn || !initial.lastNameEn) missing.push("ชื่อ–สกุลภาษาอังกฤษ");
  if (!initial.father?.nationalIdLast4) missing.push("เลขบัตรประชาชนบิดา");
  if (!initial.mother?.nationalIdLast4) missing.push("เลขบัตรประชาชนมารดา");

  return (
    <form
      onSubmit={submitWithoutReset(action)}
      className="flex flex-col gap-5 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <input type="hidden" name="studentId" value={studentId} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">ข้อมูลทะเบียนสมบูรณ์ (สำหรับส่ง GPAX / ปพ.1)</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            เลขประจำตัวประชาชนทุกช่องตรวจสอบสูตรคำนวณหลักที่ 13 (Mod 11) + กันซ้ำ + เข้ารหัส AES-256 อัตโนมัติ
          </p>
        </div>
        {missing.length === 0 ? (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            ✓ ข้อมูลพร้อมส่ง GPAX
          </span>
        ) : (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            ยังขาด {missing.length} รายการ
          </span>
        )}
      </div>

      {missing.length > 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          รายการที่ยังขาดสำหรับส่ง GPAX / ปพ.1: <b>{missing.join(", ")}</b>
        </p>
      )}

      {/* Student GPAX fields */}
      <div className="grid gap-3 sm:grid-cols-2">
        <ThaiIdInput
          name="studentNationalId"
          label="เลขประจำตัวประชาชน 13 หลัก / รหัส G (นักเรียน)"
          allowGCode
          existingLast4={initial.studentNationalIdLast4}
        />
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">โรงเรียนเดิม (สำหรับ ปพ.1)</span>
          <input name="previousSchool" defaultValue={initial.previousSchool ?? ""} placeholder="เช่น โรงเรียนบ้านตัวอย่าง" className={inp} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">ชื่อภาษาอังกฤษ (First Name)</span>
          <input name="firstNameEn" defaultValue={initial.firstNameEn ?? ""} placeholder="e.g. Somchai" className={inp} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">นามสกุลภาษาอังกฤษ (Last Name)</span>
          <input name="lastNameEn" defaultValue={initial.lastNameEn ?? ""} placeholder="e.g. Jaidee" className={inp} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">เบอร์โทรศัพท์นักเรียน</span>
          <input name="studentPhone" defaultValue={initial.phone ?? ""} placeholder="08x-xxx-xxxx" className={inp} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">อีเมลนักเรียน</span>
          <input name="studentEmail" type="email" defaultValue={initial.email ?? ""} placeholder="student@example.com" className={inp} />
        </label>
      </div>

      <input type="hidden" name="guardianFrom" value={guardianFrom} />

      {/* Father / Mother / Guardian blocks */}
      {(
        [
          { key: "father", title: "ข้อมูลบิดา (ใช้ส่ง GPAX)", data: initial.father, showRelation: false },
          { key: "mother", title: "ข้อมูลมารดา (ใช้ส่ง GPAX)", data: initial.mother, showRelation: false },
          { key: "guardian", title: "ข้อมูลผู้ปกครอง", data: initial.guardian, showRelation: true },
        ] as const
      ).map(({ key, title, data, showRelation }) => (
        <div key={key} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{title}</h3>
            {key !== "guardian" && (
              <label className="flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 dark:bg-blue-500/10 dark:text-blue-300">
                <input
                  type="checkbox"
                  checked={guardianFrom === (key === "father" ? "FATHER" : "MOTHER")}
                  onChange={(e) => setGuardianFrom(e.target.checked ? (key === "father" ? "FATHER" : "MOTHER") : "")}
                  className="h-3.5 w-3.5"
                />
                {key === "father" ? "บิดา" : "มารดา"}เป็นผู้ปกครอง
              </label>
            )}
          </div>
          {key === "guardian" && guardianFrom ? (
            <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900 dark:bg-blue-500/10 dark:text-blue-200">
              ผู้ปกครองคือ<b>{guardianFrom === "FATHER" ? "บิดา" : "มารดา"}</b> — เมื่อกดบันทึก ระบบจะคัดลอกชื่อ เลขบัตร เบอร์โทร และอาชีพจากข้อมูล
              {guardianFrom === "FATHER" ? "บิดา" : "มารดา"}มาใส่ให้ (ความเกี่ยวข้อง = {guardianFrom === "FATHER" ? "บิดา" : "มารดา"})
            </p>
          ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs text-zinc-500">คำนำหน้า</span>
              <input name={`${key}Prefix`} defaultValue={data?.prefix ?? ""} placeholder="นาย / นาง / น.ส." className={inp} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-zinc-500">ชื่อ</span>
              <input name={`${key}FirstName`} defaultValue={data?.firstName ?? ""} className={inp} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-zinc-500">นามสกุล</span>
              <input name={`${key}LastName`} defaultValue={data?.lastName ?? ""} className={inp} />
            </label>
            <ThaiIdInput
              name={`${key}NationalId`}
              label="เลขบัตรประชาชน 13 หลัก"
              existingLast4={data?.nationalIdLast4}
              className="sm:col-span-2"
            />
            <label className="flex flex-col gap-1">
              <span className="text-xs text-zinc-500">เบอร์โทรศัพท์</span>
              <input name={`${key}Phone`} defaultValue={data?.phone ?? ""} placeholder="08x-xxx-xxxx" className={inp} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-zinc-500">อาชีพ</span>
              <input name={`${key}Occupation`} defaultValue={data?.occupation ?? ""} className={inp} />
            </label>
            {showRelation && (
              <label className="flex flex-col gap-1">
                <span className="text-xs text-zinc-500">ความเกี่ยวข้องกับนักเรียน</span>
                <input name="guardianRelation" defaultValue={data?.relation ?? ""} placeholder="บิดา / มารดา / ยาย" className={inp} />
              </label>
            )}
          </div>
          )}
        </div>
      ))}

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="markVerified" defaultChecked={Boolean(initial.profileVerifiedAt)} className="h-4 w-4" />
        <span>ยืนยันข้อมูลผ่านการตรวจสอบจากครูทะเบียนแล้ว (ป้องกัน DMC รอบถัดไปเขียนทับด้วยค่าว่าง)</span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={pending}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {pending ? "กำลังบันทึก…" : "บันทึกข้อมูลทะเบียน / GPAX"}
        </button>
        {state.ok && <span role="status" className="text-sm text-emerald-700 dark:text-emerald-400">✓ {state.ok}</span>}
        {state.error && <span role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</span>}
      </div>
    </form>
  );
}
