"use client";

import { useLayoutEffect } from "react";
import { applyThemeMode, readThemeMode } from "@/core/theme-mode";

/**
 * Keeps <html data-theme> right on every page: React's dev remount clears attributes set by
 * the head script, and "follow the device" must react when the device switches. Renders nothing.
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    applyThemeMode(readThemeMode(), false);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (readThemeMode() === "system") applyThemeMode("system", false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return null;
}
