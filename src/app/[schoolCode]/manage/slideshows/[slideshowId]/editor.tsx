"use client";

import { confirmDialog } from "@/components/confirm-dialog";
import { submitWithoutReset } from "@/lib/form-submit";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  MAX_SLIDES,
  SLIDE_ASPECTS,
  SLIDE_EFFECTS,
  SLIDE_FONTS,
  SLIDE_INTERVALS,
  SLIDE_SHADES,
  SLIDE_TEXT_MAX,
  SLIDE_TEXT_POSITIONS,
  type SlideAspect,
  type SlideEffect,
  type SlideFont,
  type SlideShade,
  type SlideTextPos,
  type SlideView,
} from "@/core/slideshow/meta";
import type { SlideshowTexts } from "@/core/site/label";
import { mediaUrl } from "@/core/site/urls";
import { Slideshow } from "@/components/slideshow/slideshow";
import { ImageField } from "@/components/media/image-field";
import { FocalPointPicker } from "@/components/media/focal-point-picker";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { AppIcon } from "@/components/icons/registry";
import { VideoField } from "@/components/media/video-field";
import { LinkPicker } from "./link-picker";
import type { LinkTargetGroup } from "@/core/site/link-targets";
import { deleteSlide, deleteSlideshow, reorderSlides, saveSlide, saveSlideshow, toggleSlide, type SlideshowState } from "../actions";

export type EditorSlide = {
  id: string;
  imageKey: string;
  image: string;
  mobileImageKey: string | null;
  mobileImage: string | null;
  focusX: number;
  focusY: number;
  title: string | null;
  caption: string | null;
  linkUrl: string | null;
  linkNewTab: boolean;
  linkBroken: boolean;
  buttonText: string | null;
  textPos: SlideTextPos | null;
  videoKey: string | null;
  video: string | null;
  videoOnPhone: boolean;
  /** Bangkok local "YYYY-MM-DDTHH:mm" for the date pickers */
  startsAt: string | null;
  endsAt: string | null;
  startsAtMs: number | null;
  endsAtMs: number | null;
  enabled: boolean;
};
type Show = {
  id: string;
  name: string;
  aspect: SlideAspect;
  effect: SlideEffect;
  textPos: SlideTextPos;
  shade: SlideShade;
  titleFont: SlideFont;
  intervalSec: number;
  showArrows: boolean;
  showDots: boolean;
  shareWithChildren?: boolean;
};

const field = "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const card = "rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900";

