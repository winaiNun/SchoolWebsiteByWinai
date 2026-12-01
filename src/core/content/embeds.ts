/**
 * Embeds from links (PLAN §7.5, E2). Users paste a share link — or a provider's embed
 * code, from which we extract the link — and we rebuild the iframe ourselves from an
 * allowlist. Raw embed HTML is never stored or rendered. Shared by editor, server, renderer.
 */

export type EmbedProvider = "youtube" | "gdrive" | "gdocs" | "facebook" | "maps";

export type Embed = {
  provider: EmbedProvider;
  /** Canonical link we store (re-parsed on every save and render). */
  url: string;
  /** iframe src we build; never taken from user input as-is. */
  src: string;
  /** CSS aspect-ratio, or null when the provider needs a fixed height. */
  aspect: string | null;
  height?: number;
  /** Third-party tracking (Facebook): render only after the viewer clicks. */
  needsConsent: boolean;
  openUrl: string;
  downloadUrl?: string;
  label: string;
  /** Google Drive file id, for the "is it shared publicly?" check. */
  driveId?: string;
};

export const EMBED_LABELS: Record<EmbedProvider, string> = {
  youtube: "YouTube",
  gdrive: "ไฟล์จาก Google Drive",
  gdocs: "Google Docs / Sheets / Slides",
  facebook: "Facebook",
  maps: "Google Maps",
};

const DRIVE_ID = /^[a-zA-Z0-9_-]{20,}$/;
const YT_ID = /^[a-zA-Z0-9_-]{11}$/;

/** Pasted embed code (<iframe src="...">) -> its src; otherwise the trimmed text. */
function extractUrl(input: string): string {
  const s = input.trim();
  const m = s.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  return (m ? m[1] : s).replace(/&amp;/g, "&");
}

function toUrl(s: string): URL | null {
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}

