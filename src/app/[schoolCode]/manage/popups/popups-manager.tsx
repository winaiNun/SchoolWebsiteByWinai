"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitWithoutReset } from "@/lib/form-submit";
import { savePopup, togglePopupActive, deletePopup, type PopupActionState } from "./actions";
import {
  parseYoutubeUrl,
  POPUP_ASPECT_RATIOS,
  POPUP_FREQUENCIES,
  POPUP_MEDIA_KINDS,
  type PopupAspectRatio,
  type PopupFrequency,
  type PopupMediaKind,
} from "@/core/popups/meta";
import { ImageField } from "@/components/media/image-field";
import { VideoField } from "@/components/media/video-field";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { formatOrderDate } from "@/core/orders/meta";

export type ManagedPopup = {
  id: string;
  title: string;
  mediaKind: PopupMediaKind;
  imageKey: string | null;
  imageUrl: string | null;
  videoKey: string | null;
  videoUrl: string | null;
  youtubeUrl: string | null;
  aspectRatio: PopupAspectRatio;
  linkUrl: string | null;
  linkLabel: string | null;
  frequency: PopupFrequency;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  shareWithChildren: boolean;
};

const field = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export function PopupsManager({
  schoolCode,
  isDistrict,
  items,
}: {
  schoolCode: string;
  isDistrict: boolean;
  items: ManagedPopup[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<ManagedPopup | null>(null);
  const [showForm, setShowForm] = useState(items.length === 0);
  const [busyId, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [mediaKind, setMediaKind] = useState<PopupMediaKind>("IMAGE");
  const [image, setImage] = useState<{ key: string; url: string } | null>(null);
  const [video, setVideo] = useState<{ videoKey: string; videoUrl: string; posterKey: string; posterUrl: string } | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [aspectRatio, setAspectRatio] = useState<PopupAspectRatio>("4:5");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [frequency, setFrequency] = useState<PopupFrequency>("daily");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [active, setActive] = useState(true);
  const [shareWithChildren, setShareWithChildren] = useState(false);

  const [state, action, pending] = useActionState<PopupActionState, FormData>(async (prev, fd) => {
    const res = await savePopup(prev, fd);
    if (res.ok) {
      router.refresh();
      setEditing(null);
      setShowForm(false);
    }
    return res;
  }, {});

  function startNew() {
    setEditing(null);
    setTitle("");
    setMediaKind("IMAGE");
    setImage(null);
    setVideo(null);
    setYoutubeUrl("");
    setAspectRatio("4:5");
    setLinkUrl("");
    setLinkLabel("");
    setFrequency("daily");
    setStartsAt("");
    setEndsAt("");
    setActive(true);
    setShareWithChildren(false);
    setShowForm(true);
  }

  function startEdit(it: ManagedPopup) {
    setEditing(it);
    setTitle(it.title);
    setMediaKind(it.mediaKind);
    setImage(it.imageKey && it.imageUrl ? { key: it.imageKey, url: it.imageUrl } : null);
    setVideo(
      it.videoKey && it.videoUrl && it.imageKey && it.imageUrl
        ? { videoKey: it.videoKey, videoUrl: it.videoUrl, posterKey: it.imageKey, posterUrl: it.imageUrl }
        : null,
    );
    setYoutubeUrl(it.youtubeUrl ?? "");
    setAspectRatio(it.aspectRatio);
    setLinkUrl(it.linkUrl ?? "");
    setLinkLabel(it.linkLabel ?? "");
    setFrequency(it.frequency);
    setStartsAt(it.startsAt ?? "");
    setEndsAt(it.endsAt ?? "");
    setActive(it.active);
    setShareWithChildren(it.shareWithChildren);
    setShowForm(true);
  }

  const ytPreview = mediaKind === "YOUTUBE" ? parseYoutubeUrl(youtubeUrl) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          หากเปิดใช้งานหลายรายการพร้อมกัน ระบบจะรวมเป็นสไลด์ในป๊อปอัปเดียว (ไม่เด้งซ้อนหลายกล่อง)
        </p>
        <button
          type="button"
          onClick={startNew}
          className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          + สร้างป๊อปอัปใหม่
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={submitWithoutReset(action)}
          className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">{editing ? "แก้ไขป๊อปอัป" : "สร้างป๊อปอัปใหม่"}</h2>
            {items.length > 0 && (
              <button type="button" onClick={() => setShowForm(false)} className="text-xs text-zinc-500 hover:underline">
                ยกเลิก
              </button>
            )}
          </div>

          <input type="hidden" name="schoolCode" value={schoolCode} />
          <input type="hidden" name="id" value={editing?.id ?? ""} />
          <input type="hidden" name="mediaKind" value={mediaKind} />
          <input type="hidden" name="aspectRatio" value={aspectRatio} />
          <input type="hidden" name="frequency" value={frequency} />
          <input type="hidden" name="imageKey" value={mediaKind === "VIDEO" ? (video?.posterKey ?? image?.key ?? "") : (image?.key ?? "")} />
          <input type="hidden" name="videoKey" value={mediaKind === "VIDEO" ? (video?.videoKey ?? "") : ""} />
          <input type="hidden" name="startsAt" value={startsAt} />
          <input type="hidden" name="endsAt" value={endsAt} />
          <input type="hidden" name="active" value={active ? "true" : "false"} />
          <input type="hidden" name="shareWithChildren" value={shareWithChildren ? "true" : "false"} />

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">ชื่อเรื่อง / คำอธิบายสั้น</span>
            <input
              name="title"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น เปิดรับสมัครนักเรียนใหม่ ปีการศึกษา 2570"
              className={field}
            />
          </label>

          {/* Media kind */}
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">ชนิดสื่อในป๊อปอัป</span>
            <div className="grid gap-2 sm:grid-cols-3">
              {(Object.keys(POPUP_MEDIA_KINDS) as PopupMediaKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setMediaKind(k);
                    if (k === "YOUTUBE" && aspectRatio === "auto") setAspectRatio("16:9");
                  }}
                  className={`flex flex-col gap-0.5 rounded-xl border p-3 text-left text-sm transition ${
                    mediaKind === k
                      ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:border-blue-400 dark:bg-blue-950/30"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <span className="font-semibold">{POPUP_MEDIA_KINDS[k].label}</span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">{POPUP_MEDIA_KINDS[k].hint}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Media picker */}
          {mediaKind === "IMAGE" && (
            <ImageField
              name="popupImageKeyField"
              uploadUrl={`/${schoolCode}/manage/upload`}
              preset="cover"
              label="ภาพโปสเตอร์ / แบนเนอร์ป๊อปอัป"
              initial={image}
              value={image}
              onChange={setImage}
            />
          )}

          {mediaKind === "VIDEO" && (
            <VideoField
              schoolCode={schoolCode}
              label="วิดีโอสั้น MP4 / WebM (เล่นอัตโนมัติแบบปิดเสียง ลื่นบนมือถือ)"
              posterPreset="cover"
              value={video}
              onChange={setVideo}
            />
          )}

          {mediaKind === "YOUTUBE" && (
            <div className="flex flex-col gap-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">ลิงก์ YouTube หรือ YouTube Shorts</span>
                <input
                  name="youtubeUrl"
                  value={youtubeUrl}
                  onChange={(e) => {
                    const v = e.target.value;
                    setYoutubeUrl(v);
                    const parsed = parseYoutubeUrl(v);
                    if (parsed?.isShort) setAspectRatio("9:16");
                  }}
                  placeholder="https://www.youtube.com/watch?v=... หรือ https://youtube.com/shorts/..."
                  className={field}
                />
              </label>
              {ytPreview && (
                <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {/* eslint-disable-next-line @next/next/no-img-element -- YouTube preview thumb */}
                  <img
                    src={`https://i.ytimg.com/vi/${ytPreview.id}/mqdefault.jpg`}
                    alt="YouTube preview"
                    className="h-14 w-24 rounded object-cover"
                  />
                  <span>
                    ตรวจพบวิดีโอ YouTube ({ytPreview.isShort ? "Shorts แนวตั้ง — แนะนำสัดส่วน 9:16" : "วิดีโอปกติ — แนะนำสัดส่วน 16:9"})
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Aspect ratios */}
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">สัดส่วนหน้าต่างป๊อปอัป (รองรับมือถืออัตโนมัติ)</span>
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {(Object.keys(POPUP_ASPECT_RATIOS) as PopupAspectRatio[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setAspectRatio(r)}
                  className={`flex flex-col gap-0.5 rounded-xl border p-2.5 text-left text-xs transition ${
                    aspectRatio === r
                      ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:border-blue-400 dark:bg-blue-950/30"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <span className="font-semibold">{POPUP_ASPECT_RATIOS[r].label}</span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{POPUP_ASPECT_RATIOS[r].hint}</span>
                </button>
              ))}
            </div>
          </div>

          {/* CTA link */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">ลิงก์ปุ่มกดเพิ่มเติม (ไม่บังคับ)</span>
              <input
                name="linkUrl"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://... หรือ /1000000001/news"
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">ข้อความบนปุ่มลิงก์</span>
              <input
                name="linkLabel"
                maxLength={80}
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                placeholder="เช่น อ่านรายละเอียด / สมัครเลย"
                className={field}
              />
            </label>
          </div>

          {/* Schedule & frequency */}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">ความถี่การแสดง</span>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as PopupFrequency)}
                className={field}
              >
                {(Object.keys(POPUP_FREQUENCIES) as PopupFrequency[]).map((f) => (
                  <option key={f} value={f}>{POPUP_FREQUENCIES[f].label}</option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-1 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">วันที่เริ่มแสดง</span>
                {startsAt && (
                  <button type="button" onClick={() => setStartsAt("")} className="text-xs text-red-600 hover:underline dark:text-red-400">
                    ล้าง
                  </button>
                )}
              </div>
              <ThaiDatePicker name="popupStartsAt" value={startsAt} onChange={setStartsAt} placeholder="เริ่มทันที" />
            </div>
            <div className="flex flex-col gap-1 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">วันที่หยุดแสดง</span>
                {endsAt && (
                  <button type="button" onClick={() => setEndsAt("")} className="text-xs text-red-600 hover:underline dark:text-red-400">
                    ล้าง
                  </button>
                )}
              </div>
              <ThaiDatePicker name="popupEndsAt" value={endsAt} onChange={setEndsAt} placeholder="ไม่มีกำหนด" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
              <span>เปิดใช้งานทันที</span>
            </label>
            {isDistrict && (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" checked={shareWithChildren} onChange={(e) => setShareWithChildren(e.target.checked)} />
                <span>ส่งป๊อปอัปประกาศนี้ไปแสดงบนเว็บโรงเรียนในสังกัดทั้งหมด</span>
              </label>
            )}
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              disabled={pending}
              className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {pending ? "กำลังบันทึก…" : editing ? "บันทึกการแก้ไข" : "สร้างป๊อปอัป"}
            </button>
            {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
            {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
          </div>
        </form>
      )}

      {/* Existing popups list */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">
          ยังไม่มีป๊อปอัปต้อนรับ — กด &ldquo;+ สร้างป๊อปอัปใหม่&rdquo; เพื่อเพิ่มภาพโปสเตอร์ วิดีโอสั้น หรือ YouTube
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((it) => {
            const yt = it.mediaKind === "YOUTUBE" ? parseYoutubeUrl(it.youtubeUrl) : null;
            const thumb = it.imageUrl || (yt ? `https://i.ytimg.com/vi/${yt.id}/mqdefault.jpg` : null);
            return (
              <div
                key={it.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="relative aspect-video w-full bg-zinc-100 dark:bg-zinc-800">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element -- preview
                    <img src={thumb} alt={it.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-zinc-400">ไม่มีภาพตัวอย่าง</div>
                  )}
                  <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        it.active ? "bg-emerald-600 text-white" : "bg-zinc-700 text-zinc-200"
                      }`}
                    >
                      {it.active ? "เปิดแสดง" : "ปิดอยู่"}
                    </span>
                    <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-medium text-white">
                      {it.mediaKind} · {it.aspectRatio}
                    </span>
                    {it.shareWithChildren && (
                      <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-medium text-white">
                        แชร์ทั้งเขต
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">{it.title}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    ความถี่: {POPUP_FREQUENCIES[it.frequency]?.label}
                    {(it.startsAt || it.endsAt) && (
                      <>
                        {" · "}ช่วงเวลา: {it.startsAt ? formatOrderDate(it.startsAt, false) : "ทันที"} –{" "}
                        {it.endsAt ? formatOrderDate(it.endsAt, false) : "ไม่มีกำหนด"}
                      </>
                    )}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => startEdit(it)}
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      disabled={busyId}
                      onClick={() =>
                        startTransition(async () => {
                          await togglePopupActive(schoolCode, it.id, !it.active);
                          router.refresh();
                        })
                      }
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      {it.active ? "ปิดชั่วคราว" : "เปิดแสดง"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId}
                      onClick={() => {
                        if (!confirm(`ลบป๊อปอัป "${it.title}" ใช่หรือไม่?`)) return;
                        startTransition(async () => {
                          await deletePopup(schoolCode, it.id);
                          router.refresh();
                        });
                      }}
                      className="ml-auto rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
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