function status(s: EditorSlide, now: number): { text: string; cls: string } {
  if (!s.enabled) return { text: "ปิดอยู่", cls: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300" };
  if (s.startsAtMs && s.startsAtMs > now) return { text: "ยังไม่ถึงเวลา", cls: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200" };
  if (s.endsAtMs && s.endsAtMs <= now) return { text: "หมดเวลาแล้ว", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200" };
  return { text: "แสดงอยู่", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" };
}

export function SlideshowEditor({
  schoolCode,
  isDistrict = false,
  show,
  slides,
  texts,
  brandColor,
  brandFg,
  linkTargets,
}: {
  schoolCode: string;
  isDistrict?: boolean;
  show: Show;
  slides: EditorSlide[];
  linkTargets: LinkTargetGroup[];
  texts: SlideshowTexts;
  brandColor: string;
  brandFg: string;
}) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [aspect, setAspect] = useState<SlideAspect>(show.aspect);
  const [effect, setEffect] = useState<SlideEffect>(show.effect);
  const [textPos, setTextPos] = useState<SlideTextPos>(show.textPos);
  const [shade, setShade] = useState<SlideShade>(show.shade);
  const [titleFont, setTitleFont] = useState<SlideFont>(show.titleFont);
  const [intervalSec, setIntervalSec] = useState<number>(show.intervalSec);
  const [showArrows, setShowArrows] = useState<boolean>(show.showArrows);
  const [showDots, setShowDots] = useState<boolean>(show.showDots);
  const [shareWithChildren, setShareWithChildren] = useState<boolean>(Boolean(show.shareWithChildren));
  const [pending, start] = useTransition();
  const [settings, saveSettings, savingSettings] = useActionState<SlideshowState, FormData>(saveSlideshow, {});

  const live = slides.filter((s) => status(s, now).text === "แสดงอยู่");
  const preview: SlideView[] = live.map((s) => ({
    id: s.id,
    image: s.image,
    mobileImage: s.mobileImage,
    focusX: s.focusX,
    focusY: s.focusY,
    title: s.title,
    caption: s.caption,
    linkUrl: s.linkUrl,
    linkNewTab: s.linkNewTab,
    buttonText: s.buttonText,
    textPos: s.textPos,
    video: s.video,
    videoOnPhone: s.videoOnPhone,
  }));
  const move = (i: number, d: -1 | 1) => {
    const ids = slides.map((s) => s.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    start(async () => {
      await reorderSlides(schoolCode, show.id, ids);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Settings */}
      <form onSubmit={submitWithoutReset(saveSettings)} className={`${card} flex flex-col gap-4`}>
        <input type="hidden" name="schoolCode" value={schoolCode} />
        <input type="hidden" name="slideshowId" value={show.id} />
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-56 flex-1 flex-col gap-1 text-sm">
            ชื่อชุดสไลด์
            <input name="name" defaultValue={show.name} required maxLength={80} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            เปลี่ยนสไลด์ทุก
            <select
              name="intervalSec"
              value={intervalSec}
              onChange={(e) => setIntervalSec(Number(e.target.value))}
              className={field}
            >
              {SLIDE_INTERVALS.map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? "ไม่เลื่อนอัตโนมัติ (กดเอง)" : `${n} วินาที`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-1 font-medium">เอฟเฟกต์การเปลี่ยนสไลด์ (ดูตัวอย่างสดด้านล่างได้ทันที)</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(SLIDE_EFFECTS) as SlideEffect[]).map((ef) => (
              <label
                key={ef}
                className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zinc-200 px-3 py-2.5 transition-colors hover:bg-zinc-50 has-[:checked]:border-blue-600 has-[:checked]:bg-blue-50/50 has-[:checked]:ring-1 has-[:checked]:ring-blue-600 dark:border-zinc-700 dark:hover:bg-zinc-800/50 dark:has-[:checked]:bg-blue-950/40"
              >
                <input type="radio" name="effect" value={ef} checked={effect === ef} onChange={() => setEffect(ef)} className="mt-0.5" />
                <span className="flex flex-col">
                  <span className="font-medium leading-snug">{SLIDE_EFFECTS[ef].label}</span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">{SLIDE_EFFECTS[ef].hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm">
            ตำแหน่งหัวข้อ คำอธิบาย และปุ่ม (ค่าเริ่มต้นของชุด)
            <select name="textPos" value={textPos} onChange={(e) => setTextPos(e.target.value as SlideTextPos)} className={field}>
              {(Object.keys(SLIDE_TEXT_POSITIONS) as SlideTextPos[]).map((pos) => (
                <option key={pos} value={pos}>
                  {SLIDE_TEXT_POSITIONS[pos].label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            ความเข้มเงาพื้นหลังข้อความ
            <select name="shade" value={shade} onChange={(e) => setShade(e.target.value as SlideShade)} className={field}>
              {(Object.keys(SLIDE_SHADES) as SlideShade[]).map((sh) => (
                <option key={sh} value={sh}>
                  {SLIDE_SHADES[sh].label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            ฟอนต์หัวข้อสไลด์ (ไม่อิงฟอนต์หลักได้)
            <select name="titleFont" value={titleFont} onChange={(e) => setTitleFont(e.target.value as SlideFont)} className={field}>
              {(Object.keys(SLIDE_FONTS) as SlideFont[]).map((f) => (
                <option key={f} value={f}>
                  {SLIDE_FONTS[f].label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-1">สัดส่วนภาพของชุดนี้</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(SLIDE_ASPECTS) as SlideAspect[]).map((a) => (
              <label key={a} className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 has-[:checked]:border-blue-600 has-[:checked]:ring-1 has-[:checked]:ring-blue-600 dark:border-zinc-700">
                <input type="radio" name="aspect" value={a} checked={aspect === a} onChange={() => setAspect(a)} />
                <span className="inline-block h-4 rounded-sm bg-zinc-300 dark:bg-zinc-600" style={{ aspectRatio: SLIDE_ASPECTS[a].css }} aria-hidden />
                {SLIDE_ASPECTS[a].label}
              </label>
            ))}
          </div>
          {aspect !== show.aspect && slides.length > 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-400">ภาพเดิมถูกครอปไว้ที่ {SLIDE_ASPECTS[show.aspect].label} — เปลี่ยนแล้วระบบจะตัดภาพให้พอดีตามจุดสำคัญ แนะนำอัปโหลดภาพใหม่ให้ตรงสัดส่วน</p>
          )}
        </fieldset>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="showArrows" checked={showArrows} onChange={(e) => setShowArrows(e.target.checked)} /> แสดงลูกศรซ้าย/ขวา
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="showDots" checked={showDots} onChange={(e) => setShowDots(e.target.checked)} /> แสดงจุดบอกตำแหน่ง
          </label>
          {isDistrict && (
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
              <input type="checkbox" name="shareWithChildren" checked={shareWithChildren} onChange={(e) => setShareWithChildren(e.target.checked)} />
              แชร์ให้โรงเรียนในสังกัดดึงไปใช้งานได้
            </label>
          )}
          <span className="flex-1" />
          <button disabled={savingSettings} className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
            {savingSettings ? "กำลังบันทึก…" : "บันทึกการตั้งค่า"}
          </button>
        </div>
        {settings.error && <p className="text-sm text-red-600 dark:text-red-400">{settings.error}</p>}
        {settings.ok && <p className="text-sm text-green-700 dark:text-green-400">{settings.ok}</p>}
      </form>

      {/* Live preview */}
      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">ตัวอย่างที่ผู้เข้าชมเห็นตอนนี้ ({live.length} สไลด์)</h2>
          <div role="radiogroup" aria-label="ขนาดจอตัวอย่าง" className="inline-flex rounded-full bg-zinc-100 p-0.5 text-sm dark:bg-zinc-800">
            {(["desktop", "phone"] as const).map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={device === d}
                onClick={() => setDevice(d)}
                className={`rounded-full px-3 py-1 ${device === d ? "bg-white shadow dark:bg-zinc-700" : "opacity-70"}`}
              >
                {d === "desktop" ? "คอมพิวเตอร์" : "มือถือ"}
              </button>
            ))}
          </div>
        </div>
        {preview.length ? (
          <div
            className={`site mx-auto ${device === "phone" ? "max-w-[375px]" : ""}`}
            style={{ "--surface": "transparent", "--brand": brandColor, "--brand-fg": brandFg } as React.CSSProperties}
          >
            <Slideshow
              key={`${device}-${aspect}-${effect}-${textPos}-${shade}-${titleFont}-${intervalSec}`}
              slides={preview}
              aspect={aspect}
              effect={effect}
              textPos={textPos}
              shade={shade}
              titleFont={titleFont}
              intervalSec={intervalSec}
              showArrows={showArrows}
              showDots={showDots}
              texts={texts}
              forcePhone={device === "phone"}
            />
          </div>
        ) : (
          <p className="rounded-xl bg-zinc-50 px-4 py-8 text-center text-sm text-zinc-500 dark:bg-zinc-950">ยังไม่มีสไลด์ที่แสดงอยู่ — เพิ่มสไลด์ด้านล่าง</p>
        )}
      </section>

      {/* Slides */}
      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">
            สไลด์ ({slides.length}/{MAX_SLIDES})
          </h2>
          {slides.length < MAX_SLIDES && editing !== "new" && (
            <button type="button" onClick={() => setEditing("new")} className="rounded-md bg-blue-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-800">
              + เพิ่มสไลด์
            </button>
          )}
        </div>

        {editing === "new" && <SlideForm schoolCode={schoolCode} showId={show.id} aspect={aspect} linkTargets={linkTargets} onDone={() => setEditing(null)} />}

        <ol className={`flex flex-col gap-2 ${pending ? "opacity-60" : ""}`}>
          {slides.map((s, i) => {
            const st = status(s, now);
            return (
              <li key={s.id} className="rounded-xl border border-zinc-200 dark:border-zinc-800">
                <div className="flex flex-wrap items-center gap-3 p-2.5">
                  <span className="w-6 text-center text-sm text-zinc-400">{i + 1}</span>
                  {/* eslint-disable-next-line @next/next/no-img-element -- our media */}
                  <img src={s.image} alt="" className="h-14 w-24 shrink-0 rounded-md object-cover" style={{ objectPosition: `${s.focusX}% ${s.focusY}%` }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{s.title || <span className="text-zinc-400">(ไม่มีหัวข้อ)</span>}</p>
                    <p className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className={`rounded-full px-2 py-0.5 ${st.cls}`}>{st.text}</span>
                      {s.video && <span>วิดีโอ</span>}
                      {s.mobileImage && <span>มีภาพมือถือ</span>}
                      {s.linkUrl && !s.linkBroken && <span>มีลิงก์</span>}
                      {s.linkBroken && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-800 dark:bg-red-950 dark:text-red-200">ลิงก์เสีย — ปลายทางถูกลบหรือยังไม่เผยแพร่</span>}
                      {s.textPos && <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">ตำแหน่ง: {SLIDE_TEXT_POSITIONS[s.textPos].label}</span>}
                      {(s.startsAt || s.endsAt) && <span>ตั้งช่วงวันแสดง</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" disabled={i === 0 || pending} onClick={() => move(i, -1)} className="rounded px-2 py-1 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800" aria-label="เลื่อนขึ้น">
                      ↑
                    </button>
                    <button type="button" disabled={i === slides.length - 1 || pending} onClick={() => move(i, 1)} className="rounded px-2 py-1 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800" aria-label="เลื่อนลง">
                      ↓
                    </button>
                    <label className="flex items-center gap-1 px-2 text-xs" title="เปิด/ปิดการแสดงสไลด์นี้">
                      <input
                        type="checkbox"
                        checked={s.enabled}
                        disabled={pending}
                        onChange={(e) =>
                          start(async () => {
                            await toggleSlide(schoolCode, s.id, e.target.checked);
                            router.refresh();
                          })
                        }
                      />
                      แสดง
                    </label>
                    <button type="button" onClick={() => setEditing(editing === s.id ? null : s.id)} className="rounded-md border border-zinc-300 px-2.5 py-1 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={async () => {
                        if (!(await confirmDialog({ title: "ลบสไลด์นี้?", message: "ภาพของสไลด์จะถูกลบด้วยและกู้คืนไม่ได้", confirmText: "ลบสไลด์" }))) return;
                        start(async () => {
                          await deleteSlide(schoolCode, s.id);
                          router.refresh();
                        });
                      }}
                      className="rounded-md px-2.5 py-1 text-sm text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      ลบ
                    </button>
                  </div>
                </div>
                {editing === s.id && (
                  <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
                    <SlideForm schoolCode={schoolCode} showId={show.id} aspect={aspect} slide={s} linkTargets={linkTargets} onDone={() => setEditing(null)} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={async () => {
            if (!(await confirmDialog({ title: `ลบชุดสไลด์ “${show.name}”?`, message: "สไลด์และภาพทั้งหมดในชุดนี้จะถูกลบ และกู้คืนไม่ได้", confirmText: "ลบชุดสไลด์" }))) return;
            start(() => deleteSlideshow(schoolCode, show.id));
          }}
          className="rounded-md px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
        >
          ลบชุดสไลด์นี้
        </button>
      </div>
    </div>
  );
}

function SlideForm({
  schoolCode,
  showId,
  aspect,
  slide,
  linkTargets,
  onDone,
}: {
  schoolCode: string;
  showId: string;
  aspect: SlideAspect;
  slide?: EditorSlide;
  linkTargets: LinkTargetGroup[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState<SlideshowState, FormData>(saveSlide, {});
  const [image, setImage] = useState(slide ? { key: slide.imageKey, url: slide.image } : null);
  const [mobile, setMobile] = useState(slide?.mobileImageKey ? { key: slide.mobileImageKey, url: mediaUrl(schoolCode, slide.mobileImageKey) } : null);
  const [focus, setFocus] = useState({ x: slide?.focusX ?? 50, y: slide?.focusY ?? 50 });
  const [link, setLink] = useState(slide?.linkUrl ?? "");
  const [kind, setKind] = useState<"image" | "video">(slide?.videoKey ? "video" : "image");
  const [video, setVideo] = useState(slide?.videoKey && slide.video ? { key: slide.videoKey, url: slide.video } : null);

  useEffect(() => {
    if (state.ok) {
      onDone();
      router.refresh();
    }
  }, [state, onDone, router]);

  return (
    <form onSubmit={submitWithoutReset(action)} className="mb-3 flex flex-col gap-4 rounded-xl bg-zinc-50 p-4 dark:bg-zinc-950">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <input type="hidden" name="slideshowId" value={showId} />
      {slide && <input type="hidden" name="slideId" value={slide.id} />}
      <input type="hidden" name="imageKey" value={image?.key ?? ""} />
      <input type="hidden" name="mobileImageKey" value={mobile?.key ?? ""} />
      <input type="hidden" name="focusX" value={focus.x} />
      <input type="hidden" name="focusY" value={focus.y} />
      <input type="hidden" name="videoKey" value={kind === "video" ? (video?.key ?? "") : ""} />

      <p className="text-sm font-semibold">{slide ? "แก้ไขสไลด์" : "เพิ่มสไลด์ใหม่"}</p>
      <div className="flex flex-wrap gap-2 text-sm" role="radiogroup" aria-label="ชนิดสไลด์">
        {(
          [
            ["image", "ภาพ / ภาพเคลื่อนไหว (GIF)"],
            ["video", "วิดีโอสั้น"],
          ] as const
        ).map(([k, t]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className={`rounded-md border px-3 py-1.5 ${kind === k ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" : "border-zinc-300 dark:border-zinc-700"}`}
          >
            {t}
          </button>
        ))}
      </div>
      {kind === "image" ? (
        <ImageField
          name=""
          label={`ภาพสไลด์ (${SLIDE_ASPECTS[aspect].label})`}
          hint="ระบบครอปตามสัดส่วนของชุดนี้ · GIF เคลื่อนไหวได้ (ครอปไม่ได้ ระบบตัดตามจุดสำคัญแทน) · ถ้ามีภาพนักเรียน ควรได้รับความยินยอมก่อนเผยแพร่ (PDPA)"
          uploadUrl={`/${schoolCode}/manage/upload`}
          preset="slide"
          aspects={[aspect]}
          initial={image}
          value={image}
          onChange={(v) => {
            setImage(v);
            setFocus({ x: 50, y: 50 });
          }}
          previewClassName="w-full max-w-md object-cover"
        />
      ) : (
        <>
          <VideoField
            schoolCode={schoolCode}
            label="วิดีโอสไลด์ (สไลด์นี้จะรอวิดีโอเล่นจบก่อนเปลี่ยน)"
            posterPreset="slide"
            value={video && image ? { videoKey: video.key, videoUrl: video.url, posterKey: image.key, posterUrl: image.url } : null}
            onChange={(v) => {
              setVideo(v ? { key: v.videoKey, url: v.videoUrl } : null);
              setImage(v ? { key: v.posterKey, url: v.posterUrl } : null);
              setFocus({ x: 50, y: 50 });
            }}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="videoOnPhone" defaultChecked={slide?.videoOnPhone ?? false} /> เล่นวิดีโอบนมือถือด้วย (ค่าเริ่มต้น: มือถือแสดงภาพปก)
          </label>
        </>
      )}
      {image && <FocalPointPicker src={image.url} value={focus} onChange={setFocus} wideAspect={SLIDE_ASPECTS[aspect].css} />}
      <ImageField
        name=""
        label="ภาพสำหรับมือถือ (ไม่บังคับ · แนวตั้ง 4:5)"
        hint="ใช้เมื่อภาพแนวนอนมีตัวหนังสือเล็กจนมือถืออ่านไม่ออก · ไม่ใส่ = ใช้ภาพหลักตัดตามจุดสำคัญ"
        uploadUrl={`/${schoolCode}/manage/upload`}
        preset="slideMobile"
        initial={mobile}
        value={mobile}
        onChange={setMobile}
        previewClassName="h-40 w-32 object-cover"
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          หัวข้อบนสไลด์ (ไม่บังคับ)
          <input name="title" defaultValue={slide?.title ?? ""} maxLength={SLIDE_TEXT_MAX.title} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          คำบรรยาย (ไม่บังคับ)
          <input name="caption" defaultValue={slide?.caption ?? ""} maxLength={SLIDE_TEXT_MAX.caption} className={field} />
        </label>
        <div className="sm:col-span-2">
          <LinkPicker targets={linkTargets} value={link} onChange={setLink} newTab={slide?.linkNewTab ?? true} broken={slide?.linkBroken ?? false} />
        </div>
        <label className="flex flex-col gap-1 text-sm">
          ข้อความปุ่ม
          <input name="buttonText" defaultValue={slide?.buttonText ?? ""} maxLength={SLIDE_TEXT_MAX.buttonText} disabled={!link.trim()} placeholder="ดูรายละเอียด" className={`${field} disabled:opacity-50`} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          ตำแหน่งข้อความเฉพาะสไลด์นี้ (ไม่บังคับ)
          <select name="textPos" defaultValue={slide?.textPos ?? ""} className={field}>
            <option value="">ตามค่าเริ่มต้นของชุดสไลด์</option>
            {(Object.keys(SLIDE_TEXT_POSITIONS) as SlideTextPos[]).map((pos) => (
              <option key={pos} value={pos}>
                {SLIDE_TEXT_POSITIONS[pos].label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1 text-sm">
          เริ่มแสดง (ไม่บังคับ)
          <ThaiDatePicker name="startsAt" value={slide?.startsAt ?? undefined} withTime placeholder="แสดงทันที" />
        </div>
        <div className="flex flex-col gap-1 text-sm">
          หยุดแสดง (ไม่บังคับ)
          <ThaiDatePicker name="endsAt" value={slide?.endsAt ?? undefined} withTime placeholder="แสดงไปเรื่อย ๆ" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="enabled" defaultChecked={slide?.enabled ?? true} /> แสดงสไลด์นี้
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button disabled={pending || !image} className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : slide ? "บันทึกสไลด์" : "เพิ่มสไลด์"}
        </button>
        <button type="button" onClick={onDone} className="rounded-md px-4 py-2 text-sm hover:bg-zinc-200 dark:hover:bg-zinc-800">
          ยกเลิก
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      </div>
      <p className="flex items-center gap-1 text-xs text-zinc-500">
        <AppIcon name="alert" className="h-3.5 w-3.5" /> หมดช่วงวันแสดงแล้ว สไลด์จะซ่อนเองโดยไม่ต้องลบ
      </p>
    </form>
  );
}
