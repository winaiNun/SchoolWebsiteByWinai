"use client";

import { useState } from "react";
import { parseEmbed } from "@/core/content/embeds";
import type { CommonTexts } from "@/core/site/label";

/**
 * Responsive embed built from a stored link (never from stored HTML).
 * Facebook waits for a click (it tracks viewers — PDPA); others load lazily.
 */
export function EmbedBlock({ url, caption, texts }: { url: string; caption?: string | null; texts: CommonTexts }) {
  const e = parseEmbed(url);
  const [loaded, setLoaded] = useState(false);
  if (!e) return null;

  const frameStyle: React.CSSProperties = e.aspect ? { aspectRatio: e.aspect } : { height: e.height };
  const narrow = e.provider === "facebook" || e.aspect === "9 / 16";

  return (
    <figure className={`embed ${narrow ? "mx-auto max-w-[500px]" : ""}`}>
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
        <div className="card overflow-hidden" style={{ padding: 0 }}>
          <iframe
            src={e.src}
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
      {(caption || e.downloadUrl || e.provider === "gdocs" || e.provider === "maps") && (
        <figcaption className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          {caption && <span>{caption}</span>}
          {(e.provider === "gdrive" || e.provider === "gdocs" || e.provider === "maps") && (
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
