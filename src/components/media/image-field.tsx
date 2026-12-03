"use client";

import { useState } from "react";
import type { ImagePreset } from "@/core/media/presets";
import { useImageUpload } from "./use-image-upload";

/**
 * Form field for one image (cover, logo, staff photo, …): pick -> crop -> upload,
 * then the storage key goes into a hidden input for the surrounding server action.
 */
export function ImageField({
  name,
  label,
  hint,
  uploadUrl,
  preset,
  initial,
  previewClassName = "aspect-video w-full max-w-sm object-cover",
  value: controlled,
  onChange,
  aspects,
}: {
  name: string;
  label: string;
  hint?: string;
  uploadUrl: string;
  preset: ImagePreset;
  initial: { key: string; url: string } | null;
  previewClassName?: string;
  /** Controlled mode: the parent owns the value */
  value?: { key: string; url: string } | null;
  onChange?: (v: { key: string; url: string } | null) => void;
  /** restrict crop shapes (defaults to the preset's) */
  aspects?: readonly string[];
}) {
  const [own, setOwn] = useState(initial);
  const value = controlled !== undefined ? controlled : own;
  const setValue = (v: { key: string; url: string } | null) => {
    setOwn(v);
    onChange?.(v);
  };
  const { pick, ui, busy, error, notice } = useImageUpload({
    uploadUrl,
    preset,
    aspects,
    onUploaded: (img) => setValue({ key: img.key, url: img.url }),
  });

  return (
    <div className="flex flex-col gap-2 text-sm">
      <span>{label}</span>
      <input type="hidden" name={name} value={value?.key ?? ""} />
      {value && (
        // eslint-disable-next-line @next/next/no-img-element -- our own media
        <img src={value.url} alt="" className={`rounded-md border border-zinc-200 bg-zinc-50 dark:border-zinc-700 ${previewClassName}`} />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={pick} disabled={busy} className="rounded-md border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800">
          {busy ? "กำลังประมวลผล…" : value ? "เปลี่ยนรูป" : "เลือกรูป"}
        </button>
        {value && !busy && (
          <button type="button" onClick={() => setValue(null)} className="rounded-md px-3 py-1.5 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950">
            ลบรูป
          </button>
        )}
        {notice && <span className="text-xs text-green-700 dark:text-green-400">✓ {notice}</span>}
      </div>
      {error && <p className="text-red-600 dark:text-red-400">{error}</p>}
      {hint && <p className="text-xs text-zinc-500">{hint}</p>}
      {ui}
    </div>
  );
}
