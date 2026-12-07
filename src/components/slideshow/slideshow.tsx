"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fillLabel } from "@/core/site/labels";
import {
  MOBILE_ASPECT,
  SLIDE_ASPECTS,
  SLIDE_FONTS,
  type SlideAspect,
  type SlideEffect,
  type SlideFont,
  type SlideShade,
  type SlideTextPos,
  type SlideView,
} from "@/core/slideshow/meta";
import type { SlideshowTexts } from "@/core/site/label";

function textBoxClasses(pos: SlideTextPos): { wrap: string; inner: string } {
  switch (pos) {
    case "bottom-center":
      return {
        wrap: "inset-x-0 bottom-0 px-5 pb-10 text-center @md:px-14 @2xl:px-16 @2xl:pb-14",
        inner: "mx-auto flex flex-col items-center",
      };
    case "bottom-right":
      return {
        wrap: "inset-x-0 bottom-0 px-5 pb-10 text-right @md:px-14 @2xl:px-16 @2xl:pb-14",
        inner: "flex flex-col items-end",
      };
    case "center":
      return {
        wrap: "inset-0 flex items-center justify-center px-5 pb-6 text-center @md:px-14 @2xl:px-16 @2xl:pb-0",
        inner: "mx-auto flex flex-col items-center",
      };
    case "top-left":
      return {
        wrap: "inset-x-0 top-0 px-5 pt-4 @md:px-14 @2xl:px-16 @2xl:pt-10",
        inner: "flex flex-col items-start",
      };
    default: // bottom-left
      return {
        wrap: "inset-x-0 bottom-0 px-5 pb-10 @md:px-14 @2xl:px-16 @2xl:pb-14",
        inner: "flex flex-col items-start",
      };
  }
}

/** Smart Gradient: angles the dark veil toward the text corner so the rest of the image stays bright and clear. */
function shadeStyle(shade: SlideShade, pos: SlideTextPos): React.CSSProperties | null {
  if (shade === "none") return null;
  const [a1, a2, a3] =
    shade === "light"
      ? [0.52, 0.2, 0.06]
      : shade === "dark"
        ? [0.9, 0.52, 0.22]
        : [0.76, 0.34, 0.12];

  if (pos === "center") {
    return {
      background: `radial-gradient(ellipse 78% 72% at 50% 50%, rgba(0,0,0,${a1}) 0%, rgba(0,0,0,${a2}) 56%, rgba(0,0,0,${a3}) 100%)`,
    };
  }
  if (pos === "bottom-left") {
    return {
      background: `linear-gradient(25deg, rgba(0,0,0,${a1}) 0%, rgba(0,0,0,${a2}) 44%, rgba(0,0,0,0) 78%)`,
    };
  }
  if (pos === "bottom-right") {
    return {
      background: `linear-gradient(335deg, rgba(0,0,0,${a1}) 0%, rgba(0,0,0,${a2}) 44%, rgba(0,0,0,0) 78%)`,
    };
  }
  if (pos === "top-left") {
    return {
      background: `linear-gradient(155deg, rgba(0,0,0,${a1}) 0%, rgba(0,0,0,${a2}) 44%, rgba(0,0,0,0) 78%)`,
    };
  }
  // bottom-center
  return {
    background: `linear-gradient(to top, rgba(0,0,0,${a1}) 0%, rgba(0,0,0,${a2}) 48%, rgba(0,0,0,0) 82%)`,
  };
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
  titleFont = "inherit",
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
  titleFont?: SlideFont;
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

  const fontMeta = titleFont !== "inherit" && titleFont in SLIDE_FONTS ? SLIDE_FONTS[titleFont] : null;
  const customFontUrl = fontMeta?.google ? `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontMeta.google)}&display=swap` : null;

  const renderSlideInner = (s: SlideView, i: number) => {
    const active = i === safeIndex;
    const pos = `${s.focusX}% ${s.focusY}%`;
    const external = s.linkUrl ? /^https?:\/\//i.test(s.linkUrl) : false;
    const video = playsVideo(s);
    const effectivePos = s.textPos ?? textPos;
    const tb = textBoxClasses(effectivePos);
    const hasOverlay = Boolean(s.title || s.caption || s.linkUrl);
    const veilStyle = hasOverlay ? shadeStyle(shade, effectivePos) : null;
    const animateText = active && !reduced;

    return (
      <>
        <div
          className={`slide-media relative overflow-hidden bg-zinc-200 dark:bg-zinc-800 ${s.mobileImage ? "has-mobile" : ""} ${
            hasOverlay ? "min-h-[250px] @2xl:min-h-0" : ""
          }`}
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
          {veilStyle && <div aria-hidden className="pointer-events-none absolute inset-0" style={veilStyle} />}
        </div>
        {hasOverlay && (
          <div className={`pointer-events-none absolute text-white ${tb.wrap}`}>
            <div className={`${fullBleed ? "mx-auto w-full max-w-[var(--site-max)]" : "w-full"} ${tb.inner}`}>
              {s.title && (
                <p
                  key={animateText ? `t-${s.id}-${safeIndex}` : undefined}
                  className={`line-clamp-2 py-[0.08em] text-base font-bold leading-[1.4] drop-shadow @md:text-xl @2xl:line-clamp-none @2xl:text-3xl ${animateText ? "slide-anim-t1" : ""}`}
                  style={fontMeta?.family ? { fontFamily: fontMeta.family } : undefined}
                >
                  {s.title}
                </p>
              )}
              {s.caption && (
                <p
                  key={animateText ? `c-${s.id}-${safeIndex}` : undefined}
                  className={`mt-1 line-clamp-2 max-w-md text-xs leading-relaxed opacity-95 drop-shadow-sm @md:text-sm @2xl:mt-1.5 @2xl:line-clamp-none @2xl:max-w-2xl @2xl:text-base ${animateText ? "slide-anim-t2" : ""}`}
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
                  className={`pointer-events-auto mt-2.5 inline-flex items-center gap-1.5 rounded-[var(--radius)] bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-900 shadow-md transition hover:bg-white/90 @md:px-4 @md:py-2 @md:text-sm @2xl:mt-3.5 ${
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
      {customFontUrl && <link rel="stylesheet" href={customFontUrl} />}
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
          <div className="grid grid-cols-1" aria-live={playing && !hold ? "off" : "polite"}>
            {slides.map((s, i) => {
              const st = stackedSlideStyle(i);
              return (
                <div
                  key={s.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={fillLabel(texts.of, { n: i + 1, total: count })}
                  aria-hidden={i !== safeIndex}
                  className={`relative col-start-1 row-start-1 min-w-0 w-full ${st.cls}`}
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
