"use client";

import { useActionState } from "react";
import { savePost, type PostFormState } from "./actions";
import { RichTextEditor } from "@/components/rich-text-editor";
import type { Doc } from "@/core/content/doc";

const field = "rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

type Props = {
  schoolCode: string;
  isAdmin: boolean;
  post?: { id: string; title: string; content: Doc; coverUrl: string | null; status: string };
};

export function PostForm({ schoolCode, isAdmin, post }: Props) {
  const [state, action, pending] = useActionState<PostFormState, FormData>(savePost, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      {post && <input type="hidden" name="postId" value={post.id} />}

      <label className="flex flex-col gap-1 text-sm">
        หัวข้อข่าว
        <input name="title" required maxLength={200} defaultValue={post?.title} className={`${field} text-base`} />
      </label>

      <div className="flex flex-col gap-1 text-sm">
        <span>เนื้อหา</span>
        <RichTextEditor name="content" initial={post?.content ?? null} uploadUrl={`/${schoolCode}/manage/upload`} />
      </div>

      <div className="flex flex-col gap-2 text-sm">
        <span>รูปหน้าปก (ไม่บังคับ, ไม่เกิน 8 MB)</span>
        {post?.coverUrl && (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- preview of our own media */}
            <img src={post.coverUrl} alt="" className="h-20 w-32 rounded object-cover" />
            <label className="flex items-center gap-1">
              <input type="checkbox" name="removeCover" /> ลบรูปนี้
            </label>
          </div>
        )}
        <input type="file" name="cover" accept="image/jpeg,image/png,image/webp" className="text-sm" />
      </div>

      {state.error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}

      <div className="flex flex-wrap gap-2">
        <button name="intent" value="draft" disabled={pending} className="rounded-md border border-zinc-300 px-4 py-2 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800">
          บันทึกร่าง
        </button>
        {isAdmin ? (
          <button name="intent" value="publish" disabled={pending} className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
            {post?.status === "PUBLISHED" ? "บันทึกและเผยแพร่" : "เผยแพร่ทันที"}
          </button>
        ) : (
          <button name="intent" value="submit" disabled={pending} className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
            ส่งขออนุมัติ
          </button>
        )}
        {pending && <span className="self-center text-sm text-zinc-500">กำลังบันทึก…</span>}
      </div>
    </form>
  );
}
