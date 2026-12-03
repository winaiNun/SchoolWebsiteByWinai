"use client";

import { useActionState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { ImageField } from "@/components/media/image-field";
import { AppIcon } from "@/components/icons/registry";
import { LEADERSHIP, POSITION_SUGGESTIONS, PREFIX_SUGGESTIONS, STANDING_SUGGESTIONS, UNIT_KIND, UNIT_ROLE } from "@/core/staff/meta";
import type { StaffState } from "./actions";

export type StaffFormValue = {
  id: string;
  prefix: string;
  firstName: string;
  lastName: string;
  gender: string;
  position: string;
  standing: string;
  leadership: string;
  leadershipTitle: string;
  major: string;
  education: string;
  phone: string;
  email: string;
  showContact: boolean;
  showInDirectory: boolean;
  status: string;
  sortOrder: number;
  photo: { key: string; url: string } | null;
  units: Record<string, string>;
};

const box = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const lbl = "flex flex-col gap-1 text-sm";

export function StaffForm({
  action,
  value,
  units,
  uploadUrl,
}: {
  action: (prev: StaffState, form: FormData) => Promise<StaffState>;
  value: StaffFormValue;
  units: { id: string; name: string; kind: keyof typeof UNIT_KIND }[];
  uploadUrl: string;
}) {
  const [state, run, pending] = useActionState(action, {});
  const kinds = Object.keys(UNIT_KIND) as (keyof typeof UNIT_KIND)[];

  return (
    <form onSubmit={submitWithoutReset(run)} className="grid gap-5 lg:grid-cols-[14rem_1fr]">
      <input type="hidden" name="id" value={value.id} />
      <div className="flex flex-col gap-3">
        <ImageField name="photoKey" label="รูปถ่าย (แนวตั้ง 3:4)" uploadUrl={uploadUrl} preset="avatar" aspects={["3/4"]} initial={value.photo} previewClassName="aspect-[3/4] w-40 object-cover" />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="showInDirectory" defaultChecked={value.showInDirectory} className="h-4 w-4" /> แสดงในทำเนียบบนเว็บ
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="showContact" defaultChecked={value.showContact} className="h-4 w-4" /> แสดงเบอร์โทร/อีเมลบนเว็บ
        </label>
      </div>

      <div className="flex flex-col gap-5">
        <fieldset className="grid gap-3 rounded-xl border border-zinc-200 p-4 sm:grid-cols-[8rem_1fr_1fr] dark:border-zinc-800">
          <legend className="px-1 text-sm font-semibold">ข้อมูลบุคคล</legend>
          <label className={lbl}>
            คำนำหน้า
            <input name="prefix" defaultValue={value.prefix} list="staff-prefixes" maxLength={30} className={box} />
          </label>
          <label className={lbl}>
            ชื่อ *
            <input name="firstName" defaultValue={value.firstName} required maxLength={80} className={box} />
          </label>
          <label className={lbl}>
            นามสกุล *
            <input name="lastName" defaultValue={value.lastName} required maxLength={80} className={box} />
          </label>
          <label className={lbl}>
            เพศ
            <select name="gender" defaultValue={value.gender} className={box}>
              <option value="">—</option>
              <option value="MALE">ชาย</option>
              <option value="FEMALE">หญิง</option>
            </select>
          </label>
          <label className={lbl}>
            เบอร์โทร
            <input name="phone" type="tel" defaultValue={value.phone} maxLength={30} className={box} />
          </label>
          <label className={lbl}>
            อีเมล
            <input name="email" type="email" defaultValue={value.email} maxLength={120} className={box} />
          </label>
        </fieldset>

        <fieldset className="grid gap-3 rounded-xl border border-zinc-200 p-4 sm:grid-cols-2 dark:border-zinc-800">
          <legend className="px-1 text-sm font-semibold">ตำแหน่งและงาน</legend>
          <label className={lbl}>
            ตำแหน่ง *
            <input name="position" defaultValue={value.position} required list="staff-positions" maxLength={80} className={box} />
          </label>
          <label className={lbl}>
            วิทยฐานะ
            <input name="standing" defaultValue={value.standing} list="staff-standings" maxLength={60} className={box} />
          </label>
          <label className={lbl}>
            ตำแหน่งบริหาร (ใช้จัดผังโครงสร้าง)
            <select name="leadership" defaultValue={value.leadership} className={box}>
              {Object.entries(LEADERSHIP).map(([k, t]) => (
                <option key={k} value={k}>
                  {k === "NONE" ? "ไม่มี" : t}
                </option>
              ))}
            </select>
          </label>
          <label className={lbl}>
            ชื่อตำแหน่งบริหารที่แสดง (ไม่บังคับ)
            <input name="leadershipTitle" defaultValue={value.leadershipTitle} maxLength={120} placeholder="เช่น รองผู้อำนวยการกลุ่มบริหารวิชาการ" className={box} />
          </label>
          <label className={lbl}>
            วิชาเอก / สอนวิชา
            <input name="major" defaultValue={value.major} maxLength={80} className={box} />
          </label>
          <label className={lbl}>
            วุฒิการศึกษา
            <input name="education" defaultValue={value.education} maxLength={120} placeholder="เช่น ค.บ. คณิตศาสตร์" className={box} />
          </label>
          <label className={lbl}>
            ลำดับการแสดง (น้อยขึ้นก่อน)
            <input name="sortOrder" type="number" defaultValue={value.sortOrder} min={-9999} max={9999} className={box} />
          </label>
          {value.status !== "PENDING" && (
            <label className={lbl}>
              สถานะ
              <select name="status" defaultValue={value.status} className={box}>
                <option value="ACTIVE">ปฏิบัติงาน</option>
                <option value="INACTIVE">ไม่ได้ปฏิบัติงานแล้ว (ซ่อนจากเว็บ)</option>
              </select>
            </label>
          )}
        </fieldset>

        <fieldset className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <legend className="px-1 text-sm font-semibold">สังกัดกลุ่ม / ฝ่าย</legend>
          {units.length === 0 ? (
            <p className="text-sm text-zinc-500">ยังไม่มีกลุ่ม — เพิ่มได้ที่แท็บ “กลุ่มและฝ่าย”</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {kinds
                .filter((k) => units.some((u) => u.kind === k))
                .map((k) => (
                  <div key={k} className="flex flex-col gap-1.5">
                    <p className="text-xs font-semibold uppercase text-zinc-500">{UNIT_KIND[k]}</p>
                    {units
                      .filter((u) => u.kind === k)
                      .map((u) => (
                        <label key={u.id} className="flex items-center justify-between gap-2 text-sm">
                          <span className="truncate">{u.name}</span>
                          <select name={`unit_${u.id}`} defaultValue={value.units[u.id] ?? ""} className="w-32 shrink-0 rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900">
                            <option value="">—</option>
                            {Object.entries(UNIT_ROLE).map(([r, t]) => (
                              <option key={r} value={r}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                  </div>
                ))}
            </div>
          )}
        </fieldset>

        <div className="flex flex-wrap items-center gap-3">
          <button disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
            <AppIcon name="check" className="h-4 w-4" /> {pending ? "กำลังบันทึก…" : "บันทึก"}
          </button>
          {state.ok && <span role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{state.ok}</span>}
          {state.error && <span role="alert" className="text-sm text-red-700 dark:text-red-400">{state.error}</span>}
        </div>
      </div>
      <datalist id="staff-prefixes">{PREFIX_SUGGESTIONS.map((p) => <option key={p} value={p} />)}</datalist>
      <datalist id="staff-positions">{POSITION_SUGGESTIONS.map((p) => <option key={p} value={p} />)}</datalist>
      <datalist id="staff-standings">{STANDING_SUGGESTIONS.map((p) => <option key={p} value={p} />)}</datalist>
    </form>
  );
}
