/**
 * Short banner videos (hero, slideshow). Client-safe constants + byte sniffing.
 * No server transcoding (no ffmpeg): schools upload short MP4/WebM clips as they are.
 */
export const VIDEO_MAX_BYTES = 30 * 1024 * 1024;
export const VIDEO_MAX_SECONDS = 60;
export const ACCEPT_VIDEOS = "video/mp4,video/webm,.mp4,.webm";
export const VIDEO_MIME = { mp4: "video/mp4", webm: "video/webm" } as const;
export type VideoExt = keyof typeof VIDEO_MIME;

/** Storage keys produced by the video upload route. */
export const VIDEO_KEY = /^videos\/[0-9a-f-]{36}\.(?:mp4|webm)$/;

/** Real container type from the first bytes (the file name/extension is not trusted). */
export function detectVideo(buf: Uint8Array): VideoExt | null {
  if (buf.length < 12) return null;
  // ISO-BMFF (MP4/MOV family): "ftyp" box at offset 4
  if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) return "mp4";
  // Matroska/WebM: EBML header 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "webm";
  return null;
}
