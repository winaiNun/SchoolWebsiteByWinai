/** Links to related offices shown in the site footer (e.g. สพฐ., สพป.). Client-safe. */
export type FooterLink = { label: string; url: string };

export const FOOTER_LINKS_MAX = 8;

/** Keep up to 8 links with a label and an https:// URL. */
export function normalizeFooterLinks(v: unknown): FooterLink[] {
  if (!Array.isArray(v)) return [];
  const out: FooterLink[] = [];
  for (const item of v) {
    if (!item || typeof item !== "object") continue;
    const label = String((item as FooterLink).label ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    const url = String((item as FooterLink).url ?? "").trim().slice(0, 500);
    if (!label || !/^https:\/\/[^\s]+$/i.test(url)) continue;
    out.push({ label, url });
    if (out.length >= FOOTER_LINKS_MAX) break;
  }
  return out;
}
