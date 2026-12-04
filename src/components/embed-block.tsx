"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { embedFrame, parseEmbed, type EmbedOptions } from "@/core/content/embeds";
import type { CommonTexts } from "@/core/site/label";

/** Documents, decks and designs read better full screen; videos and maps have their own controls. */
const FULLSCREEN = new Set(["gdrive", "gdocs", "canva"]);

/**
 * Responsive embed built from a stored link (never from stored HTML).
 * Facebook waits for a click (it tracks viewers — PDPA); others load lazily.
 */
export function EmbedBlock({ url, caption, options, texts }: { url: string; caption?: string | null; options?: EmbedOptions; texts: CommonTexts }) {
  const e = parseEmbed(url);
  const [loaded, setLoaded] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  if (!e) return null;

  const f = embedFrame(e, options);
  const frameStyle: React.CSSProperties = f.aspect ? { aspectRatio: f.aspect } : { height: f.height };
  const narrow = e.provider === "facebook" || f.aspect === "9 / 16";
  // tall portrait pages: cap the width so one page fits a laptop screen without endless scrolling
  const portrait = f.aspect === "1 / 1.4142" || f.aspect === "3 / 4";
  const canFullscreen = FULLSCREEN.has(e.provider) && !e.needsConsent;
  const links = e.provider === "gdrive" || e.provider === "gdocs" || e.provider === "maps" || e.provider === "canva";

  return (
    <figure className={`embed ${narrow ? "mx-auto max-w-[500px]" : portrait ? "mx-auto max-w-[820px]" : ""}`}>
      {e.needsConsent && !loaded ? (
        <div className="card flex flex-col items-center justify-center gap-3 p-6 text-center" style={{ minHeight: 220 }}>
          <svg viewBox="0 0 24 24" className="h-10 w-10 text-[#1877f2]" fill="currentColor" aria-hidden>
            <path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />
          </svg>
          <p className="text-sm opacity-80">{texts.fbNotice}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => setLoaded(true)} className="btn-brand px-4 py-2 text-sm font-medium">
              {texts.fbShow}
            </button>
            <a href={e.openUrl} target="_blank" rel="noopener noreferrer nofollow" className="card px-4 py-2 text-sm">
              {texts.fbOpen}
            </a>
          </div>
        </div>
      ) : (
        <div ref={frameRef} className="embed-frame card overflow-hidden" style={{ padding: 0 }}>
          <iframe
            src={f.src}
            title={caption || e.label}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; web-share"
            allowFullScreen
            className="block w-full border-0"
            style={frameStyle}
          />
        </div>
      )}
      {(caption || e.downloadUrl || links || canFullscreen) && (
        <figcaption className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          {caption && <span>{caption}</span>}
          {canFullscreen && <FullscreenButton target={frameRef} label={texts.fullscreen} />}
          {links && (
            <a href={e.openUrl} target="_blank" rel="noopener noreferrer nofollow">
              {e.provider === "maps" ? texts.openMaps : texts.openNewTab}
            </a>
          )}
          {e.downloadUrl && (
            <a href={e.downloadUrl} target="_blank" rel="noopener noreferrer nofollow">
              {texts.download}
            </a>
          )}
        </figcaption>
      )}
    </figure>
  );
}

/** Puts the frame wrapper full screen (iPhone Safari has no element fullscreen → button hidden there). */
export function FullscreenButton({ target, label }: { target: React.RefObject<HTMLElement | null>; label: string }) {
  const supported = useSyncExternalStore(
    noop,
    () => Boolean(document.fullscreenEnabled),
    () => false, // server: decide after hydration
  );
  if (!supported) return null;
  return (
    <button type="button" onClick={() => void target.current?.requestFullscreen().catch(() => {})} className="embed-fs inline-flex items-center gap-1 underline underline-offset-[3px]">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
        <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
      </svg>
      {label}
    </button>
  );
}

const noop = () => () => {};
