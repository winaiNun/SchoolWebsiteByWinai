/**
 * Light / dark mode chosen by each visitor (stored in their own browser only).
 * "system" follows the device setting and updates live when it changes.
 * Client-safe.
 */
export const THEME_MODES = ["light", "dark", "system"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export const THEME_STORAGE_KEY = "theme-mode";

/** Runs in <head> before paint: sets <html data-theme="light|dark" data-mode="…">. */
export const THEME_SCRIPT = `(function(){try{var m=localStorage.getItem("${THEME_STORAGE_KEY}");if(m!=="light"&&m!=="dark")m="system";var d=m==="dark"||(m==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.setAttribute("data-theme",d?"dark":"light");e.setAttribute("data-mode",m)}catch(_){}})()`;

export function readThemeMode(): ThemeMode {
  try {
    const m = localStorage.getItem(THEME_STORAGE_KEY);
    return m === "light" || m === "dark" ? m : "system";
  } catch {
    return "system";
  }
}

/** Apply a mode to <html> (and remember it unless `persist` is false). */
export function applyThemeMode(mode: ThemeMode, persist = true) {
  const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const el = document.documentElement;
  el.setAttribute("data-theme", dark ? "dark" : "light");
  el.setAttribute("data-mode", mode);
  if (!persist) return;
  try {
    if (mode === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // storage blocked: the choice lasts for this page only
  }
}