function seconds(t: string | null): number {
  if (!t) return 0;
  if (/^\d+$/.test(t)) return Number(t);
  const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

function youtube(u: URL): Embed | null {
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let id: string | null = null;
  let short = false;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([^/?#]+)/);
      if (m) {
        id = m[2];
        short = m[1] === "shorts";
      }
    }
  }
  if (!id || !YT_ID.test(id)) return null;
  const start = seconds(u.searchParams.get("t") ?? u.searchParams.get("start"));
  const url = `https://www.youtube.com/${short ? `shorts/${id}` : `watch?v=${id}`}${start ? `&t=${start}` : ""}`.replace("shorts/" + id + "&", "shorts/" + id + "?");
  return {
    provider: "youtube",
    url,
    src: `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ""}`,
    aspect: short ? "9 / 16" : "16 / 9",
    needsConsent: false,
    openUrl: url,
    label: EMBED_LABELS.youtube,
  };
}

function google(u: URL): Embed | null {
  const host = u.hostname;
  if (host === "drive.google.com") {
    const id = u.pathname.match(/^\/file\/d\/([^/]+)/)?.[1] ?? (["/open", "/uc"].includes(u.pathname) ? u.searchParams.get("id") : null);
    if (!id || !DRIVE_ID.test(id)) return null;
    const view = `https://drive.google.com/file/d/${id}/view`;
    return {
      provider: "gdrive",
      url: view,
      src: `https://drive.google.com/file/d/${id}/preview`,
      aspect: "3 / 4", // portrait page (PDF, A4)
      needsConsent: false,
      openUrl: view,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${id}`,
      label: EMBED_LABELS.gdrive,
      driveId: id,
    };
  }
  if (host === "docs.google.com") {
    const m = u.pathname.match(/^\/(document|spreadsheets|presentation|forms)\/d\/(e\/)?([^/]+)/);
    if (!m || !DRIVE_ID.test(m[3])) return null;
    const [, kind, published, id] = m;
    const base = `https://docs.google.com/${kind}/d/${published ?? ""}${id}`;
    const src = kind === "forms" ? `${base}/viewform?embedded=true` : published ? `${base}/${kind === "presentation" ? "embed" : "pubhtml"}` : `${base}/preview`;
    return {
      provider: "gdocs",
      url: `${base}/${kind === "forms" ? "viewform" : published ? "pub" : "edit"}`,
      src,
      aspect: kind === "presentation" ? "16 / 9" : kind === "document" ? "3 / 4" : "4 / 3",
      needsConsent: false,
      openUrl: `${base}/${kind === "forms" ? "viewform" : published ? "pub" : "view"}`,
      label: { document: "Google Docs", spreadsheets: "Google Sheets", presentation: "Google Slides", forms: "Google Forms" }[kind]!,
      driveId: published ? undefined : id,
    };
  }
  // Google Maps: embed code (maps/embed?pb=...), place links, or ?q= search links
  if (/^(www\.)?google\.[a-z.]+$/.test(host) && u.pathname.startsWith("/maps")) {
    let src: string | null = null;
    let open: string;
    if (u.pathname.startsWith("/maps/embed") && u.searchParams.get("pb")) {
      src = `https://www.google.com/maps/embed?pb=${encodeURIComponent(u.searchParams.get("pb")!)}`;
      open = src;
    } else {
      const q =
        u.searchParams.get("q") ??
        u.searchParams.get("query") ??
        decodeURIComponent(u.pathname.match(/\/maps\/(?:place|search)\/([^/]+)/)?.[1] ?? "").replace(/\+/g, " ") ??
        null;
      const at = u.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      const query = q || (at ? `${at[1]},${at[2]}` : "");
      if (!query) return null;
      src = `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
      open = `https://www.google.com/maps?q=${encodeURIComponent(query)}`;
    }
    return { provider: "maps", url: open, src, aspect: "4 / 3", needsConsent: false, openUrl: open, label: EMBED_LABELS.maps };
  }
  return null;
}

function facebook(u: URL): Embed | null {
  const host = u.hostname.replace(/^(www|m|web|mbasic)\./, "");
  // Embed code: plugins/post.php?href=<real link>
  if (host === "facebook.com" && u.pathname.startsWith("/plugins/")) {
    const inner = u.searchParams.get("href");
    const iu = inner ? toUrl(inner) : null;
    return iu && !iu.pathname.startsWith("/plugins/") ? facebook(iu) : null;
  }
  if (host !== "facebook.com" && host !== "fb.watch") return null;
  if (host === "facebook.com" && (u.pathname === "/" || u.pathname === "")) return null;
  const clean = new URL(`https://${host === "fb.watch" ? "fb.watch" : "www.facebook.com"}${u.pathname}`);
  for (const k of ["v", "story_fbid", "id", "fbid", "set"]) {
    const v = u.searchParams.get(k);
    if (v) clean.searchParams.set(k, v);
  }
  const href = clean.toString();
  const video = host === "fb.watch" || /\/(videos|watch|reel)\b/.test(u.pathname);
  return {
    provider: "facebook",
    url: href,
    src: `https://www.facebook.com/plugins/${video ? "video" : "post"}.php?href=${encodeURIComponent(href)}&show_text=true&width=500`,
    aspect: video ? "16 / 9" : null,
    height: video ? undefined : 640,
    needsConsent: true,
    openUrl: href,
    label: EMBED_LABELS.facebook,
  };
}

/** Parse a pasted link or embed code. Returns null if it is not a supported embed. */
export function parseEmbed(input: unknown): Embed | null {
  if (typeof input !== "string" || input.length > 4000) return null;
  const u = toUrl(extractUrl(input));
  if (!u) return null;
  return youtube(u) ?? google(u) ?? facebook(u);
}

/** Why a link was rejected, for the editor dialog. */
export function embedHint(input: string): string {
  const s = extractUrl(input);
  if (/maps\.app\.goo\.gl|goo\.gl\/maps/.test(s)) return "ลิงก์ย่อของ Google Maps ฝังไม่ได้ — ใน Google Maps เลือก แชร์ → ฝังแผนที่ แล้วคัดลอกโค้ดมาวาง";
  if (!toUrl(s)) return "วางลิงก์ที่ขึ้นต้นด้วย https:// หรือโค้ดฝัง (iframe)";
  return "ยังไม่รองรับลิงก์นี้ — ใช้ได้กับ YouTube, Google Drive/Docs/Sheets/Slides/Forms, Facebook, Google Maps";
}
