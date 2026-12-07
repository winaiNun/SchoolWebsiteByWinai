"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitWithoutReset } from "@/lib/form-submit";
import { ImageField } from "@/components/media/image-field";
import { AppIcon } from "@/components/icons/registry";
import {
  deleteCentralPostAction,
  saveCentralPostAction,
  toggleCentralPostAction,
  type CentralNewsState,
} from "./actions";

export type CentralPostRow = {
  id: string;
  title: string;
  category: string;
  body: string;
  externalUrl: string;
  coverKey: string;
  coverUrl: string;
  published: boolean;
  publishedAtLabel: string;
  viewCount: number;
};

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export function CentralNewsManager({ posts }: { posts: CentralPostRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<CentralPostRow | "new" | null>(null);
  const [busy, startTransition] = useTransition();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          ข่าวส่วนกลางที่เผยแพร่สามารถให้ทุกโรงเรียนและเขตพื้นที่เลือกไปแสดงในแถบข่าว (คลิกแล้วเปิดแท็บใหม่ไปหน้าข่าวกลางหรือลิงก์ PDF ตรง)
        </p>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
        >
          + สร้างข่าวส่วนกลางใหม่
        </button>
      </div>

      {editing && (
        <CentralPostForm
          key={editing === "new" ? "new" : editing.id}
          initial={editing === "new" ? null : editing}
          onClose={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      {posts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
          ยังไม่มีข่าวส่วนกลาง — กดปุ่ม “+ สร้างข่าวส่วนกลางใหม่” ด้านบน
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <article
              key={p.id}
              className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="relative h-28 bg-zinc-100 dark:bg-zinc-800">
                {p.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.coverUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <AppIcon name="news" className="absolute top-1/2 left-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 opacity-30" />
                )}
                <span className="absolute top-2 left-2 rounded-full bg-indigo-700/90 px-2 py-0.5 text-[11px] font-medium text-white">
                  {p.category}
                </span>
                {p.externalUrl && (
                  <span className="absolute top-2 right-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] text-white">
                    ลิงก์ภายนอก / PDF
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1.5 p-3">
                <div className="flex items-center gap-1.5">
                  <h3 className="line-clamp-2 text-sm font-bold text-zinc-900 dark:text-zinc-50">{p.title}</h3>
                  {!p.published && (
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      ซ่อน
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500">
                  {p.publishedAtLabel} · เปิดอ่าน {p.viewCount.toLocaleString("th-TH")}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
                  <a
                    href={p.externalUrl ? `/central-news/${p.id}/go` : `/central-news/${p.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    ดูข่าว ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => setEditing(p)}
                    className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    แก้ไข
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      startTransition(async () => {
                        await toggleCentralPostAction(p.id, !p.published);
                        router.refresh();
                      })
                    }
                    className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    {p.published ? "ซ่อน" : "เผยแพร่"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm(`ลบข่าวส่วนกลาง “${p.title}” ใช่หรือไม่?`)) return;
                      startTransition(async () => {
                        await deleteCentralPostAction(p.id);
                        router.refresh();
                      });
                    }}
                    className="ml-auto rounded-lg px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                  >
                    ลบ
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function CentralPostForm({ initial, onClose }: { initial: CentralPostRow | null; onClose: () => void }) {
  const [state, action, pending] = useActionState<CentralNewsState, FormData>(saveCentralPostAction, {});
  const [cover, setCover] = useState<{ key: string; url: string } | null>(
    initial?.coverKey ? { key: initial.coverKey, url: initial.coverUrl } : null,
  );
  const [published, setPublished] = useState(initial ? initial.published : true);

  return (
    <form
      onSubmit={submitWithoutReset(action)}
      className="space-y-4 rounded-2xl border-2 border-indigo-200 bg-white p-5 shadow-md dark:border-indigo-900 dark:bg-zinc-900"
    >
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <input type="hidden" name="coverKey" value={cover?.key ?? ""} />
      <input type="hidden" name="published" value={published ? "on" : "off"} />

      <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5 dark:border-zinc-800">
        <h2 className="font-bold">{initial ? "แก้ไขข่าวส่วนกลาง" : "สร้างข่าวส่วนกลางใหม่"}</h2>
        <button type="button" onClick={onClose} className="text-sm text-zinc-500 hover:underline">
          ปิด ✕
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
          หัวข้อข่าว *
          <input name="title" required defaultValue={initial?.title ?? ""} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          ป้ายหมวดหมู่ (เช่น ข่าว สพฐ. / นโยบาย)
          <input name="category" defaultValue={initial?.category ?? "ข่าวส่วนกลาง"} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-3">
          ลิงก์ภายนอก / ลิงก์ PDF (ถ้าใส่ จะเปิดตรงไปลิงก์นี้ในแท็บใหม่ทันที)
          <input name="externalUrl" type="url" defaultValue={initial?.externalUrl ?? ""} placeholder="https://..." className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-3">
          เนื้อหาข่าว / คำโปรย (แสดงในหน้าอ่านข่าวส่วนกลาง และเป็นคำเกริ่นบนการ์ดข่าว)
          <textarea name="body" rows={5} defaultValue={initial?.body ?? ""} className={inputCls} />
        </label>
      </div>

      <ImageField
        name="centralCoverImg"
        label="ภาพปกข่าว (16:9 ไม่บังคับ)"
        uploadUrl="/admin/upload"
        preset="centralNewsCover"
        initial={cover}
        onChange={setCover}
        previewClassName="h-28 w-48 object-cover"
      />

      <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
        เผยแพร่ให้โรงเรียนและเขตพื้นที่เลือกแสดงได้ทันที
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-xl bg-indigo-700 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : "บันทึกข่าวส่วนกลาง"}
        </button>
        <button type="button" onClick={onClose} className="rounded-xl border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700">
          ยกเลิก
        </button>
        {state.error && <span className="text-sm text-red-600">{state.error}</span>}
        {state.ok && <span className="text-sm text-emerald-700">✓ {state.ok}</span>}
      </div>
    </form>
  );
}
