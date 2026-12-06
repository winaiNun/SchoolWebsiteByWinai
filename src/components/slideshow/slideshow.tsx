"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fillLabel } from "@/core/site/labels";
import {
  MOBILE_ASPECT,
  SLIDE_ASPECTS,
  type SlideAspect,
  type SlideEffect,
  type SlideShade,
  type SlideTextPos,
  type SlideView,
} from "@/core/slideshow/meta";
import type { SlideshowTexts } from "@/core/site/label";

function textBoxClasses(pos: SlideTextPos): { wrap: string; inner: string } {
  switch (pos) {
    case "bottom-center":
      return {
        wrap: "@2xl:inset-x-0 @2xl:bottom-0 @2xl:px-10 @2xl:pb-14 @2xl:text-center",
        inner: "mx-auto flex flex-col items-start @2xl:items-center",
      };
    case "bottom-right":
      return {
        wrap: "@2xl:inset-x-0 @2xl:bottom-0 @2xl:px-10 @2xl:pb-14 @2xl:text-right",
        inner: "flex flex-col items-start @2xl:items-end",
      };
    case "center":
      return {
        wrap: "@2xl:inset-0 @2xl:flex @2xl:items-center @2xl:justify-center @2xl:px-10 @2xl:text-center",
        inner: "mx-auto flex flex-col items-start @2xl:items-center",
      };
    case "top-left":
      return {
        wrap: "@2xl:inset-x-0 @2xl:top-0 @2xl:px-10 @2xl:pt-10",
        inner: "flex flex-col items-start",
      };
    default: // bottom-left
      return {
        wrap: "@2xl:inset-x-0 @2xl:bottom-0 @2xl:px-10 @2xl:pb-14",
        inner: "flex flex-col items-start",
      };
  }
}

function shadeClass(shade: SlideShade, pos: SlideTextPos): string | null {
  if (shade === "none") return null;
  if (pos === "center") {
    if (shade === "light") return "bg-black/25";
    if (shade === "dark") return "bg-black/60";
    return "bg-black/42";
  }
  if (pos === "top-left") {
    if (shade === "light") return "bg-gradient-to-b from-black/45 via-black/10 to-transparent";
    if (shade === "dark") return "bg-gradient-to-b from-black/85 via-black/40 to-transparent";
    return "bg-gradient-to-b from-black/68 via-black/22 to-transparent";
  }
  // bottom-*
  if (shade === "light") return "bg-gradient-to-t from-black/48 via-black/12 to-transparent";
  if (shade === "dark") return "bg-gradient-to-t from-black/88 via-black/45 to-transparent";
  return "bg-gradient-to-t from-black/72 via-black/24 to-transparent";
}

/**
 * Accessible, GPU-accelerated carousel with 6 transition effects (slide, fade, kenburns, curtain, depth, blur),
 * 5 text/button positions, adjustable shade, staggered text entrance, and an animated progress bar.
 */
