"use client";

import { useActionState, useState } from "react";
import { createCentralCollection, createCentralMediaItem, type MediaAdminState } from "./actions";
import { ACCESS_TIERS, GRADE_LEVELS, MEDIA_KINDS, SUBJECT_GROUPS, type AccessTierKey } from "@/core/media-library/meta";
import { ImageField } from "@/components/media/image-field";
import { btn } from "@/components/backoffice/styles";

const input = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export function CentralCollectionForm() {
  const [state, action, pending] = useActionState<MediaAdminState, FormData>(createCentralCollection, {});
  const [tier, setTier] = useState<AccessTierKey>("FREE");

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm">
        <span>รหัสชุดสื่อ (slug ภาษาอังกฤษ)</span>
        <input name="slug" required placeholder="เช่น stem-pack-2569" className={`${input} font-mono`} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>ชื่อชุดสื่อ</span>
        <input name="title" required placeholder="เช่น ชุดสื่อวิทยาศาสตร์และเทคโนโลยี" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>ระดับสิทธิ์</span>
        <select name="accessTier" value={tier} onChange={(e) => setTier(e.target.value as AccessTierKey)} className={input}>
          {(Object.keys(ACCESS_TIERS) as AccessTierKey[]).map((k) => (
            <option key={k} value={k}>
              {ACCESS_TIERS[k].label}
            </option>
          ))}
        </select>
      </label>
      {tier === "PLAN" && (
        <label className="flex flex-col gap-1 text-sm">
          <span>Rank แพ็กเกจขั้นต่ำ (Standard=10, Pro=20)</span>
          <input name="minPlanRank" type="number" min={0} defaultValue={10} className={input} />
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>คำอธิบายชุดสื่อ</span>
        <input name="description" placeholder="รายละเอียดโดยย่อของชุดสื่อนี้" className={input} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={btn("primary", "sm")}>
          {pending ? "กำลังบันทึก…" : "เพิ่มชุดสื่อ"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}

export function CentralMediaItemForm({ collections }: { collections: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState<MediaAdminState, FormData>(createCentralMediaItem, {});
  const [tier, setTier] = useState<AccessTierKey>("FREE");

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>ชื่อสื่อการเรียนรู้</span>
        <input name="title" required placeholder="เช่น ใบงานวิทยาการคำนวณ ป.4–ป.6 พร้อมเฉลย" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>ชนิดสื่อ</span>
        <select name="kind" defaultValue="DOCUMENT" className={input}>
          {(Object.keys(MEDIA_KINDS) as Array<keyof typeof MEDIA_KINDS>).map((k) => (
            <option key={k} value={k}>
              {MEDIA_KINDS[k].label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>ชุดสื่อ (ไม่บังคับ)</span>
        <select name="collectionId" defaultValue="" className={input}>
          <option value="">— ไม่สังกัดชุดสื่อ —</option>
          {collections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>กลุ่มสาระการเรียนรู้</span>
        <select name="subjectGroup" defaultValue="" className={input}>
          <option value="">— เลือกกลุ่มสาระ —</option>
          {SUBJECT_GROUPS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>หมวดย่อย / แท็ก (คั่นด้วยลูกน้ำ)</span>
        <input name="tags" placeholder="เช่น coding, AI, ใบงาน" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>ลิงก์สื่อหลัก (URL — เช่น PDF, YouTube, Google Drive, สื่ออินเทอร์แอกทีฟ)</span>
        <input name="externalUrl" type="url" required placeholder="https://..." className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>ลิงก์ตัวอย่างสำหรับสื่อพรีเมียม (ไม่บังคับ)</span>
        <input name="previewUrl" type="url" placeholder="https://..." className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>ระดับสิทธิ์การเข้าถึง</span>
        <select name="accessTier" value={tier} onChange={(e) => setTier(e.target.value as AccessTierKey)} className={input}>
          {(Object.keys(ACCESS_TIERS) as AccessTierKey[]).map((k) => (
            <option key={k} value={k}>
              {ACCESS_TIERS[k].label}
            </option>
          ))}
        </select>
      </label>
      {tier === "PLAN" && (
        <label className="flex flex-col gap-1 text-sm">
          <span>Rank แพ็กเกจขั้นต่ำ (Standard=10, Pro=20)</span>
          <input name="minPlanRank" type="number" min={0} defaultValue={10} className={input} />
        </label>
      )}
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-medium">ระดับชั้นที่เหมาะกับสื่อนี้</legend>
        <div className="flex flex-wrap gap-2">
          {GRADE_LEVELS.map((g) => (
            <label
              key={g}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs dark:border-zinc-700"
            >
              <input type="checkbox" name="gradeLevels" value={g} />
              <span>{g}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>คำอธิบายสั้น ๆ</span>
        <textarea name="summary" rows={2} placeholder="สรุปเนื้อหาของสื่อชุดนี้" className={input} />
      </label>
      <div className="sm:col-span-2">
        <ImageField
          name="coverKey"
          label="ภาพปกสื่อ (ไม่บังคับ)"
          hint="ภาพแนวนอน 16:9 แปลงเป็น WebP อัตโนมัติ"
          uploadUrl="/admin/upload"
          preset="centralMediaCover"
          initial={null}
          previewClassName="aspect-video w-full max-w-xs object-cover"
        />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={btn("primary", "sm")}>
          {pending ? "กำลังบันทึก…" : "เพิ่มสื่อลงคลังกลาง"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}
