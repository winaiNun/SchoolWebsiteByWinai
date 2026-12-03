"use client";

import type { FocalPoint } from "@/core/site/layout";

/**
 * Click (or arrow-key) on the picture to mark the part that must always stay in frame.
 * Shows how the picture is cut on a wide screen and on a phone.
 */
export function FocalPointPicker({
  src,
  value,
  onChange,
  wideAspect = "16 / 9",
  phoneAspect = "4 / 5",
}: {
  src: string;
  value: FocalPoint;
  onChange: (v: FocalPoint) => void;
  wideAspect?: string;
  phoneAspect?: string;
}) {
  const pos = `${value.x}% ${value.y}%`;
  const set = (x: number, y: number) => onChange({ x: Math.round(Math.min(100, Math.max(0, x))), y: Math.round(Math.min(100, Math.max(0, y))) });

  return (
    <div className="flex flex-col gap-2 text-sm">
      <span>จุดสำคัญของภาพ — คลิกตรงส่วนที่ต้องเห็นเสมอ (เช่น ป้ายชื่อ ใบหน้า)</span>
      <div className="flex flex-wrap items-start gap-3">
        <button
          type="button"
          className="relative w-full max-w-xs cursor-crosshair overflow-hidden rounded-md border border-zinc-300 dark:border-zinc-700"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            set(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
          }}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 10 : 2;
            if (e.key === "ArrowLeft") set(value.x - step, value.y);
            else if (e.key === "ArrowRight") set(value.x + step, value.y);
            else if (e.key === "ArrowUp") set(value.x, value.y - step);
            else if (e.key === "ArrowDown") set(value.x, value.y + step);
            else return;
            e.preventDefault();
          }}
          aria-label={`จุดสำคัญของภาพ ${value.x}% จากซ้าย ${value.y}% จากบน (ใช้ลูกศรเลื่อนได้)`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- our media */}
          <img src={src} alt="" className="block w-full" draggable={false} />
          <span
            aria-hidden
            className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-600/60 shadow-[0_0_0_2px_rgba(0,0,0,0.4)]"
            style={{ left: `${value.x}%`, top: `${value.y}%` }}
          />
        </button>
        <div className="flex gap-2">
          <figure className="flex flex-col items-center gap-1 text-[11px] text-zinc-500">
            {/* eslint-disable-next-line @next/next/no-img-element -- our media */}
            <img src={src} alt="" className="w-32 rounded border border-zinc-300 object-cover dark:border-zinc-700" style={{ aspectRatio: wideAspect, objectPosition: pos }} />
            จอกว้าง
          </figure>
          <figure className="flex flex-col items-center gap-1 text-[11px] text-zinc-500">
            {/* eslint-disable-next-line @next/next/no-img-element -- our media */}
            <img src={src} alt="" className="w-16 rounded border border-zinc-300 object-cover dark:border-zinc-700" style={{ aspectRatio: phoneAspect, objectPosition: pos }} />
            มือถือ
          </figure>
        </div>
      </div>
    </div>
  );
}
