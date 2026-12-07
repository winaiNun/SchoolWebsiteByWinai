"use client";

import { useEffect, useMemo } from "react";
import { isMourningActiveNow, type MourningOptions, type MourningRibbonStyle } from "@/core/site/layout";

type Props = {
  schoolMourning: MourningOptions;
  parentMourning?: MourningOptions;
  ribbonLabel: string;
};

/**
 * Reusable crisp SVG mourning ribbon (4 styles).
 * Used both on the live public site (top-left fixed) and in back-office settings previews.
 */
export function MourningRibbonSvg({
  style = "badge-sash",
  className = "h-20 w-20 sm:h-28 sm:w-28",
}: {
  style?: MourningRibbonStyle;
  className?: string;
}) {
  if (style === "badge-sash") {
    return (
      <svg viewBox="0 0 120 120" className={`${className} drop-shadow-[0_3px_6px_rgba(0,0,0,0.32)]`} aria-hidden="true">
        {/* Diagonal black sash */}
        <polygon points="0,78 78,0 108,0 0,108" fill="#27272a" />
        <line x1="0" y1="81" x2="81" y2="0" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
        <line x1="0" y1="105" x2="105" y2="0" stroke="rgba(0,0,0,0.35)" strokeWidth="1" />
        {/* White circular emblem with double border */}
        <circle cx="44" cy="44" r="30" fill="#ffffff" />
        <circle cx="44" cy="44" r="26.5" fill="none" stroke="#27272a" strokeWidth="2" />
        {/* Awareness ribbon inside emblem */}
        <g transform="translate(44,44)">
          {/* Back loop */}
          <path
            d="M-9,-4 C-11,-15 -6,-20 0,-20 C6,-20 11,-15 9,-4 L0,9 Z"
            fill="#18181b"
          />
          <path
            d="M-4.5,-5 C-5.5,-11.5 -3,-14.5 0,-14.5 C3,-14.5 5.5,-11.5 4.5,-5 L0,2 Z"
            fill="#ffffff"
          />
          {/* Crossed tails */}
          <path d="M-9,-4 L10,16 L5,20 L-12,1 Z" fill="#27272a" />
          <path d="M9,-4 L-10,16 L-5,20 L12,1 Z" fill="#3f3f46" />
          {/* Top highlight fold */}
          <path d="M-6,-15 C-3,-19 3,-19 6,-15 C3,-16.5 -3,-16.5 -6,-15 Z" fill="#52525b" />
        </g>
      </svg>
    );
  }

  if (style === "classic-sash") {
    return (
      <svg viewBox="0 0 120 120" className={`${className} drop-shadow-[0_3px_6px_rgba(0,0,0,0.35)]`} aria-hidden="true">
        <polygon points="0,72 72,0 112,0 0,112" fill="#111113" />
        <line x1="0" y1="76" x2="76" y2="0" stroke="#a1a1aa" strokeWidth="1.5" />
        <line x1="0" y1="108" x2="108" y2="0" stroke="#a1a1aa" strokeWidth="1.5" />
        {/* Crisp white/silver ribbon centered on sash */}
        <g transform="translate(46,46) rotate(-45) scale(0.75)">
          <path d="M-9,-4 C-11,-15 -6,-20 0,-20 C6,-20 11,-15 9,-4 L0,9 Z" fill="#f4f4f5" />
          <path d="M-4.5,-5 C-5.5,-11.5 -3,-14.5 0,-14.5 C3,-14.5 5.5,-11.5 4.5,-5 L0,2 Z" fill="#111113" />
          <path d="M-9,-4 L10,16 L5,20 L-12,1 Z" fill="#e4e4e7" />
          <path d="M9,-4 L-10,16 L-5,20 L12,1 Z" fill="#ffffff" />
        </g>
      </svg>
    );
  }

  if (style === "minimal-bow") {
    return (
      <svg viewBox="0 0 120 120" className={`${className} drop-shadow-[0_2px_6px_rgba(0,0,0,0.4)]`} aria-hidden="true">
        <g transform="translate(42,46) scale(1.6)">
          <path
            d="M-9,-4 C-11,-15 -6,-20 0,-20 C6,-20 11,-15 9,-4 L0,9 Z"
            fill="#18181b"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
          <path d="M-4.5,-5 C-5.5,-11.5 -3,-14.5 0,-14.5 C3,-14.5 5.5,-11.5 4.5,-5 L0,2 Z" fill="rgba(255,255,255,0.9)" />
          <path d="M-9,-4 L10,16 L5,20 L-12,1 Z" fill="#18181b" stroke="#ffffff" strokeWidth="0.8" />
          <path d="M9,-4 L-10,16 L-5,20 L12,1 Z" fill="#27272a" stroke="#ffffff" strokeWidth="0.8" />
        </g>
      </svg>
    );
  }

  // folded-sash (double-loop Thai satin bow)
  return (
    <svg viewBox="0 0 120 120" className={`${className} drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]`} aria-hidden="true">
      <g transform="translate(8, 8) scale(0.76)">
        <path
          d="M42 14 C24 14 14 27 14 42 C14 55 24 66 36 74 L22 108 L36 100 L44 114 L54 84 L64 114 L72 100 L86 108 L72 74 C84 66 94 55 94 42 C94 27 84 14 66 14 C57 14 54 20 54 20 C54 20 51 14 42 14 Z"
          fill="#111111"
          stroke="#e4e4e7"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M45 27 C34 27 28 34 28 42 C28 50 35 58 54 68 C73 58 80 50 80 42 C80 34 74 27 63 27 C57 27 54 33 54 33 C54 33 51 27 45 27 Z"
          fill="#27272a"
        />
        <path d="M36 74 L54 62 L72 74 L54 84 Z" fill="#09090b" stroke="#71717a" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

/**
 * Resolves effective mourning state (school own setting or inherited from parent district)
 * against today's Asia/Bangkok date on the client so cached pages switch automatically at midnight.
 */
export function MourningOverlay({ schoolMourning, parentMourning, ribbonLabel }: Props) {
  const effective = useMemo(() => {
    const ownActive = isMourningActiveNow(schoolMourning);
    const parentActive =
      !ownActive &&
      schoolMourning.level === "off" &&
      schoolMourning.inheritFromParent !== false &&
      isMourningActiveNow(parentMourning);
    return ownActive ? schoolMourning : parentActive && parentMourning ? parentMourning : null;
  }, [schoolMourning, parentMourning]);

  useEffect(() => {
    const html = document.documentElement;
    if (effective?.level === "grayscale-100") {
      html.setAttribute("data-mourning", "100");
    } else if (effective?.level === "grayscale-60") {
      html.setAttribute("data-mourning", "60");
    } else {
      html.removeAttribute("data-mourning");
    }
    return () => {
      html.removeAttribute("data-mourning");
    };
  }, [effective]);

  if (!effective) return null;
  const showRibbon = effective.level === "ribbon-only" || effective.showRibbon;
  if (!showRibbon) return null;

  return (
    <div
      role="img"
      aria-label={ribbonLabel}
      className="pointer-events-none fixed left-0 top-0 z-[70] select-none"
    >
      <MourningRibbonSvg style={effective.ribbonStyle} className="h-16 w-16 sm:h-24 sm:w-24" />
    </div>
  );
}
