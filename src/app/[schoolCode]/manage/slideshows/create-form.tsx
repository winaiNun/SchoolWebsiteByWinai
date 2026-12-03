"use client";

import { useActionState } from "react";
import { createSlideshow, type SlideshowState } from "./actions";

export function CreateSlideshowForm({ schoolCode }: { schoolCode: string }) {
  const [state, action, pending] = useActionState<SlideshowState, FormData>(createSlideshow, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <input
        name="name"
        required
        maxLength={80}
        placeholder="ชื่อชุดสไลด์ เช่น หน้าแรก, รับสมัครนักเรียน"
        aria-label="ชื่อชุดสไลด์"
        className="min-w-56 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
      />
      <button disabled={pending} className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
        {pending ? "กำลังสร้าง…" : "+ สร้างชุดสไลด์"}
      </button>
      {state.error && <p className="w-full text-sm text-red-600 dark:text-red-400">{state.error}</p>}
    </form>
  );
}
