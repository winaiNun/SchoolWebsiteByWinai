"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type LightboxImage = { src: string; alt?: string };

/**
 * Clickable image(s) that open full-screen in a native <dialog>.
 * Supports several images (arrow keys / buttons / swipe) for future galleries.
 */
export function ImageLightbox({ images, className = "", thumbClassName = "" }: { images: LightboxImage[]; className?: string; thumbClassName?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const many = images.length > 1;

  const openAt = (i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();
  const step = useCallback((d: number) => setIndex((i) => (i + d + images.length) % images.length), [images.length]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || !many) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    dlg.addEventListener("keydown", onKey);
    return () => dlg.removeEventListener("keydown", onKey);
  }, [many, step]);

  const current = images[index];

  return (
    <>
      <div className={className}>
        {images.map((img, i) => (
          <button key={img.src} type="button" onClick={() => openAt(i)} className={`group relative block w-full cursor-zoom-in overflow-hidden ${thumbClassName}`} aria-label="ดูภาพขนาดใหญ่">
            {/* eslint-disable-next-line @next/next/no-img-element -- pre-resized media */}
            <img src={img.src} alt={img.alt ?? ""} className="w-full transition-transform duration-300 group-hover:scale-[1.02]" />
            <span className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-black/60 px-3 py-1 text-xs text-white opacity-90">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
              </svg>
              ขยายภาพ
            </span>
          </button>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        onClick={(e) => e.target === e.currentTarget && close()}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (!many || touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/90 p-0 backdrop:bg-black/70"
      >
        <div className="pointer-events-none flex h-full w-full items-center justify-center p-4 sm:p-10">
          {current && (
            // eslint-disable-next-line @next/next/no-img-element -- full-size media
            <img src={current.src} alt={current.alt ?? ""} className="pointer-events-auto max-h-full max-w-full rounded-lg object-contain shadow-2xl" />
          )}
        </div>
        <button type="button" onClick={close} aria-label="ปิด" className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        {many && (
          <>
            <button type="button" onClick={() => step(-1)} aria-label="ภาพก่อนหน้า" className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
              ‹
            </button>
            <button type="button" onClick={() => step(1)} aria-label="ภาพถัดไป" className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
              ›
            </button>
            <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-sm text-white">
              {index + 1} / {images.length}
            </p>
          </>
        )}
      </dialog>
    </>
  );
}
