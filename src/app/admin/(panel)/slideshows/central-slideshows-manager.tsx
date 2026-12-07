"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitWithoutReset } from "@/lib/form-submit";
import { AppIcon } from "@/components/icons/registry";
import { ImageField } from "@/components/media/image-field";
import {
  SLIDE_ASPECTS,
  SLIDE_EFFECTS,
  SLIDE_FONTS,
  SLIDE_INTERVALS,
  SLIDE_SHADES,
  SLIDE_TEXT_POSITIONS,
  type SlideAspect,
  type SlideEffect,
  type SlideFont,
  type SlideShade,
  type SlideTextPos,
} from "@/core/slideshow/meta";
import {
  deleteCentralSlideAction,
  deleteCentralSlideshowAction,
  saveCentralSlideAction,
  saveCentralSlideshowAction,
  toggleCentralSlideshowAction,
  type CentralSlideshowState,
} from "./actions";

export type CentralSlideRow = {
  id: string;
  imageKey: string;
  imageUrl: string;
  mobileImageKey: string;
  mobileImageUrl: string;
  title: string;
  caption: string;
  linkUrl: string;
  linkNewTab: boolean;
  buttonText: string;
  enabled: boolean;
};

export type CentralSlideshowRow = {
  id: string;
  name: string;
  category: string;
  description: string;
  aspect: SlideAspect;
  effect: SlideEffect;
  textPos: SlideTextPos;
  shade: SlideShade;
  titleFont: SlideFont;
  intervalSec: number;
  published: boolean;
  slides: CentralSlideRow[];
};

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export function CentralSlideshowsManager({ shows }: { shows: CentralSlideshowRow[] }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | "new" | null>(null);
  const [busy, startTransition] = useTransition();

  const selected = selectedId && selectedId !== "new" ? shows.find((s) => s.id === selectedId) ?? null : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          ชุดสไลด์ที่เผยแพร่จะแสดงในแท็บ “คลังกลางแพลตฟอร์ม” ของหน้าแบนเนอร์สไลด์ทุกโรงเรียน
        </p>
        <button
          type="button"
          onClick={() => setSelectedId("new")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
        >
          + สร้างชุดสไลด์กลางใหม่
        </button>
      </div>

      {(selectedId === "new" || selected) && (
        <SlideshowFormPanel
          key={selected ? selected.id : "new"}
          initial={selected}
          onClose={() => {
            setSelectedId(null);
            router.refresh();
          }}
        />
      )}

      {shows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
          ยังไม่มีชุดสไลด์กลาง — กดปุ่ม “+ สร้างชุดสไลด์กลางใหม่” ด้านบน
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shows.map((sh) => {
            const cover = sh.slides[0]?.imageUrl;
            return (
              <div
                key={sh.id}
                className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="relative h-28 bg-zinc-100 dark:bg-zinc-800">
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <AppIcon name="film" className="absolute top-1/2 left-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 opacity-30" />
                  )}
                  <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white backdrop-blur-sm">
                    {sh.category}
                  </span>
                  <span className="absolute top-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white backdrop-blur-sm">
                    {SLIDE_ASPECTS[sh.aspect].label}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-3">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-zinc-900 dark:text-zinc-50">{sh.name}</span>
                    {!sh.published && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        ฉบับร่าง
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {sh.slides.length} สไลด์ · {SLIDE_EFFECTS[sh.effect].label}
                  </p>
                  <div className="mt-auto flex items-center gap-1.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId(sh.id)}
                      className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      จัดการสไลด์
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        startTransition(async () => {
                          await toggleCentralSlideshowAction(sh.id, !sh.published);
                          router.refresh();
                        })
                      }
                      className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      {sh.published ? "ซ่อน" : "เผยแพร่"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (!window.confirm(`ลบชุดสไลด์กลาง “${sh.name}” ใช่หรือไม่?`)) return;
                        startTransition(async () => {
                          await deleteCentralSlideshowAction(sh.id);
                          if (selectedId === sh.id) setSelectedId(null);
                          router.refresh();
                        });
                      }}
                      className="ml-auto rounded-lg px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      ลบ
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SlideshowFormPanel({ initial, onClose }: { initial: CentralSlideshowRow | null; onClose: () => void }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<CentralSlideshowState, FormData>(saveCentralSlideshowAction, {});
  const [slideState, slideAction, savingSlide] = useActionState<CentralSlideshowState, FormData>(saveCentralSlideAction, {});
  const [published, setPublished] = useState(initial ? initial.published : true);
  const [addingSlide, setAddingSlide] = useState(false);
  const [newImg, setNewImg] = useState<{ key: string; url: string } | null>(null);
  const [newMobImg, setNewMobImg] = useState<{ key: string; url: string } | null>(null);
  const [busy, startTransition] = useTransition();

  return (
    <div className="space-y-5 rounded-3xl border-2 border-indigo-200 bg-white p-5 shadow-lg dark:border-indigo-900 dark:bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <h2 className="font-bold text-zinc-900 dark:text-zinc-50">
          {initial ? `แก้ไขชุดสไลด์กลาง: ${initial.name}` : "สร้างชุดสไลด์กลางใหม่"}
        </h2>
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-1 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
          ปิด ✕
        </button>
      </div>

      <form onSubmit={submitWithoutReset(action)} className="space-y-4">
        <input type="hidden" name="id" value={initial?.id ?? ""} />
        <input type="hidden" name="published" value={published ? "on" : "off"} />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs font-medium">
            ชื่อชุดสไลด์กลาง *
            <input name="name" required defaultValue={initial?.name ?? ""} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            หมวดหมู่ (เช่น วันสำคัญ / สพฐ.)
            <input name="category" defaultValue={initial?.category ?? "ทั่วไป"} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            คำอธิบายสั้น
            <input name="description" defaultValue={initial?.description ?? ""} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            สัดส่วนภาพ
            <select name="aspect" defaultValue={initial?.aspect ?? "16/9"} className={inputCls}>
              {Object.entries(SLIDE_ASPECTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            เอฟเฟกต์เปลี่ยนภาพ
            <select name="effect" defaultValue={initial?.effect ?? "kenburns"} className={inputCls}>
              {Object.entries(SLIDE_EFFECTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            ความเร็วเปลี่ยนสไลด์
            <select name="intervalSec" defaultValue={initial?.intervalSec ?? 6} className={inputCls}>
              {SLIDE_INTERVALS.map((sec) => <option key={sec} value={sec}>{sec === 0 ? "กดเปลี่ยนเอง" : `${sec} วินาที`}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            ตำแหน่งข้อความ
            <select name="textPos" defaultValue={initial?.textPos ?? "bottom-left"} className={inputCls}>
              {Object.entries(SLIDE_TEXT_POSITIONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            ความเข้มพื้นหลังข้อความ
            <select name="shade" defaultValue={initial?.shade ?? "medium"} className={inputCls}>
              {Object.entries(SLIDE_SHADES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            ฟอนต์หัวข้อสไลด์
            <select name="titleFont" defaultValue={initial?.titleFont ?? "inherit"} className={inputCls}>
              {Object.entries(SLIDE_FONTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <div className="flex items-end pb-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
              เผยแพร่ให้ทุกโรงเรียนดึงไปใช้ได้
            </label>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" disabled={pending} className="rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60">
            {pending ? "กำลังบันทึก…" : "บันทึกการตั้งค่าชุดสไลด์"}
          </button>
          {state.error && <span className="text-xs text-red-600">{state.error}</span>}
          {state.ok && <span className="text-xs text-emerald-700">✓ {state.ok}</span>}
        </div>
      </form>

      {initial && (
        <div className="space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">ภาพสไลด์ในชุดนี้ ({initial.slides.length})</h3>
            <button
              type="button"
              onClick={() => setAddingSlide((v) => !v)}
              className="rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              {addingSlide ? "ปิดฟอร์มเพิ่มสไลด์" : "+ เพิ่มภาพสไลด์"}
            </button>
          </div>

          {addingSlide && (
            <form
              onSubmit={submitWithoutReset(async (fd) => {
                await slideAction(fd);
                setNewImg(null);
                setNewMobImg(null);
                setAddingSlide(false);
                router.refresh();
              })}
              className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-950/50"
            >
              <input type="hidden" name="slideshowId" value={initial.id} />
              <input type="hidden" name="imageKey" value={newImg?.key ?? ""} />
              <input type="hidden" name="mobileImageKey" value={newMobImg?.key ?? ""} />
              <div className="grid gap-3 sm:grid-cols-2">
                <ImageField
                  name="cSlideImg"
                  label="ภาพสไลด์หลัก (แนวนอน) *"
                  uploadUrl="/admin/upload"
                  preset="centralSlide"
                  initial={newImg}
                  onChange={setNewImg}
                  previewClassName="h-24 w-44 object-cover"
                />
                <ImageField
                  name="cSlideMob"
                  label="ภาพสำหรับมือถือ (ไม่บังคับ)"
                  uploadUrl="/admin/upload"
                  preset="centralSlideMobile"
                  initial={newMobImg}
                  onChange={setNewMobImg}
                  previewClassName="h-24 w-20 object-cover"
                />
                <input name="title" placeholder="หัวข้อบนสไลด์" className={inputCls} />
                <input name="caption" placeholder="คำบรรยายสั้น ๆ" className={inputCls} />
                <input name="linkUrl" placeholder="ลิงก์เมื่อคลิก (/... หรือ https://...)" className={inputCls} />
                <input name="buttonText" placeholder="ข้อความบนปุ่ม (เช่น อ่านเพิ่มเติม)" className={inputCls} />
              </div>
              <div className="flex items-center gap-3">
                <button type="submit" disabled={savingSlide} className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                  {savingSlide ? "กำลังเพิ่ม…" : "เพิ่มสไลด์นี้เข้าชุด"}
                </button>
                {slideState.error && <span className="text-xs text-red-600">{slideState.error}</span>}
              </div>
            </form>
          )}

          {initial.slides.length > 0 && (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {initial.slides.map((sl) => (
                <div key={sl.id} className="flex items-center gap-3 rounded-xl border border-zinc-200 p-2.5 dark:border-zinc-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={sl.imageUrl} alt="" className="h-14 w-24 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold">{sl.title || "(ไม่มีหัวข้อ)"}</div>
                    {sl.caption && <div className="truncate text-[11px] text-zinc-500">{sl.caption}</div>}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      startTransition(async () => {
                        await deleteCentralSlideAction(sl.id);
                        router.refresh();
                      })
                    }
                    className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400"
                  >
                    ลบ
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
