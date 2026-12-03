"use client";

import { submitWithoutReset } from "@/lib/form-submit";
import { useActionState } from "react";
import { reviewPost, type PostFormState } from "./actions";

export function ReviewBox({ schoolCode, postId }: { schoolCode: string; postId: string }) {
  const [state, action, pending] = useActionState<PostFormState, FormData>(reviewPost, {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <input type="hidden" name="postId" value={postId} />
      <p className="font-semibold">ข่าวนี้รออนุมัติ</p>
      <label className="flex flex-col gap-1 text-sm">
        หมายเหตุถึงผู้เขียน (จำเป็นเมื่อส่งกลับแก้ไข)
        <textarea name="note" rows={2} className="rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900" />
      </label>
      {state.error && <p className="text-sm text-red-700 dark:text-red-400">{state.error}</p>}
      <div className="flex gap-2">
        <button name="decision" value="approve" disabled={pending} className="rounded-md bg-green-700 px-4 py-2 font-medium text-white hover:bg-green-800 disabled:opacity-60">
          อนุมัติและเผยแพร่
        </button>
        <button name="decision" value="reject" disabled={pending} className="rounded-md border border-zinc-400 bg-white px-4 py-2 hover:bg-zinc-100 disabled:opacity-60 dark:bg-zinc-900">
          ส่งกลับแก้ไข
        </button>
      </div>
    </form>
  );
}
