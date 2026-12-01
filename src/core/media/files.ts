/**
 * Document attachments (PDF, Office, OpenDocument, text). Client-safe constants + a
 * server-side detector that checks the real bytes, so a renamed .exe/.html never passes.
 */

export const FILE_TYPES = {
  pdf: { label: "PDF", mime: "application/pdf", icon: "document" },
  docx: { label: "Word", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", icon: "document" },
  doc: { label: "Word", mime: "application/msword", icon: "document" },
  xlsx: { label: "Excel", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", icon: "stats" },
  xls: { label: "Excel", mime: "application/vnd.ms-excel", icon: "stats" },
  pptx: { label: "PowerPoint", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", icon: "report" },
  ppt: { label: "PowerPoint", mime: "application/vnd.ms-powerpoint", icon: "report" },
  odt: { label: "เอกสาร ODT", mime: "application/vnd.oasis.opendocument.text", icon: "document" },
  ods: { label: "ตาราง ODS", mime: "application/vnd.oasis.opendocument.spreadsheet", icon: "stats" },
  odp: { label: "สไลด์ ODP", mime: "application/vnd.oasis.opendocument.presentation", icon: "report" },
  txt: { label: "ข้อความ", mime: "text/plain; charset=utf-8", icon: "document" },
  csv: { label: "CSV", mime: "text/csv; charset=utf-8", icon: "stats" },
} as const;

export type FileExt = keyof typeof FILE_TYPES;
export const FILE_EXTS = Object.keys(FILE_TYPES) as FileExt[];
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const ACCEPT_FILES = FILE_EXTS.map((e) => `.${e}`).join(",");
export const ATTACHMENT_KEY = new RegExp(`^files/[0-9a-f-]{36}\\.(?:${FILE_EXTS.join("|")})$`);

export function isFileExt(v: unknown): v is FileExt {
  return typeof v === "string" && v in FILE_TYPES;
}

/** Display-safe file name: no paths/control chars, keeps Thai, max 150 chars. */
export function cleanFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "file";
  return base.replace(/[\u0000-\u001f\u007f"<>|*?:]/g, "").replace(/\s+/g, " ").trim().slice(0, 150) || "file";
}

/**
 * Detects the real type from bytes; the extension only picks between formats that share a
 * container (e.g. docx/xlsx/pptx are all ZIP). Returns null for anything else.
 */
export function detectFileType(buf: Buffer, fileName: string): FileExt | null {
  const ext = (fileName.split(".").pop() ?? "").toLowerCase();
  const head = buf.subarray(0, 8);
  const isPdf = buf.subarray(0, 5).toString("latin1") === "%PDF-";
  const isZip = head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
  const isOle = head.equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));

  if (isPdf) return "pdf";
  if (isZip) {
    const inner = buf.subarray(0, Math.min(buf.length, 64 * 1024)).toString("latin1");
    if (["docx", "xlsx", "pptx"].includes(ext) && inner.includes("[Content_Types].xml")) return ext as FileExt;
    if (["odt", "ods", "odp"].includes(ext) && inner.includes("mimetypeapplication/vnd.oasis.opendocument")) return ext as FileExt;
    return null;
  }
  if (isOle) return ["doc", "xls", "ppt"].includes(ext) ? (ext as FileExt) : null;
  if (ext === "txt" || ext === "csv") {
    // Plain UTF-8 text without NUL bytes, and nothing that looks like HTML/script
    const sample = buf.subarray(0, Math.min(buf.length, 64 * 1024));
    if (sample.includes(0)) return null;
    const text = sample.toString("utf8");
    if (/<\s*(script|html|iframe|svg)\b/i.test(text)) return null;
    return ext;
  }
  return null;
}

export const formatFileSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
