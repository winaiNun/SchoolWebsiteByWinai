"use client";

import { useActionState } from "react";
import { createSchoolMediaItem, updateSchoolMediaItem, type SchoolMediaState } from "./actions";
import { GRADE_LEVELS, MEDIA_KINDS, SUBJECT_GROUPS, type MediaKindKey } from "@/core/media-library/meta";
import { ImageField } from "@/components/media/image-field";
import { submitWithoutReset } from "@/lib/form-submit";
import { btn } from "@/components/backoffice/styles";

const input = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export type SchoolMediaInitial = {
  id: string;
  title: string;
  summary: string | null;
  authorName: string | null;
  kind: MediaKindKey;
  subjectGroup: string | null;
  gradeLevels: string[];
  tags: string[];
  externalUrl: string | null;
  cover: { key: string; url: string } | null;
  shareWithChildren?: boolean;
};

export function SchoolMediaForm({
  schoolCode,
  isAdmin,
  isDistrict = false,
  initial,
}: {
  schoolCode: string;
  isAdmin: boolean;
  isDistrict?: boolean;
  initial?: SchoolMediaInitial;
}) {
  const isEdit = Boolean(initial);
  const bound = (isEdit ? updateSchoolMediaItem : createSchoolMediaItem).bind(null, schoolCode);
  const [state, action, pending] = useActionState<SchoolMediaState, FormData>(bound, {});

  return (
    <form
      action={isEdit ? undefined : action}
      onSubmit={isEdit ? submitWithoutReset(action) : undefined}
      className="grid gap-3 sm:grid-cols-2"
    >
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>ชื่อสื่อการเรียนรู้</span>
        <input
          name="title"
          required
          defaultValue={initial?.title ?? ""}
          placeholder="เช่น สรุปสูตรคณิตศาสตร์ ม.ต้น (PDF)"
          className={input}
        />
      </label>
      {isAdmin && (
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span>ผู้จัดทำ / เจ้าของสื่อ (ไม่บังคับ — เว้นว่างจะแสดงเป็นชื่อผู้บันทึกหรือ Admin)</span>
          <input
            name="authorName"
            defaultValue={initial?.authorName ?? ""}
            placeholder="เช่น ครูสมชาย ใจดี หรือ กลุ่มสาระวิทยาศาสตร์ฯ"
            className={input}
          />
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm">
        <span>ชนิดสื่อ</span>
        <select name="kind" defaultValue={initial?.kind ?? "DOCUMENT"} className={input}>
          {(Object.keys(MEDIA_KINDS) as Array<keyof typeof MEDIA_KINDS>).map((k) => (
            <option key={k} value={k}>
              {MEDIA_KINDS[k].label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>กลุ่มสาระการเรียนรู้</span>
        <select name="subjectGroup" defaultValue={initial?.subjectGroup ?? ""} className={input}>
          <option value="">— เลือกกลุ่มสาระ —</option>
          {SUBJECT_GROUPS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>ลิงก์สื่อ (URL — เช่น Google Drive, YouTube, PDF, Canva, สื่ออินเทอร์แอกทีฟ)</span>
        <input
          name="externalUrl"
          type="url"
          required
          defaultValue={initial?.externalUrl ?? ""}
          placeholder="https://..."
          className={input}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>แท็ก (คั่นด้วยลูกน้ำ)</span>
        <input
          name="tags"
          defaultValue={initial?.tags.join(", ") ?? ""}
          placeholder="เช่น ใบงาน, ติวสอบ, คณิตศาสตร์"
          className={input}
        />
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-medium">ระดับชั้น</legend>
        <div className="flex flex-wrap gap-2">
          {GRADE_LEVELS.map((g) => (
            <label
              key={g}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs dark:border-zinc-700"
            >
              <input type="checkbox" name="gradeLevels" value={g} defaultChecked={initial?.gradeLevels.includes(g)} />
              <span>{g}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>คำอธิบายสั้น ๆ</span>
        <textarea name="summary" rows={2} defaultValue={initial?.summary ?? ""} placeholder="อธิบายเนื้อหาของสื่อชุดนี้" className={input} />
      </label>
      <div className="sm:col-span-2">
        <ImageField
          name="coverKey"
          label="ภาพปกสื่อ (ไม่บังคับ)"
          hint="ภาพแนวนอน 16:9 แปลงเป็น WebP อัตโนมัติ"
          uploadUrl={`/${schoolCode}/manage/upload`}
          preset="cover"
          initial={initial?.cover ?? null}
          previewClassName="aspect-video w-full max-w-xs object-cover"
        />
      </div>
      {isAdmin && isDistrict && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800 sm:col-span-2 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <input type="checkbox" name="shareWithChildren" defaultChecked={Boolean(initial?.shareWithChildren)} />
          แชร์สื่อการเรียนรู้นี้ให้โรงเรียนในสังกัดเขตพื้นที่กดดึงไปใช้งานได้
        </label>
      )}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={btn("primary", "sm")}>
          {pending ? "กำลังบันทึก…" : isEdit ? "บันทึกการแก้ไข" : isAdmin ? "เพิ่มและเผยแพร่สื่อ" : "ส่งสื่อให้แอดมินอนุมัติ"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}
