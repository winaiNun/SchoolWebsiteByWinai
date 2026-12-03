"use client";

import { useEffect, useRef, useState } from "react";
import type { VideoTexts } from "@/core/site/label";

/**
 * Picture or short muted video filling its (positioned) parent. The video only plays when the
 * visitor's setup allows it: not on phones unless `videoOnPhone`, never with "reduce motion"
 * or data saver — otherwise the poster picture stays. A pause button is always offered.
 */
export function BannerMedia({
  image,
  video,
  focus,
  videoOnPhone,
  texts,
  priority = false,
}: {
  image: string | null;
  video: string | null;
  focus: string;
  videoOnPhone: boolean;
  texts: VideoTexts;
  priority?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [allowed, setAllowed] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!video) return;
    const phone = matchMedia("(max-width: 639px)");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const sync = () => setAllowed(!reduce.matches && !saveData && (videoOnPhone || !phone.matches));
    sync();
    phone.addEventListener("change", sync);
    reduce.addEventListener("change", sync);
    return () => {
      phone.removeEventListener("change", sync);
      reduce.removeEventListener("change", sync);
    };
  }, [video, videoOnPhone]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  };

  return (
    <>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- our resized media
        <img src={image} alt="" fetchPriority={priority ? "high" : "auto"} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: focus }} />
      )}
      {video && allowed && (
        <>
          <video
            ref={ref}
            src={video}
            poster={image ?? undefined}
            autoPlay
            muted
            loop
            playsInline
            onPlay={() => setPaused(false)}
            onPause={() => setPaused(true)}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: focus }}
            aria-hidden
          />
          <button
            type="button"
            onClick={toggle}
            aria-label={paused ? texts.play : texts.pause}
            title={paused ? texts.play : texts.pause}
            className="absolute bottom-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-xs text-white backdrop-blur hover:bg-black/70"
          >
            {paused ? "▶" : "❚❚"}
          </button>
        </>
      )}
    </>
  );
}
