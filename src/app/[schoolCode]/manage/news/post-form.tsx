"use client";

import { submitWithoutReset } from "@/lib/form-submit";
import { useActionState } from "react";
import { savePost, type PostFormState } from "./actions";
import { RichTextEditor } from "@/components/rich-text-editor";
import { ImageField } from "@/components/media/image-field";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import type { Doc } from "@/core/content/doc";

const field = "rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

type Props = {
  schoolCode: string;
  isAdmin: boolean;
  parentDistrictName?: string | null;
  post?: {
    id: string;
    title: string;
    content: Doc;
    cover: { key: string; url: string } | null;
    status: string;
    publishedAt: string | null;
    externalUrl: string | null;
    districtShareStatus?: "NONE" | "PENDING" | "APPROVED" | "REJECTED";
  };
};

export function PostForm({ schoolCode, isAdmin, parentDistrictName, post }: Props) {
  const [state, action, pending] = useActionState<PostFormState, FormData>(savePost, {});

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-4">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      {post && <input type="hidden" name="postId" value={post.id} />}

      <label className="flex flex-col gap-1 text-sm">
        หัวข้อข่าว
        <input name="title" required maxLength={200} defaultValue={post?.title} className={`${field} text-base`} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1 text-sm">
          <span>วันที่ประกาศ</span>
          <ThaiDatePicker name="publishedAt" value={post?.publishedAt} withTime placeholder="เวลาที่กดเผยแพร่ (ค่าเริ่มต้น)" />
          <span className="text-xs text-zinc-500">เลือกย้อนหลังได้ (เรียงตามวันที่ประกาศ) · เลือกวันในอนาคต = ตั้งเวลาเผยแพร่อัตโนมัติ</span>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          ลิงก์ภายนอก (ไม่บังคับ)
          <input name="externalUrl" type="url" defaultValue={post?.externalUrl ?? ""} placeholder="https://…" className={`${field} text-base`} />
          <span className="text-xs text-zinc-500">ใส่เมื่อต้องการให้กดการ์ดข่าวแล้วเปิดเว็บนี้ในแท็บใหม่ (เช่น ประกาศของ สพฐ./เขตพื้นที่) — ระบบนับเป็นยอดคลิก</span>
        </label>
      </div>

      <div className="flex flex-col gap-1 text-sm">
        <span>เนื้อหา <span className="text-xs text-zinc-500">(ไม่บังคับเมื่อใส่ลิงก์ภายนอก)</span></span>
        <RichTextEditor name="content" initial={post?.content ?? null} uploadUrl={`/${schoolCode}/manage/upload`} allowHtml={isAdmin} />
      </div>

      <ImageField
        name="coverKey"
        label="รูปหน้าปก (ไม่บังคับ)"
        hint="ครอบเป็น 16:9 ให้ · รองรับ JPG, PNG, WebP, HEIC จาก iPhone, GIF เคลื่อนไหว (ไม่เกิน 20 MB)"
        uploadUrl={`/${schoolCode}/manage/upload`}
        preset="cover"
        initial={post?.cover ?? null}
      />

      {parentDistrictName && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-sm dark:border-blue-900 dark:bg-blue-950/30">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              name="shareToDistrict"
              defaultChecked={post?.districtShareStatus === "PENDING" || post?.districtShareStatus === "APPROVED"}
              className="mt-1"
            />
            <span className="flex flex-col gap-0.5">
              <span className="font-semibold text-blue-950 dark:text-blue-100">
                ส่งข่าวนี้ขึ้นเว็บไซต์ {parentDistrictName}
              </span>
              <span className="text-xs text-blue-800/80 dark:text-blue-300/80">
                เมื่อเผยแพร่แล้ว ข่าวจะถูกส่งเข้าคิวให้แอดมินเขตพื้นที่ตรวจสอบและแสดงในหมวด “ข่าวโรงเรียนในสังกัด”
              </span>
              {post?.districtShareStatus === "APPROVED" && (
                <span className="mt-1 inline-flex w-fit rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                  ✓ อนุมัติแสดงบนเว็บเขตพื้นที่แล้ว
                </span>
              )}
              {post?.districtShareStatus === "PENDING" && (
                <span className="mt-1 inline-flex w-fit rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                  รอแอดมินเขตพื้นที่ตรวจสอบ
                </span>
              )}
              {post?.districtShareStatus === "REJECTED" && (
                <span className="mt-1 inline-flex w-fit rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800 dark:bg-red-950 dark:text-red-200">
                  เขตพื้นที่ไม่อนุมัติ (ติ๊กช่องนี้แล้วบันทึกเพื่อส่งตรวจสอบใหม่ได้)
                </span>
              )}
            </span>
          </label>
        </div>
      )}

      {state.error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:text-red-400">{state.error}</p>}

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
