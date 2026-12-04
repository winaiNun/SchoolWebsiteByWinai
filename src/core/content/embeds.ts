/**
 * Embeds from links (PLAN §7.5, E2). Users paste a share link — or a provider's embed
 * code, from which we extract the link — and we rebuild the iframe ourselves from an
 * allowlist. Raw embed HTML is never stored or rendered. Shared by editor, server, renderer.
 */

export type EmbedProvider = "youtube" | "gdrive" | "gdocs" | "facebook" | "maps" | "canva";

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
  /** Google Slides: the deck can auto-advance / loop. */
  slides?: boolean;
};

/* ---------------- display options (stored next to the link) ---------------- */

/** Frame shapes the writer can pick; "auto" = the provider's own default. A4 = 1 : 1.414 (ISO 216). */
export const EMBED_RATIOS = {
  auto: { label: "อัตโนมัติ", aspect: null },
  a4: { label: "A4 แนวตั้ง", aspect: "1 / 1.4142" },
  a4l: { label: "A4 แนวนอน", aspect: "1.4142 / 1" },
  "16:9": { label: "16:9 (สไลด์/วิดีโอ)", aspect: "16 / 9" },
  "4:3": { label: "4:3", aspect: "4 / 3" },
  "1:1": { label: "สี่เหลี่ยมจัตุรัส", aspect: "1 / 1" },
  "9:16": { label: "9:16 (แนวตั้งมือถือ)", aspect: "9 / 16" },
} as const;
export type EmbedRatio = keyof typeof EMBED_RATIOS;
export const isEmbedRatio = (v: unknown): v is EmbedRatio => typeof v === "string" && v in EMBED_RATIOS;

export type EmbedOptions = { ratio?: EmbedRatio | null; autoplay?: boolean; loop?: boolean };

/** Final iframe src + shape for an embed with the writer's options applied. */
export function embedFrame(e: Embed, o: EmbedOptions = {}): { src: string; aspect: string | null; height?: number } {
  const picked = o.ratio && o.ratio !== "auto" ? EMBED_RATIOS[o.ratio].aspect : null;
  let src = e.src;
  if (e.slides && (o.autoplay || o.loop)) {
    const q = new URLSearchParams();
    if (o.autoplay) q.set("start", "true");
    if (o.loop) q.set("loop", "true");
    q.set("delayms", "5000");
    src += (src.includes("?") ? "&" : "?") + q.toString();
  }
  // Facebook posts keep their fixed height (the plugin sizes itself)
  if (e.provider === "facebook" && !e.aspect) return { src, aspect: null, height: e.height };
  return { src, aspect: picked ?? e.aspect, height: picked ? undefined : e.height };
}

export const EMBED_LABELS: Record<EmbedProvider, string> = {
  youtube: "YouTube",
  gdrive: "ไฟล์จาก Google Drive",
  gdocs: "Google Docs / Sheets / Slides",
  facebook: "Facebook",
  maps: "Google Maps",
  canva: "Canva",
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
      aspect: EMBED_RATIOS.a4.aspect, // portrait A4 page (most school PDFs)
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
    // Slides use /embed (published or shared) so they can auto-advance and loop
    const src = kind === "forms" ? `${base}/viewform?embedded=true` : kind === "presentation" ? `${base}/embed` : published ? `${base}/pubhtml` : `${base}/preview`;
    return {
      provider: "gdocs",
      url: `${base}/${kind === "forms" ? "viewform" : published ? "pub" : "edit"}`,
      src,
      aspect: kind === "presentation" ? "16 / 9" : kind === "document" ? EMBED_RATIOS.a4.aspect : "4 / 3",
      needsConsent: false,
      openUrl: `${base}/${kind === "forms" ? "viewform" : published ? "pub" : "view"}`,
      label: { document: "Google Docs", spreadsheets: "Google Sheets", presentation: "Google Slides", forms: "Google Forms" }[kind]!,
      driveId: published ? undefined : id,
      ...(kind === "presentation" ? { slides: true } : {}),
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

/** Canva "Share → Public view link" or its embed code: /design/<id>[/<token>]/view[?embed]. */
function canva(u: URL): Embed | null {
  if (u.hostname.replace(/^www\./, "") !== "canva.com") return null;
  const m = u.pathname.match(/^\/design\/([A-Za-z0-9_-]{8,})(?:\/([A-Za-z0-9_-]{4,}))?\/(view|watch)\/?$/);
  if (!m) return null;
  const path = `https://www.canva.com/design/${m[1]}${m[2] ? `/${m[2]}` : ""}/view`;
  return { provider: "canva", url: path, src: `${path}?embed`, aspect: "16 / 9", needsConsent: false, openUrl: path, label: EMBED_LABELS.canva };
}

/** Parse a pasted link or embed code. Returns null if it is not a supported embed. */
export function parseEmbed(input: unknown): Embed | null {
  if (typeof input !== "string" || input.length > 4000) return null;
  const u = toUrl(extractUrl(input));
  if (!u) return null;
  return youtube(u) ?? google(u) ?? facebook(u) ?? canva(u);
}

/** Why a link was rejected, for the editor dialog. */
export function embedHint(input: string): string {
  const s = extractUrl(input);
  if (/maps\.app\.goo\.gl|goo\.gl\/maps/.test(s)) return "ลิงก์ย่อของ Google Maps ฝังไม่ได้ — ใน Google Maps เลือก แชร์ → ฝังแผนที่ แล้วคัดลอกโค้ดมาวาง";
  if (/canva\.link\//.test(s)) return "ลิงก์ย่อของ Canva ฝังไม่ได้ — ใน Canva เลือก แชร์ → ดูเพิ่มเติม → ฝัง (หรือ “ลิงก์ดูแบบสาธารณะ”) แล้วคัดลอกมาวาง";
  if (/canva\.com\/design\/.+\/edit/.test(s)) return "นี่คือลิงก์แก้ไขของ Canva — ใช้ แชร์ → ดูเพิ่มเติม → ฝัง หรือ “ลิงก์ดูแบบสาธารณะ” แทน";
  if (!toUrl(s)) return "วางลิงก์ที่ขึ้นต้นด้วย https:// หรือโค้ดฝัง (iframe)";
  return "ยังไม่รองรับลิงก์นี้ — ใช้ได้กับ YouTube, Google Drive/Docs/Sheets/Slides/Forms, Canva, Facebook, Google Maps";
}
