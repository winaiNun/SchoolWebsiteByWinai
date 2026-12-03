"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fillLabel } from "@/core/site/labels";
import { MOBILE_ASPECT, SLIDE_ASPECTS, type SlideAspect, type SlideView } from "@/core/slideshow/meta";
import type { SlideshowTexts } from "@/core/site/label";

/**
 * Accessible carousel (scroll-snap track, so swiping is native on phones).
 * Layout follows the CONTAINER width (@container), so the back-office preview shows the
 * phone layout at phone width: below ~42rem the caption moves under the picture.
 * Autoplay pauses on hover, keyboard focus, hidden tab and "reduce motion".
 */
export function Slideshow({
  slides,
  aspect,
  intervalSec,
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
  const [playing, setPlaying] = useState(true);
  // Autoplay pauses while a MOUSE is over the slideshow or KEYBOARD focus is inside it.
  // Touch never "holds": after a swipe/tap the timer simply restarts (see `touched`).
  const [hover, setHover] = useState(false);
  const [keyFocus, setKeyFocus] = useState(false);
  const hold = hover || keyFocus;
  const [touched, setTouched] = useState(0); // bumps on every touch → restarts the timer
  /** index of a video slide whose video already ended while autoplay was held */
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean; id: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [phoneScreen, setPhone] = useState(false);
  const [saveData, setSaveData] = useState(false);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const [videoFailed, setVideoFailed] = useState<Record<string, boolean>>({});
  const phone = forcePhone ?? phoneScreen;
  const count = slides.length;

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
      const el = track.current;
      if (!el) return;
      const next = (i + count) % count;
      el.scrollTo({ left: next * el.clientWidth, behavior: reduced ? "auto" : "smooth" });
    },
    [count, reduced],
  );

  // Current slide follows the scroll position (swipes, arrows, dots all end up here)
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setIndex(i);
    setEndedAt((e) => (e === i ? e : null));
  };

  /** this slide shows its video (not on phones unless allowed, never with reduce-motion/data saver) */
  const playsVideo = useCallback(
    (s: SlideView) => Boolean(s.video) && !reduced && !saveData && (s.videoOnPhone || !phone) && !videoFailed[s.id],
    [reduced, saveData, phone, videoFailed],
  );
  const currentIsVideo = count > 0 && playsVideo(slides[Math.min(index, count - 1)]);

  // Only the visible slide's video plays, from the start; the others are paused
  useEffect(() => {
    videos.current.forEach((v, i) => {
      if (!v) return;
      if (i === index && playing) {
        if (v.ended || v.currentTime > 0.1) v.currentTime = 0;
        v.play().catch(() => setVideoFailed((f) => ({ ...f, [slides[i].id]: true })));
      } else v.pause();
    });
  }, [index, playing, slides, currentIsVideo]);

  // Picture slides advance on the timer; a video slide advances when its video ends
  // (with a safety net in case it stalls)
  useEffect(() => {
    if (count < 2 || !playing || hold || reduced || dragging) return;
    const videoDone = currentIsVideo && endedAt === index;
    const ms = videoDone ? 600 : currentIsVideo ? 65_000 : Math.max(3, intervalSec) * 1000;
    const t = setTimeout(() => {
      if (document.visibilityState === "visible") goTo(index + 1);
    }, ms);
    return () => clearTimeout(t);
  }, [count, playing, hold, reduced, dragging, intervalSec, index, goTo, currentIsVideo, endedAt, touched]);

  // Desktop: drag the slides with the mouse (touch/trackpad already scroll natively)
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || count < 2 || !track.current) return;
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
    // a fifth of the width (or more) moves one slide; less springs back
    const target = Math.abs(dx) > el.clientWidth / 5 ? start + (dx < 0 ? 1 : -1) : start;
    setDragging(false);
    el.scrollTo({ left: Math.max(0, Math.min(count - 1, target)) * el.clientWidth, behavior: reduced ? "auto" : "smooth" });
  };

  if (count === 0) return null;
  const ratio = SLIDE_ASPECTS[aspect].css;
  // picture height as a fraction of the width, for placing arrows/dots over the picture
  const [w, h] = aspect.split("/").map(Number);
  const current = slides[Math.min(index, count - 1)];
  const rh = phone && current.mobileImage ? 5 / 4 : h / w;
  const roundBtn =
    "flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";

  return (
    <section
      aria-roledescription="carousel"
      aria-label={texts.region}
      className={`slideshow @container relative ${fullBleed ? "full-bleed" : ""} ${className}`}
      style={{ "--rh": rh } as React.CSSProperties}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHover(false)}
      onTouchStart={() => setTouched((n) => n + 1)}
      onFocus={(e) => {
        // only keyboard focus holds (a tap on a phone also focuses buttons)
        if ((e.target as HTMLElement).matches(":focus-visible")) setKeyFocus(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setKeyFocus(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") goTo(index + 1);
        if (e.key === "ArrowLeft") goTo(index - 1);
      }}
    >
      <div className={`overflow-hidden ${fullBleed ? "" : "rounded-[calc(var(--radius)*2)]"}`}>
        <div
          ref={track}
          onScroll={onScroll}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={(e) => {
            // a drag must not also follow the slide's link
            if (dragging || (drag.current?.moved ?? false)) e.preventDefault();
          }}
          onDragStart={(e) => e.preventDefault()}
          className={`flex overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            dragging ? "cursor-grabbing select-none snap-none" : `snap-x snap-mandatory ${count > 1 ? "cursor-grab" : ""}`
          }`}
          aria-live={playing && !hold ? "off" : "polite"}
        >
          {slides.map((s, i) => {
            const pos = `${s.focusX}% ${s.focusY}%`;
            const label = fillLabel(texts.of, { n: i + 1, total: count });
            const external = s.linkUrl ? /^https?:\/\//i.test(s.linkUrl) : false;
            const video = playsVideo(s);
            return (
              <div
                key={s.id}
                role="group"
                aria-roledescription="slide"
                aria-label={label}
                aria-hidden={i !== index}
                className="relative w-full shrink-0 snap-center snap-always"
              >
                <div
                  className={`slide-media relative overflow-hidden bg-zinc-200 dark:bg-zinc-800 ${s.mobileImage ? "has-mobile" : ""}`}
                  style={
                    {
                      "--ratio": ratio,
                      "--ratio-m": MOBILE_ASPECT.replace("/", " / "),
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
                      className="absolute inset-0 h-full w-full object-cover"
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
                      preload={i === 0 ? "auto" : "metadata"}
                      loop={count === 1}
                      onEnded={() => {
                        if (count > 1 && playing && !hold) goTo(i + 1);
                        else setEndedAt(i); // held: move on as soon as the mouse/focus leaves
                      }}
                      className="absolute inset-0 h-full w-full object-cover"
                      style={{ objectPosition: pos }}
                      aria-hidden
                    />
                  )}
                  {(s.title || s.caption || s.linkUrl) && (
                    <div aria-hidden className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-black/70 via-black/20 to-transparent @2xl:block" />
                  )}
                </div>
                {(s.title || s.caption || s.linkUrl) && (
                  <div className="bg-[var(--surface)] px-4 py-3 @2xl:absolute @2xl:inset-x-0 @2xl:bottom-0 @2xl:bg-transparent @2xl:px-10 @2xl:pb-12 @2xl:text-white">
                    <div className={fullBleed ? "mx-auto max-w-[var(--site-max)]" : ""}>
                      {s.title && <p className="text-lg font-bold leading-snug @2xl:text-3xl @2xl:drop-shadow">{s.title}</p>}
                      {s.caption && <p className="mt-1 text-sm opacity-80 @2xl:max-w-2xl @2xl:text-base @2xl:opacity-90">{s.caption}</p>}
                      {s.linkUrl && (
                        <a
                          href={s.linkUrl}
                          tabIndex={i === index ? 0 : -1}
                          {...(external && s.linkNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                          className="btn-brand mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold @2xl:bg-white @2xl:text-zinc-900"
                        >
                          {s.buttonText || texts.more} <span aria-hidden>→</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {(count > 1 || currentIsVideo) && (
        <>
          {showArrows && count > 1 && (
            <>
              <button type="button" onClick={() => goTo(index - 1)} aria-label={texts.prev} className={`${roundBtn} slide-arrow absolute left-3 hidden @md:flex`}>
                ‹
              </button>
              <button type="button" onClick={() => goTo(index + 1)} aria-label={texts.next} className={`${roundBtn} slide-arrow absolute right-3 hidden @md:flex`}>
                ›
              </button>
            </>
          )}
          <div className="slide-controls absolute inset-x-0 flex items-center justify-center gap-2">
            {showDots &&
              count > 1 &&
              slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={fillLabel(texts.of, { n: i + 1, total: count })}
                  aria-current={i === index}
                  className={`h-2.5 rounded-full shadow transition-all ${i === index ? "w-6 bg-white" : "w-2.5 bg-white/60 hover:bg-white/90"}`}
                />
              ))}
            {(!reduced || currentIsVideo) && (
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
