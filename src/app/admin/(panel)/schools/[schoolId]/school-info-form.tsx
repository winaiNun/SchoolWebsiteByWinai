"use client";

import { useActionState } from "react";
import Link from "next/link";
import { submitWithoutReset } from "@/lib/form-submit";
import { ThaiAddressPicker } from "@/components/thai-address-picker";
import { AFFILIATIONS, AREA_KINDS, SCHOOL_LEVELS, SCHOOL_SIZES, type AreaKind } from "@/core/school-info/meta";
import { SITE_TYPES, SITE_TYPE_KEYS, type SiteTypeKey } from "@/core/tenant/site-types";
import { saveSchoolInfo, type InfoState } from "../actions";

const input = "rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const field = "flex flex-col gap-1 text-sm";

export type SchoolInfoValues = {
  id: string;
  name: string;
  siteType: SiteTypeKey;
  slug: string;
  status: "ACTIVE" | "GRACE" | "SUSPENDED";
  affiliation: string;
  size: string;
  levels: string[];
  addressLine: string;
  province: number | null;
  district: number | null;
  subdistrict: number | null;
  educationAreaId: string;
  latlng: string;
  coordinatorName: string;
  coordinatorPhone: string;
  coordinatorEmail: string;
};

export function SchoolInfoForm({
  values,
  provinces,
  areas,
}: {
  values: SchoolInfoValues;
  provinces: { code: number; name: string }[];
  areas: { id: string; kind: AreaKind; name: string; province: string | null }[];
}) {
  const [state, action, pending] = useActionState<InfoState, FormData>(saveSchoolInfo, {});

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-6">
      <input type="hidden" name="id" value={values.id} />

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 font-semibold">ข้อมูลหลัก</legend>
        <label className={field}>
          ชื่อโรงเรียน / หน่วยงาน / เว็บไซต์
          <input name="name" required defaultValue={values.name} className={input} />
        </label>
        <label className={field}>
          ประเภทเว็บไซต์
          <select name="siteType" defaultValue={values.siteType} className={input}>
            {SITE_TYPE_KEYS.map((k) => (
              <option key={k} value={k}>
                {SITE_TYPES[k].label}
              </option>
            ))}
          </select>
        </label>
        <label className={field}>
          URL สั้น / Slug (ไม่บังคับ เช่น spt-bkk1, kru-winai)
          <input name="slug" defaultValue={values.slug} placeholder="a-z, 0-9, -" className={`${input} font-mono`} />
        </label>
        <label className={field}>
          สถานะการใช้งาน
          <select name="status" defaultValue={values.status} className={input}>
            <option value="ACTIVE">ใช้งาน</option>
            <option value="GRACE">ผ่อนผัน</option>
            <option value="SUSPENDED">ระงับ</option>
          </select>
        </label>
        <label className={field}>
          สังกัด
          <select name="affiliation" defaultValue={values.affiliation} className={input}>
            <option value="">— ไม่ระบุ —</option>
            {Object.entries(AFFILIATIONS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className={field}>
          ขนาดโรงเรียน
          <select name="size" defaultValue={values.size} className={input}>
            <option value="">— ไม่ระบุ —</option>
            {Object.entries(SCHOOL_SIZES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1 text-sm sm:col-span-2">
          ระดับที่เปิดสอน
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {Object.entries(SCHOOL_LEVELS).map(([k, v]) => (
              <label key={k} className="flex items-center gap-1.5">
                <input type="checkbox" name="levels" value={k} defaultChecked={values.levels.includes(k)} /> {v}
              </label>
            ))}
          </div>
        </div>
        <label className={`${field} sm:col-span-2`}>
          เขตพื้นที่การศึกษา
          <select name="educationAreaId" defaultValue={values.educationAreaId} className={input}>
            <option value="">— ไม่ระบุ —</option>
            {(Object.keys(AREA_KINDS) as AreaKind[]).map((kind) => (
              <optgroup key={kind} label={AREA_KINDS[kind]}>
                {areas
                  .filter((a) => a.kind === kind)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                      {a.province ? ` (${a.province})` : ""}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <span className="text-xs text-zinc-500">
            ไม่มีในรายการ? เพิ่มที่{" "}
            <Link href="/admin/education-areas" className="text-blue-700 underline dark:text-blue-400">
              เขตพื้นที่การศึกษา
            </Link>
          </span>
        </label>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-semibold">ที่ตั้ง</legend>
        <label className={field}>
          เลขที่ หมู่ ถนน
          <input name="addressLine" defaultValue={values.addressLine} placeholder="เช่น 99 หมู่ 1 ถนนมิตรภาพ" className={input} />
        </label>
        <ThaiAddressPicker
          provinces={provinces}
          initial={{ province: values.province, district: values.district, subdistrict: values.subdistrict }}
          selectClassName={input}
        />
        <label className={field}>
          พิกัด (ละติจูด, ลองจิจูด)
          <input name="latlng" defaultValue={values.latlng} placeholder="15.2470, 102.2629" className={`${input} font-mono`} />
          <span className="text-xs text-zinc-500">เปิด Google Maps → คลิกขวาที่โรงเรียน → คลิกตัวเลขพิกัดเพื่อคัดลอก แล้ววางที่นี่</span>
        </label>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 font-semibold">ผู้ประสานงาน (ไม่แสดงบนเว็บ)</legend>
        <label className={field}>
          ชื่อ-สกุล
          <input name="coordinatorName" defaultValue={values.coordinatorName} className={input} />
        </label>
        <label className={field}>
          โทร
          <input name="coordinatorPhone" defaultValue={values.coordinatorPhone} inputMode="tel" className={input} />
        </label>
        <label className={field}>
          อีเมล
          <input name="coordinatorEmail" type="email" defaultValue={values.coordinatorEmail} className={input} />
        </label>
      </fieldset>

      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : "บันทึก"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}
