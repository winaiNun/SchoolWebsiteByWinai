"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type LightboxImage = { src: string; alt?: string };

const Ctx = createContext<((index: number) => void) | null>(null);

/**
 * One full-screen viewer (native <dialog>) shared by every <ZoomImage> inside it,
 * so a post's cover and inline images can be browsed as one set
 * (buttons, arrow keys or swipe).
 */
export function LightboxGroup({ images, children }: { images: LightboxImage[]; children: React.ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const many = images.length > 1;

  const open = useCallback((i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
  }, []);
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
  const roundBtn = "absolute flex items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25";

  return (
    <Ctx.Provider value={open}>
      {children}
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
        <div className="pointer-events-none flex h-full w-full flex-col items-center justify-center gap-3 p-4 sm:p-10">
          {current && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- full-size media */}
              <img src={current.src} alt={current.alt ?? ""} className="pointer-events-auto max-h-[85%] max-w-full rounded-lg object-contain shadow-2xl" />
              {current.alt && <p className="max-w-2xl text-center text-sm text-white/80">{current.alt}</p>}
            </>
          )}
        </div>
        <button type="button" onClick={close} aria-label="ปิด" className={`${roundBtn} right-4 top-4 h-11 w-11`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        {many && (
          <>
            <button type="button" onClick={() => step(-1)} aria-label="ภาพก่อนหน้า" className={`${roundBtn} left-3 top-1/2 h-12 w-12 -translate-y-1/2 text-2xl`}>
              ‹
            </button>
            <button type="button" onClick={() => step(1)} aria-label="ภาพถัดไป" className={`${roundBtn} right-3 top-1/2 h-12 w-12 -translate-y-1/2 text-2xl`}>
              ›
            </button>
            <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-sm text-white">
              {index + 1} / {images.length}
            </p>
          </>
        )}
      </dialog>
    </Ctx.Provider>
  );
}

/** Clickable image that opens the surrounding LightboxGroup at `index`. */
export function ZoomImage({ index, src, alt, className = "", imgClassName = "w-full", badge }: { index: number; src: string; alt?: string; className?: string; imgClassName?: string; badge?: string }) {
  const open = useContext(Ctx);
  return (
    <button type="button" onClick={() => open?.(index)} className={`group relative block w-full cursor-zoom-in overflow-hidden ${className}`} aria-label={alt ? `ดูภาพ: ${alt}` : "ดูภาพขนาดใหญ่"}>
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-resized or external media */}
      <img src={src} alt={alt ?? ""} loading="lazy" className={`${imgClassName} transition-transform duration-300 group-hover:scale-[1.02]`} />
      {badge && (
        <span className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-black/60 px-3 py-1 text-xs text-white opacity-90">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
          </svg>
          {badge}
        </span>
      )}
    </button>
  );
}
