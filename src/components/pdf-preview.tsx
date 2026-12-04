"use client";

import { useRef } from "react";
import { FullscreenButton } from "@/components/embed-block";

/**
 * Uploaded PDF shown inside the page with the browser's own viewer, in the page shape the writer
 * picked (A4 by default). Phones don't show PDFs inside a frame reliably, so below `sm` only the
 * download card (rendered next to this) is shown.
 */
export function PdfPreview({ src, title, aspect, fullscreenLabel }: { src: string; title: string; aspect: string; fullscreenLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const portrait = aspect === "1 / 1.4142";
  return (
    <div className={`pdf-preview hidden sm:block ${portrait ? "mx-auto max-w-[820px]" : ""}`}>
      <div ref={ref} className="embed-frame card overflow-hidden" style={{ padding: 0 }}>
        <iframe src={`${src}#view=FitH&navpanes=0`} title={title} loading="lazy" style={{ aspectRatio: aspect }} />
      </div>
      <p className="mt-2 text-center text-sm">
        <FullscreenButton target={ref} label={fullscreenLabel} />
      </p>
    </div>
  );
}