export function Slideshow({
  slides,
  aspect,
  intervalSec,
  effect = "slide",
  textPos = "bottom-left",
  shade = "medium",
  showArrows,
  showDots,
  texts,
  fullBleed = false,
  className = "",
  forcePhone,
}: {
  slides: SlideView[];
  aspect: SlideAspect;
  intervalSec: number;
  effect?: SlideEffect;
  textPos?: SlideTextPos;
  shade?: SlideShade;
  showArrows: boolean;
  showDots: boolean;
  texts: SlideshowTexts;
  fullBleed?: boolean;
  className?: string;
  /** back-office preview: behave like a phone whatever the real screen width */
  forcePhone?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [playing, setPlaying] = useState(intervalSec > 0);
  const [hover, setHover] = useState(false);
  const [keyFocus, setKeyFocus] = useState(false);
  const hold = hover || keyFocus;
  const [touched, setTouched] = useState(0);
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean; id: number } | null>(null);
  const swipeX = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [phoneScreen, setPhone] = useState(false);
  const [saveData, setSaveData] = useState(false);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const [videoFailed, setVideoFailed] = useState<Record<string, boolean>>({});
  const phone = forcePhone ?? phoneScreen;
  const count = slides.length;
  const isScrollMode = effect === "slide";

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const mp = matchMedia("(max-width: 639px)");
    const sync = () => {
      setReduced(mq.matches);
      setPhone(mp.matches);
      setSaveData((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true);
    };
    sync();
    mq.addEventListener("change", sync);
    mp.addEventListener("change", sync);
    return () => {
      mq.removeEventListener("change", sync);
      mp.removeEventListener("change", sync);
    };
  }, []);

  const goTo = useCallback(
    (i: number) => {
      if (count === 0) return;
      const next = ((i % count) + count) % count;
      if (isScrollMode) {
        const el = track.current;
        if (!el) return;
        el.scrollTo({ left: next * el.clientWidth, behavior: reduced ? "auto" : "smooth" });
      } else {
        setIndex((cur) => {
          if (cur !== next) setPrevIndex(cur);
          return next;
        });
        setEndedAt(null);
      }
    },
    [count, reduced, isScrollMode],
  );

  const onScroll = () => {
    if (!isScrollMode) return;
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setIndex(i);
    setEndedAt((e) => (e === i ? e : null));
  };

  const playsVideo = useCallback(
    (s: SlideView) => Boolean(s.video) && !reduced && !saveData && (s.videoOnPhone || !phone) && !videoFailed[s.id],
    [reduced, saveData, phone, videoFailed],
  );
  const safeIndex = Math.min(index, Math.max(0, count - 1));
  const currentIsVideo = count > 0 && playsVideo(slides[safeIndex]);

  useEffect(() => {
    videos.current.forEach((v, i) => {
      if (!v) return;
      if (i === safeIndex && playing) {
        if (v.ended || v.currentTime > 0.1) v.currentTime = 0;
        v.play().catch(() => setVideoFailed((f) => ({ ...f, [slides[i].id]: true })));
      } else v.pause();
    });
  }, [safeIndex, playing, slides, currentIsVideo]);

  useEffect(() => {
    if (count < 2 || !playing || intervalSec <= 0 || hold || reduced || dragging) return;
    const videoDone = currentIsVideo && endedAt === safeIndex;
    const ms = videoDone ? 600 : currentIsVideo ? 65_000 : Math.max(2, intervalSec) * 1000;
    const t = setTimeout(() => {
      if (document.visibilityState === "visible") goTo(safeIndex + 1);
    }, ms);
    return () => clearTimeout(t);
  }, [count, playing, hold, reduced, dragging, intervalSec, safeIndex, goTo, currentIsVideo, endedAt, touched]);

  // Desktop drag (scroll mode)
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrollMode || e.pointerType !== "mouse" || e.button !== 0 || count < 2 || !track.current) return;
    drag.current = { x: e.clientX, left: track.current.scrollLeft, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = track.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 6) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      el.setPointerCapture(d.id);
    }
    el.scrollLeft = d.left - dx;
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = track.current;
    drag.current = null;
    if (!d || !el || !d.moved) return;
    const dx = e.clientX - d.x;
    const start = Math.round(d.left / el.clientWidth);
    const target = Math.abs(dx) > el.clientWidth / 5 ? start + (dx < 0 ? 1 : -1) : start;
    setDragging(false);
    el.scrollTo({ left: Math.max(0, Math.min(count - 1, target)) * el.clientWidth, behavior: reduced ? "auto" : "smooth" });
  };

  if (count === 0) return null;
  const ratio = SLIDE_ASPECTS[aspect].css;
  const [w, h] = aspect.split("/").map(Number);
  const current = slides[safeIndex];
  const rh = phone && current.mobileImage ? 5 / 4 : h / w;
  const roundBtn =
    "flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";

  /** Compute CSS classes & inline styles for stacked transition effects (fade / kenburns / curtain / depth / blur). */
  const stackedSlideStyle = (i: number): { cls: string; style: React.CSSProperties } => {
    const active = i === safeIndex;
    const wasPrev = i === prevIndex;
    const base = "transition-all duration-700 ease-out";

    if (effect === "curtain") {
      return {
        cls: `${base} ${active ? "z-20 opacity-100" : wasPrev ? "z-10 opacity-100" : "z-0 opacity-0 pointer-events-none"}`,
        style: {
          clipPath: active ? "inset(0 0 0 0)" : wasPrev ? "inset(0 0 0 0)" : "inset(0 0 0 100%)",
          transform: active ? "scale(1)" : wasPrev ? "scale(1.03)" : "scale(1.05)",
        },
      };
    }
    if (effect === "depth") {
      return {
        cls: `${base} ${active ? "z-20 opacity-100 shadow-2xl" : wasPrev ? "z-10 opacity-45" : "z-0 opacity-0 pointer-events-none"}`,
        style: {
          transform: active ? "translateX(0) scale(1)" : wasPrev ? "translateX(-6%) scale(0.92)" : "translateX(12%) scale(1.02)",
        },
      };
    }
    if (effect === "blur") {
      return {
        cls: `${base} ${active ? "z-20 opacity-100" : "z-0 opacity-0 pointer-events-none"}`,
        style: {
          filter: active ? "blur(0px)" : "blur(14px)",
          transform: active ? "scale(1)" : "scale(1.06)",
        },
      };
    }
    // fade & kenburns
    return {
      cls: `${base} ${active ? "z-20 opacity-100" : "z-0 opacity-0 pointer-events-none"}`,
      style: {},
    };
  };

  const renderSlideInner = (s: SlideView, i: number) => {
    const active = i === safeIndex;
    const pos = `${s.focusX}% ${s.focusY}%`;
    const external = s.linkUrl ? /^https?:\/\//i.test(s.linkUrl) : false;
    const video = playsVideo(s);
    const effectivePos = s.textPos ?? textPos;
    const tb = textBoxClasses(effectivePos);
    const veil = shadeClass(shade, effectivePos);
    const animateText = active && !reduced;

    return (
      <>
        <div
          className={`slide-media relative overflow-hidden bg-zinc-200 dark:bg-zinc-800 ${s.mobileImage ? "has-mobile" : ""}`}
          style={
            {
              "--ratio": ratio,
              "--ratio-m": MOBILE_ASPECT.replace("/", " / "),
              "--kb-dur": `${Math.max(4, intervalSec || 6) + 1}s`,
              ...(forcePhone !== undefined ? { aspectRatio: forcePhone && s.mobileImage ? MOBILE_ASPECT.replace("/", " / ") : ratio } : {}),
            } as React.CSSProperties
          }
        >
          <picture>
            {s.mobileImage && forcePhone === undefined && <source media="(max-width: 639px)" srcSet={s.mobileImage} />}
            <img
              src={forcePhone && s.mobileImage ? s.mobileImage : s.image}
              alt={s.title ?? ""}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "auto"}
              className={`absolute inset-0 h-full w-full object-cover ${
                effect === "kenburns" && active && !reduced ? "slide-kb-active" : ""
              }`}
              style={{ objectPosition: pos }}
            />
          </picture>
          {video && (
            <video
              ref={(el) => {
                videos.current[i] = el;
              }}
              src={s.video!}
              poster={s.image}
              muted
              playsInline
              preload={i === 0 ? "auto" : "none"}
              loop={count === 1}
              onEnded={() => {
                if (count > 1 && playing && !hold) goTo(i + 1);
                else setEndedAt(i);
              }}
              className="absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: pos }}
              aria-hidden
            />
          )}
          {(s.title || s.caption || s.linkUrl) && veil && (
            <div aria-hidden className={`pointer-events-none absolute inset-0 hidden @2xl:block ${veil}`} />
          )}
        </div>
        {(s.title || s.caption || s.linkUrl) && (
          <div className={`bg-[var(--surface)] px-4 py-3 @2xl:absolute @2xl:bg-transparent @2xl:text-white ${tb.wrap}`}>
            <div className={`${fullBleed ? "mx-auto w-full max-w-[var(--site-max)]" : "w-full"} ${tb.inner}`}>
              {s.title && (
                <p
                  key={animateText ? `t-${s.id}-${safeIndex}` : undefined}
                  className={`text-lg font-bold leading-snug @2xl:text-3xl @2xl:drop-shadow ${animateText ? "slide-anim-t1" : ""}`}
                >
                  {s.title}
                </p>
              )}
              {s.caption && (
                <p
                  key={animateText ? `c-${s.id}-${safeIndex}` : undefined}
                  className={`mt-1 text-sm opacity-80 @2xl:max-w-2xl @2xl:text-base @2xl:opacity-95 ${animateText ? "slide-anim-t2" : ""}`}
                >
                  {s.caption}
                </p>
              )}
              {s.linkUrl && (
                <a
                  key={animateText ? `b-${s.id}-${safeIndex}` : undefined}
                  href={s.linkUrl}
                  tabIndex={active ? 0 : -1}
                  {...(external && s.linkNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className={`btn-brand mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold shadow-sm @2xl:bg-white @2xl:text-zinc-900 ${
                    animateText ? "slide-anim-t3" : ""
                  }`}
                >
                  {s.buttonText || texts.more} <span aria-hidden>→</span>
                </a>
              )}
            </div>
          </div>
        )}
      </>
    );
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={texts.region}
      className={`slideshow @container relative ${fullBleed ? "full-bleed" : ""} ${className}`}
      style={{ "--rh": rh } as React.CSSProperties}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHover(false)}
      onTouchStart={(e) => {
        setTouched((n) => n + 1);
        if (!isScrollMode) swipeX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (!isScrollMode && swipeX.current !== null && count > 1) {
          const dx = (e.changedTouches[0]?.clientX ?? swipeX.current) - swipeX.current;
          if (Math.abs(dx) > 45) goTo(safeIndex + (dx < 0 ? 1 : -1));
        }
        swipeX.current = null;
      }}
      onFocus={(e) => {
        if ((e.target as HTMLElement).matches(":focus-visible")) setKeyFocus(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setKeyFocus(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") goTo(safeIndex + 1);
        if (e.key === "ArrowLeft") goTo(safeIndex - 1);
      }}
    >
      <div className={`relative overflow-hidden ${fullBleed ? "" : "rounded-[calc(var(--radius)*2)]"}`}>
        {isScrollMode ? (
          <div
            ref={track}
            onScroll={onScroll}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onClickCapture={(e) => {
              if (dragging || (drag.current?.moved ?? false)) e.preventDefault();
            }}
            onDragStart={(e) => e.preventDefault()}
            className={`flex overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
              dragging ? "cursor-grabbing select-none snap-none" : `snap-x snap-mandatory ${count > 1 ? "cursor-grab" : ""}`
            }`}
            aria-live={playing && !hold ? "off" : "polite"}
          >
            {slides.map((s, i) => (
              <div
                key={s.id}
                role="group"
                aria-roledescription="slide"
                aria-label={fillLabel(texts.of, { n: i + 1, total: count })}
                aria-hidden={i !== safeIndex}
                className="relative w-full shrink-0 snap-center snap-always"
              >
                {renderSlideInner(s, i)}
              </div>
            ))}
          </div>
        ) : (
          <div className="grid" aria-live={playing && !hold ? "off" : "polite"}>
            {slides.map((s, i) => {
              const st = stackedSlideStyle(i);
              return (
                <div
                  key={s.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={fillLabel(texts.of, { n: i + 1, total: count })}
                  aria-hidden={i !== safeIndex}
                  className={`relative col-start-1 row-start-1 w-full ${st.cls}`}
                  style={st.style}
                >
                  {renderSlideInner(s, i)}
                </div>
              );
            })}
          </div>
        )}

        {/* Thin animated progress bar (auto-pauses on hover/pause) */}
        {count > 1 && playing && intervalSec > 0 && !currentIsVideo && !reduced && (
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-1 bg-white/20">
            <div
              key={`prog-${safeIndex}-${intervalSec}-${touched}`}
              className={`slide-progress-bar h-full w-full bg-white/90 ${hold ? "slide-progress-paused" : ""}`}
              style={{ "--prog-dur": `${Math.max(2, intervalSec)}s` } as React.CSSProperties}
            />
          </div>
        )}
      </div>

      {(count > 1 || currentIsVideo) && (
        <>
          {showArrows && count > 1 && (
            <>
              <button
                type="button"
                onClick={() => goTo(safeIndex - 1)}
                aria-label={texts.prev}
                className={`${roundBtn} slide-arrow absolute left-3 z-30 hidden @md:flex`}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => goTo(safeIndex + 1)}
                aria-label={texts.next}
                className={`${roundBtn} slide-arrow absolute right-3 z-30 hidden @md:flex`}
              >
                ›
              </button>
            </>
          )}
          <div className="slide-controls absolute inset-x-0 z-30 flex items-center justify-center gap-2">
            {showDots &&
              count > 1 &&
              slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={fillLabel(texts.of, { n: i + 1, total: count })}
                  aria-current={i === safeIndex}
                  className={`h-2.5 rounded-full shadow transition-all ${i === safeIndex ? "w-6 bg-white" : "w-2.5 bg-white/60 hover:bg-white/90"}`}
                />
              ))}
            {((!reduced && intervalSec > 0) || currentIsVideo) && (
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? texts.pause : texts.play}
                title={playing ? texts.pause : texts.play}
                className="ml-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-[10px] text-white backdrop-blur hover:bg-black/65"
              >
                {playing ? "❚❚" : "▶"}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
