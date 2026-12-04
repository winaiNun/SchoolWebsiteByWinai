"use client";

import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { ImageField } from "@/components/media/image-field";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { AnnouncementCards } from "@/components/announcement-cards";
import { ANNOUNCEMENT_LIMITS as L, AUDIENCES, MANAGE_TARGETS } from "@/core/announcements/meta";
import { AFFILIATIONS } from "@/core/school-info/meta";
import { saveAnnouncement, type AnnouncementState } from "./actions";

const input = "rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const field = "flex flex-col gap-1 text-sm";
const box = "rounded-xl border border-zinc-200 p-4 dark:border-zinc-800";

export type AnnouncementValues = {
  id: string;
  title: string;
  body: string;
  image: { key: string; url: string } | null;
  buttonText: string;
  linkKind: "none" | "manage" | "external";
  manageTarget: string;
  externalUrl: string;
  published: boolean;
  startsAt: string | null;
  endsAt: string | null;
  priority: number;
  dismissible: boolean;
  audience: "ADMINS" | "MEMBERS";
  provinceCodes: number[];
  areaIds: string[];
  affiliations: string[];
  missingModule: string;
};

export function AnnouncementForm({
  values: v,
  provinces,
  areas,
  modules,
}: {
  values: AnnouncementValues;
  provinces: { code: number; name: string; schools: number }[];
  areas: { id: string; name: string }[];
  modules: { key: string; label: string }[];
}) {
  const [state, action, pending] = useActionState<AnnouncementState, FormData>(saveAnnouncement, {});
  const [title, setTitle] = useState(v.title);
  const [body, setBody] = useState(v.body);
  const [image, setImage] = useState(v.image);
  const [linkKind, setLinkKind] = useState(v.linkKind);
  const [buttonText, setButtonText] = useState(v.buttonText);
  const [dismissible, setDismissible] = useState(v.dismissible);
  const [provFilter, setProvFilter] = useState("");

  const preview = {
    id: "preview",
    title: title || "หัวข้อประกาศ",
    body: body || "ข้อความประกาศ",
    image: image?.url ?? null,
    buttonText: linkKind !== "none" ? buttonText || "ดูรายละเอียด" : null,
    href: linkKind !== "none" ? "#" : null,
    external: linkKind === "external",
    dismissible,
  };

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-5">
      {v.id && <input type="hidden" name="id" value={v.id} />}

      <section className={box}>
        <h2 className="mb-3 font-semibold">เนื้อหา</h2>
        <div className="flex flex-col gap-3">
          <label className={field}>
            หัวข้อ
            <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={L.title} required className={input} />
          </label>
          <label className={field}>
            ข้อความ (ข้อความล้วน ขึ้นบรรทัดใหม่ได้)
            <textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={L.body} rows={4} required className={input} />
            <span className="text-xs text-zinc-500">
              {body.length}/{L.body}
            </span>
          </label>
          <ImageField name="imageKey" label="ภาพประกอบ (ไม่บังคับ, 16:9)" uploadUrl="/admin/upload" preset="announcement" initial={v.image} value={image} onChange={setImage} />

          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="mb-1">ปุ่ม</legend>
            <div className="flex flex-wrap gap-4">
              {(
                [
                  ["none", "ไม่มีปุ่ม"],
                  ["manage", "ไปหน้าในหลังบ้านโรงเรียน"],
                  ["external", "ลิงก์ภายนอก"],
                ] as const
              ).map(([k, t]) => (
                <label key={k} className="inline-flex items-center gap-1.5">
                  <input type="radio" name="linkKind" value={k} checked={linkKind === k} onChange={() => setLinkKind(k)} /> {t}
                </label>
              ))}
            </div>
            {linkKind !== "none" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={field}>
                  ข้อความบนปุ่ม
                  <input name="buttonText" value={buttonText} onChange={(e) => setButtonText(e.target.value)} maxLength={L.button} placeholder="ดูรายละเอียด" className={input} />
                </label>
                {linkKind === "manage" ? (
                  <label className={field}>
                    หน้าปลายทาง (หน้าเฉพาะแอดมิน ครูจะไม่เห็นปุ่ม)
                    <select name="manageTarget" defaultValue={v.manageTarget} className={input}>
                      {Object.entries(MANAGE_TARGETS).map(([k, t]) => (
                        <option key={k} value={k}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className={field}>
                    ลิงก์ (https://…)
                    <input name="externalUrl" type="url" defaultValue={v.externalUrl} maxLength={L.link} placeholder="https://" className={input} />
                  </label>
                )}
              </div>
            )}
          </fieldset>
        </div>
      </section>

      <section className={box}>
        <h2 className="mb-1 font-semibold">กลุ่มเป้าหมาย</h2>
        <p className="mb-3 text-xs text-zinc-500">ไม่เลือกในหมวดใด = ไม่กรองหมวดนั้น · เลือกหลายหมวด = ต้องตรงทุกหมวด · โรงเรียนที่ถูกระงับจะไม่เห็น</p>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1 text-sm">
            <span>จังหวัด</span>
            <input value={provFilter} onChange={(e) => setProvFilter(e.target.value)} placeholder="ค้นจังหวัด" className={`${input} py-1.5`} />
            <div className="grid max-h-48 grid-cols-2 gap-x-3 overflow-y-auto rounded-md border border-zinc-200 p-2 dark:border-zinc-800">
              {provinces.map((p) => (
                <label key={p.code} className={`items-center gap-1.5 ${provFilter && !p.name.includes(provFilter) ? "hidden" : "flex"}`}>
                  <input type="checkbox" name="provinceCodes" value={String(p.code).padStart(2, "0")} defaultChecked={v.provinceCodes.includes(p.code)} />
                  {p.name}
                  {p.schools > 0 && <span className="text-xs text-zinc-500">({p.schools})</span>}
                </label>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-4 text-sm">
            <div className="flex flex-col gap-1">
              <span>เขตพื้นที่</span>
              {areas.length === 0 ? (
                <span className="text-xs text-zinc-500">ยังไม่มีเขตพื้นที่</span>
              ) : (
                <div className="flex max-h-32 flex-col overflow-y-auto rounded-md border border-zinc-200 p-2 dark:border-zinc-800">
                  {areas.map((a) => (
                    <label key={a.id} className="flex items-center gap-1.5">
                      <input type="checkbox" name="areaIds" value={a.id} defaultChecked={v.areaIds.includes(a.id)} /> {a.name}
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <span>สังกัด</span>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {Object.entries(AFFILIATIONS).map(([k, t]) => (
                  <label key={k} className="inline-flex items-center gap-1.5">
                    <input type="checkbox" name="affiliations" value={k} defaultChecked={v.affiliations.includes(k)} /> {t}
                  </label>
                ))}
              </div>
            </div>
            <label className={field}>
              เฉพาะโรงเรียนที่ยังไม่เปิดระบบ
              <select name="missingModule" defaultValue={v.missingModule} className={input}>
                <option value="">— ไม่กรอง —</option>
                {modules.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={field}>
              ผู้เห็น
              <select name="audience" defaultValue={v.audience} className={input}>
                {Object.entries(AUDIENCES).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </section>

      <section className={box}>
        <h2 className="mb-3 font-semibold">การแสดง</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className={field}>
            เริ่มแสดง
            <ThaiDatePicker name="startsAt" value={v.startsAt} withTime placeholder="ทันทีที่เผยแพร่" />
          </div>
          <div className={field}>
            สิ้นสุด
            <ThaiDatePicker name="endsAt" value={v.endsAt} withTime placeholder="ไม่กำหนด" />
          </div>
          <label className={field}>
            ลำดับความสำคัญ (สูงแสดงก่อน)
            <input name="priority" type="number" min={-100} max={100} defaultValue={v.priority} className={input} />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-5 text-sm">
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" name="dismissible" checked={dismissible} onChange={(e) => setDismissible(e.target.checked)} /> ให้ผู้ใช้กดปิดได้ (ปิดแล้วไม่แสดงอีกสำหรับคนนั้น)
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" name="published" defaultChecked={v.published} /> เผยแพร่
          </label>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-500">ตัวอย่างบนแดชบอร์ดโรงเรียน</h2>
        <AnnouncementCards key={`${preview.dismissible}`} items={[preview]} />
      </section>

      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-md bg-blue-700 px-5 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : v.id ? "บันทึก" : "สร้างประกาศ"}
        </button>
        {state.ok && <span className="text-sm text-green-700 dark:text-green-400">✓ {state.ok}</span>}
        {state.error && <span className="text-sm text-red-600 dark:text-red-400">{state.error}</span>}
      </div>
    </form>
  );
}
