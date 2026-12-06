"use client";

import { useActionState, useState } from "react";
import {
  createTopicBoard,
  createTopicItem,
  createTopicSection,
  updateTopicBoard,
  type HubActionState,
} from "./actions";
import {
  TOPIC_IMAGE_ASPECTS,
  TOPIC_IMAGE_LAYOUTS,
  TOPIC_ITEM_MODES,
  TOPIC_LIST_VIEWS,
  type TopicImageAspectKey,
  type TopicImageLayoutKey,
  type TopicItemModeKey,
  type TopicListViewKey,
} from "@/core/topic-hub/meta";
import { ImageField } from "@/components/media/image-field";
import { submitWithoutReset } from "@/lib/form-submit";
import { btn } from "@/components/backoffice/styles";

const input = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export function CreateBoardForm({
  schoolCode,
  slideshows,
}: {
  schoolCode: string;
  slideshows: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<HubActionState, FormData>(createTopicBoard.bind(null, schoolCode), {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm">
        <span>ชื่อศูนย์ข้อมูล / บอร์ด</span>
        <input name="title" required placeholder="เช่น การประเมินคุณภาพภายนอก (สมศ.)" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>URL สั้น (ภาษาอังกฤษ)</span>
        <input name="slug" required placeholder="เช่น onesqa, ita-2569" className={`${input} font-mono`} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>สไลด์แบนเนอร์ส่วนหัว (ไม่บังคับ)</span>
        <select name="slideshowId" defaultValue="" className={input}>
          <option value="">— ไม่แสดงสไลด์ส่วนหัว —</option>
          {slideshows.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>คำอธิบายสั้น ๆ</span>
        <input name="description" placeholder="รายละเอียดโดยย่อของหน้านี้" className={input} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={btn("primary", "sm")}>
          {pending ? "กำลังสร้าง…" : "สร้างบอร์ดใหม่"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}

export function EditBoardForm({
  schoolCode,
  board,
  slideshows,
}: {
  schoolCode: string;
  board: { id: string; title: string; description: string | null; slideshowId: string | null; published: boolean };
  slideshows: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<HubActionState, FormData>(updateTopicBoard.bind(null, schoolCode), {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="id" value={board.id} />
      <label className="flex flex-col gap-1 text-sm">
        <span>ชื่อบอร์ด</span>
        <input name="title" required defaultValue={board.title} className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>สไลด์แบนเนอร์ส่วนหัว</span>
        <select name="slideshowId" defaultValue={board.slideshowId ?? ""} className={input}>
          <option value="">— ไม่แสดงสไลด์ส่วนหัว —</option>
          {slideshows.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>คำอธิบาย</span>
        <input name="description" defaultValue={board.description ?? ""} className={input} />
      </label>
      <label className="inline-flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="published" defaultChecked={board.published} />
        <span>เผยแพร่หน้าสาธารณะ</span>
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={btn("primary", "sm")}>
          {pending ? "กำลังบันทึก…" : "บันทึกการตั้งค่าบอร์ด"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}

export function CreateSectionForm({
  schoolCode,
  boardId,
  parentOptions,
}: {
  schoolCode: string;
  boardId: string;
  parentOptions: { id: string; title: string }[];
}) {
  const [state, action, pending] = useActionState<HubActionState, FormData>(createTopicSection.bind(null, schoolCode), {});
  const [mode, setMode] = useState<TopicItemModeKey>("LINK_LIST");
  const [aspect, setAspect] = useState<TopicImageAspectKey>("RATIO_16_9");

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="boardId" value={boardId} />
      <label className="flex flex-col gap-1 text-sm">
        <span>ชื่อหัวข้อ / หัวข้อย่อย</span>
        <input name="title" required placeholder="เช่น มาตรฐานที่ 1 คุณภาพของผู้เรียน" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span>อยู่ใต้หัวข้อหลัก (เว้นว่าง = เป็นหัวข้อหลัก)</span>
        <select name="parentId" defaultValue="" className={input}>
          <option value="">— เป็นหัวข้อหลัก —</option>
          {parentOptions.map((p) => (
            <option key={p.id} value={p.id}>
              ↳ {p.title}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>คำอธิบายหัวข้อ (ไม่บังคับ)</span>
        <input name="description" placeholder="คำแนะนำสำหรับครูหรือผู้เยี่ยมชม" className={input} />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span>รูปแบบการใส่ข้อมูลของหัวข้อนี้</span>
        <select
          name="itemMode"
          value={mode}
          onChange={(e) => setMode(e.target.value as TopicItemModeKey)}
          className={input}
        >
          {(Object.keys(TOPIC_ITEM_MODES) as TopicItemModeKey[]).map((k) => (
            <option key={k} value={k}>
              {TOPIC_ITEM_MODES[k].label}
            </option>
          ))}
        </select>
      </label>

      {mode === "IMAGE_LINK" ? (
        <>
          <label className="flex flex-col gap-1 text-sm">
            <span>การจัดวางภาพ (แถว / คอลัมน์)</span>
            <select name="imageLayout" defaultValue="GRID_3" className={input}>
              {(Object.keys(TOPIC_IMAGE_LAYOUTS) as TopicImageLayoutKey[]).map((k) => (
                <option key={k} value={k}>
                  {TOPIC_IMAGE_LAYOUTS[k].label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span>อัตราส่วนและขนาดภาพแนะนำ</span>
            <select
              name="imageAspect"
              value={aspect}
              onChange={(e) => setAspect(e.target.value as TopicImageAspectKey)}
              className={input}
            >
              {(Object.keys(TOPIC_IMAGE_ASPECTS) as TopicImageAspectKey[]).map((k) => (
                <option key={k} value={k}>
                  {TOPIC_IMAGE_ASPECTS[k].label} — แนะนำ {TOPIC_IMAGE_ASPECTS[k].recommended}
                </option>
              ))}
            </select>
            <span className="text-xs text-blue-700 dark:text-blue-400">
              ขนาดแนะนำที่จะแสดงให้ครูเห็นตอนอัปโหลด: <b>{TOPIC_IMAGE_ASPECTS[aspect].recommended}</b>
            </span>
          </label>
        </>
      ) : (
        <label className="flex flex-col gap-1 text-sm">
          <span>มุมมองเริ่มต้นบนหน้าเว็บ</span>
          <select name="defaultView" defaultValue="CARDS" className={input}>
            {(Object.keys(TOPIC_LIST_VIEWS) as TopicListViewKey[]).map((k) => (
              <option key={k} value={k}>
                {TOPIC_LIST_VIEWS[k].label}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="flex flex-wrap gap-4 text-sm sm:col-span-2">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" name="allowTeacher" defaultChecked />
          <span>อนุญาตให้ครูในโรงเรียนเพิ่มข้อมูลในหัวข้อนี้ได้</span>
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" name="requireApproval" defaultChecked />
          <span>ข้อมูลที่ครูส่งต้องรอแอดมินอนุมัติก่อนแสดง</span>
        </label>
      </div>

      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={btn("primary", "sm")}>
          {pending ? "กำลังเพิ่ม…" : "เพิ่มหัวข้อ"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}

export function AddTopicItemForm({
  schoolCode,
  section,
  isAdmin,
}: {
  schoolCode: string;
  section: {
    id: string;
    itemMode: TopicItemModeKey;
    imageAspect: TopicImageAspectKey;
    requireApproval: boolean;
  };
  isAdmin: boolean;
}) {
  const [state, action, pending] = useActionState<HubActionState, FormData>(createTopicItem.bind(null, schoolCode), {});
  const aspectInfo = TOPIC_IMAGE_ASPECTS[section.imageAspect];

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="sectionId" value={section.id} />
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span>ชื่อรายการ</span>
        <input
          name="title"
          required
          placeholder={
            section.itemMode === "GDRIVE_FOLDER"
              ? "เช่น แฟ้มหลักฐานมาตรฐานที่ 1 ปีการศึกษา 2569"
              : section.itemMode === "IMAGE_LINK"
                ? "เช่น ป้ายระบบดูแลช่วยเหลือนักเรียน"
                : "เช่น รายงานการประเมินตนเอง (SAR) 2569"
          }
          className={input}
        />
      </label>

      {section.itemMode === "LINK_LIST" && (
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span>ลิงก์ (ภายใน เช่น /{schoolCode}/resources หรือภายนอก https://...)</span>
          <input name="url" required placeholder={`https://... หรือ /${schoolCode}/...`} className={input} />
        </label>
      )}

      {section.itemMode === "IMAGE_LINK" && (
        <>
          <div className="sm:col-span-2">
            <ImageField
              name="imageKey"
              label={`ภาพป้ายลิงก์ (ขนาดแนะนำ ${aspectInfo.recommended})`}
              hint={`ระบบจะแสดงภาพในสัดส่วน ${aspectInfo.label} · รองรับ JPG, PNG, WebP`}
              uploadUrl={`/${schoolCode}/manage/upload`}
              preset={aspectInfo.preset}
              initial={null}
              previewClassName={`${aspectInfo.css} w-full max-w-md object-cover`}
            />
          </div>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span>ลิงก์ปลายทางเมื่อคลิกภาพ (ไม่บังคับ — ภายในหรือภายนอก)</span>
            <input name="url" placeholder={`https://... หรือ /${schoolCode}/...`} className={input} />
          </label>
        </>
      )}

      {section.itemMode === "GDRIVE_FOLDER" && (
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span>ลิงก์โฟลเดอร์ Google Drive (ตั้งค่าแชร์เป็น “ทุกคนที่มีลิงก์ดูได้”)</span>
          <input
            name="driveUrl"
            required
            placeholder="https://drive.google.com/drive/folders/..."
            className={`${input} font-mono text-xs`}
          />
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            ระบบจะดึงรายชื่อไฟล์ โฟลเดอร์ย่อย และภาพตัวอย่าง (Thumbnail) มาแสดงบนหน้าเว็บโดยอัตโนมัติ
          </span>
        </label>
      )}

      <label className="flex flex-col gap-1 text-sm">
        <span>คำอธิบายสั้น (ไม่บังคับ)</span>
        <input name="description" placeholder="รายละเอียดเพิ่มเติม" className={input} />
      </label>
      {isAdmin && (
        <label className="flex flex-col gap-1 text-sm">
          <span>ผู้จัดทำ / เจ้าของข้อมูล (ไม่บังคับ)</span>
          <input name="authorName" placeholder="เช่น ฝ่ายวิชาการ / ครูสมชาย" className={input} />
        </label>
      )}

      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={btn("primary", "sm")}>
          {pending
            ? "กำลังบันทึก…"
            : isAdmin || !section.requireApproval
              ? "เพิ่มข้อมูล"
              : "ส่งให้แอดมินอนุมัติ"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}
