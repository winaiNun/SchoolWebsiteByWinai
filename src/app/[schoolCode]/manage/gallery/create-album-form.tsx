"use client";

import { useActionState } from "react";
import { createAlbum, type GalleryState } from "./actions";
import { ThaiDatePicker } from "@/components/thai-date-picker";

const field = "rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export function CreateAlbumForm({ schoolCode }: { schoolCode: string }) {
  const [state, action, pending] = useActionState<GalleryState, FormData>(createAlbum, {});
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <label className="flex min-w-60 flex-1 flex-col gap-1 text-sm">
        ชื่ออัลบั้ม / กิจกรรม
        <input name="title" required maxLength={200} placeholder="เช่น กีฬาสีภายใน 2569" className={field} />
      </label>
      <div className="flex flex-col gap-1 text-sm">
        วันที่จัดกิจกรรม
        <ThaiDatePicker name="eventDate" placeholder="เลือกวันที่" />
      </div>
      <button disabled={pending} className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
        {pending ? "กำลังสร้าง…" : "สร้างอัลบั้ม"}
      </button>
      {state.error && <p className="w-full text-sm text-red-600 dark:text-red-400">{state.error}</p>}
    </form>
  );
}
