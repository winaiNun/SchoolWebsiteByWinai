/** Slideshow options shared by the back office and the public site. Client-safe. */
export const SLIDE_ASPECTS = {
  "16/9": { label: "16:9 มาตรฐาน", css: "16 / 9" },
  "21/9": { label: "21:9 กว้างพิเศษ", css: "21 / 9" },
  "3/1": { label: "3:1 แถบยาว", css: "3 / 1" },
} as const;
export type SlideAspect = keyof typeof SLIDE_ASPECTS;
export const isSlideAspect = (v: unknown): v is SlideAspect => typeof v === "string" && v in SLIDE_ASPECTS;

/** Phone pictures are always portrait 4:5. */
export const MOBILE_ASPECT = "4/5";

export const SLIDE_INTERVALS = [3, 4, 5, 6, 8, 10] as const;
export const MAX_SLIDES = 10;
export const SLIDE_TEXT_MAX = { title: 100, caption: 200, buttonText: 30, link: 500 } as const;

/** Storage keys the slideshow pipeline produces (presets "slide" and "slideMobile"). */
export const SLIDE_KEY = /^slides\/[0-9a-f-]{36}\.(?:webp|png)$/;
export const SLIDE_MOBILE_KEY = /^slides\/m\/[0-9a-f-]{36}\.(?:webp|png)$/;

/** Internal path of this site, or an https:// link. */
export function normalizeSlideLink(v: string | null | undefined): string | null {
  const s = (v ?? "").trim();
  if (!s) return null;
  if (s.length > SLIDE_TEXT_MAX.link) return null;
  if (/^\/[^/\\]/.test(s) || s === "/") return s;
  if (/^https:\/\/[^\s]+$/i.test(s)) return s;
  return null;
}

/** Shown right now: enabled and inside its optional date window. */
export function isSlideLive(s: { enabled: boolean; startsAt: Date | null; endsAt: Date | null }, now = new Date()) {
  return s.enabled && (!s.startsAt || s.startsAt <= now) && (!s.endsAt || s.endsAt > now);
}

/** What the public carousel needs for one slide. */
export type SlideView = {
  id: string;
  image: string;
  mobileImage: string | null;
  focusX: number;
  focusY: number;
  title: string | null;
  caption: string | null;
  linkUrl: string | null;
  linkNewTab: boolean;
  buttonText: string | null;
  /** short muted video (the slideshow waits for it to end); `image` is its poster */
  video: string | null;
  videoOnPhone: boolean;
};
