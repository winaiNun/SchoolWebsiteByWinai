"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Cropper, { type Area } from "react-easy-crop";
import { ASPECT_LABEL, aspectValue, type CropFractions } from "@/core/media/presets";

/**
 * Crop step before upload. Works on anything the browser can display; if it cannot
 * (e.g. HEIC on Chrome/Windows) the caller gets `onUnsupported` and uploads without
 * cropping — the server converts the file anyway.
 * Portaled to <body> so it never nests inside a surrounding <form>.
 */
export function ImageCropDialog({
  file,
  aspects,
  onCancel,
  onConfirm,
  onUnsupported,
}: {
  file: File;
  aspects: readonly string[];
  onCancel: () => void;
  onConfirm: (crop: CropFractions | null) => void;
  onUnsupported: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [aspect, setAspect] = useState(aspects[0] ?? "original");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);

  // Probe whether the browser can decode the file before showing the cropper
  useEffect(() => {
    let active = true; // ignore a probe whose effect was already cleaned up
    const url = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => active && setSrc(url);
    probe.onerror = () => active && onUnsupported();
    probe.src = url;
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file, onUnsupported]);

  useEffect(() => {
    if (src && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [src]);

  if (!src) return null;
  const ratio = aspectValue(aspect);

  return createPortal(
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="m-auto w-[min(44rem,calc(100vw-1.5rem))] rounded-xl bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-black/60 dark:bg-zinc-900 dark:text-zinc-100"
    >
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">ครอบและปรับรูป</h2>
          {aspects.length > 1 && (
            <div role="radiogroup" aria-label="สัดส่วนภาพ" className="flex flex-wrap gap-1">
              {aspects.map((a) => (
                <button
                  key={a}
                  type="button"
                  role="radio"
                  aria-checked={aspect === a}
                  onClick={() => {
                    setAspect(a);
                    setZoom(1);
                    setCrop({ x: 0, y: 0 });
                  }}
                  className={`rounded-full border px-3 py-1 text-xs ${aspect === a ? "border-blue-700 bg-blue-700 text-white" : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800"}`}
                >
                  {ASPECT_LABEL[a] ?? a}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative h-[min(60vh,26rem)] overflow-hidden rounded-lg bg-zinc-900">
          {ratio ? (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              aspect={ratio}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(pct) => setArea(pct)}
              showGrid
              objectFit="contain"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- local preview (object URL)
            <img src={src} alt="" className="h-full w-full object-contain" />
          )}
        </div>

        {ratio && (
          <label className="flex items-center gap-3 text-sm">
            <span className="shrink-0">ซูม</span>
            <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-full accent-blue-700" />
          </label>
        )}
        <p className="text-xs text-zinc-500">
          {ratio ? "ลากเพื่อเลื่อนตำแหน่ง ซูมด้วยแถบเลื่อนหรือสองนิ้ว" : "ใช้ภาพทั้งภาพ"} · ระบบย่อขนาดและแปลงเป็นไฟล์ที่เล็กลงให้อัตโนมัติ
        </p>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-md px-4 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={() => onConfirm(ratio && area ? { x: area.x / 100, y: area.y / 100, w: area.width / 100, h: area.height / 100 } : null)}
            className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
          >
            ใช้รูปนี้
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
