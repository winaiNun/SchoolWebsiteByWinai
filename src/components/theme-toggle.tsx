"use client";

import { useSyncExternalStore } from "react";
import { AppIcon } from "@/components/icons/registry";
import { applyThemeMode, type ThemeMode } from "@/core/theme-mode";

export type ThemeTexts = { title: string; light: string; dark: string; system: string };

const OPTIONS: { mode: ThemeMode; icon: "sun" | "moon" | "computer" }[] = [
  { mode: "light", icon: "sun" },
  { mode: "dark", icon: "moon" },
  { mode: "system", icon: "computer" },
];

// The current mode lives on <html data-mode>, so every toggle on the page stays in sync.
function subscribe(onChange: () => void) {
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
  return () => obs.disconnect();
}
const getMode = () => (document.documentElement.getAttribute("data-mode") as ThemeMode | null) ?? "system";

/**
 * Light / dark / follow-device switch. `tone="onDark"` for dark bars (top bar, footer).
 * The choice is stored in this browser only.
 */
export function ThemeToggle({ texts, tone = "default", className = "" }: { texts: ThemeTexts; tone?: "default" | "onDark"; className?: string }) {
  const mode = useSyncExternalStore(subscribe, getMode, () => "system" as ThemeMode);

  // <ThemeSync> in the root layout keeps <html data-theme> in sync (dev remount, device changes)

  const box = tone === "onDark" ? "bg-white/10 ring-1 ring-white/15" : "bg-black/5 ring-1 ring-black/10 dark:bg-white/10 dark:ring-white/15";
  const on = tone === "onDark" ? "bg-white text-zinc-900 shadow" : "bg-white text-zinc-900 shadow dark:bg-zinc-700 dark:text-white";

  return (
    <div role="radiogroup" aria-label={texts.title} title={texts.title} className={`inline-flex items-center gap-0.5 rounded-full p-0.5 ${box} ${className}`}>
      {OPTIONS.map((o) => {
        const active = mode === o.mode;
        return (
          <button
            key={o.mode}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={texts[o.mode]}
            title={texts[o.mode]}
            onClick={() => applyThemeMode(o.mode)}
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${active ? on : "opacity-75 hover:opacity-100"}`}
          >
            <AppIcon name={o.icon} className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}
