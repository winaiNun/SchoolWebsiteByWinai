"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * One line of text that shrinks its font size until it fits its box (long school names),
 * down to `min` px; below that it ends with "…". Re-fits when the box changes size.
 * Line height stays roomy so Thai upper vowels/tone marks (โ ไ ็ ่ ้) are never clipped.
 */
export function FitText({ children, className = "", min = 12 }: { children: string; className?: string; min?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = ""; // back to the CSS size for this breakpoint
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth + 0.5 && size > min) {
        size = Math.max(min, size - 0.5);
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el.parentElement ?? el);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, [children, min]);

  return (
    <span ref={ref} className={`block overflow-hidden text-ellipsis whitespace-nowrap py-[0.15em] leading-normal ${className}`}>
      {children}
    </span>
  );
}
