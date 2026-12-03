"use client";

import { useRef, useState } from "react";
import type { ImagePreset } from "@/core/media/presets";
import { ACCEPT_VIDEOS, VIDEO_MAX_BYTES, VIDEO_MAX_SECONDS } from "@/core/media/video";
import { formatBytes, uploadImage } from "./upload-image";

export type VideoValue = { videoKey: string; videoUrl: string; posterKey: string; posterUrl: string };

/** Read duration/size and grab a still frame (the poster) in the browser — no server transcoding. */
async function inspect(file: File): Promise<{ duration: number; poster: File }> {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    await new Promise<void>((ok, fail) => {
      v.onloadedmetadata = () => ok();
      v.onerror = () => fail(new Error("เปิดวิดีโอนี้ไม่ได้ — ใช้ไฟล์ MP4 (H.264) หรือ WebM"));
    });
    let duration = v.duration;
    // Streamed recordings (browser/phone WebM) report Infinity until seeked to the end
    if (!Number.isFinite(duration)) {
      v.currentTime = 1e9;
      await new Promise<void>((ok) => {
        const done = () => Number.isFinite(v.duration) && ok();
        v.ondurationchange = done;
        v.ontimeupdate = done;
        setTimeout(ok, 5000);
      });
      duration = Number.isFinite(v.duration) ? v.duration : 0;
      v.ondurationchange = v.ontimeupdate = null;
    }
    v.currentTime = Math.min(0.5, duration > 0 ? duration / 2 : 0);
    await new Promise<void>((ok) => {
      v.onseeked = () => ok();
      setTimeout(ok, 3000);
    });
    const c = document.createElement("canvas");
    c.width = v.videoWidth || 1280;
    c.height = v.videoHeight || 720;
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
    if (!blob) throw new Error("สร้างภาพปกจากวิดีโอไม่ได้");
    return { duration, poster: new File([blob], "poster.jpg", { type: "image/jpeg" }) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Pick a short MP4/WebM (≤ 30 MB, ≤ 60 s): checks it, uploads a poster frame through the image
 * pipeline (`posterPreset`), then the video itself. Plays muted on the site.
 */
export function VideoField({
  schoolCode,
  label,
  posterPreset,
  value,
  onChange,
}: {
  schoolCode: string;
  label: string;
  posterPreset: ImagePreset;
  value: VideoValue | null;
  onChange: (v: VideoValue | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setNotice(null);
    if (file.size > VIDEO_MAX_BYTES) return setError(`วิดีโอใหญ่ ${formatBytes(file.size)} — จำกัด 30 MB ตัดให้สั้นลงหรือลดความละเอียดก่อน`);
    try {
      setBusy("กำลังตรวจวิดีโอ…");
      const { duration, poster } = await inspect(file);
      if (duration > VIDEO_MAX_SECONDS + 0.5) throw new Error(`วิดีโอยาว ${Math.round(duration)} วินาที — จำกัด ${VIDEO_MAX_SECONDS} วินาที`);
      setBusy("กำลังอัปโหลดภาพปก…");
      const img = await uploadImage(`/${schoolCode}/manage/upload`, poster, posterPreset, null);
      setBusy(`กำลังอัปโหลดวิดีโอ (${formatBytes(file.size)})…`);
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(`/${schoolCode}/manage/upload-video`, { method: "POST", body }).catch(() => null);
      const data = res ? await res.json().catch(() => ({})) : {};
      if (!res?.ok || !data.key) throw new Error(data.error ?? "อัปโหลดวิดีโอไม่สำเร็จ");
      onChange({ videoKey: data.key, videoUrl: data.url, posterKey: img.key, posterUrl: img.url });
      setNotice(`${Math.round(duration)} วินาที · ${formatBytes(file.size)}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-2 text-sm">
      <span>{label}</span>
      {value && (
        <video src={value.videoUrl} poster={value.posterUrl} muted playsInline controls className="w-full max-w-md rounded-md border border-zinc-200 bg-black dark:border-zinc-700" />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={Boolean(busy)}
          className="rounded-md border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          {busy ?? (value ? "เปลี่ยนวิดีโอ" : "เลือกวิดีโอ")}
        </button>
        {value && !busy && (
          <button type="button" onClick={() => onChange(null)} className="rounded-md px-3 py-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950">
            ลบวิดีโอ
          </button>
        )}
        {notice && <span className="text-xs text-green-700 dark:text-green-400">✓ {notice}</span>}
      </div>
      {error && <p className="text-red-600 dark:text-red-400">{error}</p>}
      <p className="text-xs text-zinc-500">
        MP4 หรือ WebM · ไม่เกิน 30 MB และ {VIDEO_MAX_SECONDS} วินาที · เล่นแบบปิดเสียงอัตโนมัติ · ระบบใช้เฟรมแรกเป็นภาพปก · ถ้ามีภาพนักเรียน ควรได้รับความยินยอมก่อน (PDPA)
      </p>
      <input
        ref={input}
        type="file"
        accept={ACCEPT_VIDEOS}
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
