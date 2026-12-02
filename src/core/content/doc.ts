import { parseEmbed } from "./embeds";
import { ATTACHMENT_KEY, cleanFileName, isFileExt } from "@/core/media/files";

/**
 * Rich-content documents (Tiptap/ProseMirror JSON) — shared by editor, server and renderer.
 *
 * The server never trusts what the editor sends: sanitizeDoc() rebuilds the document
 * from an allowlist of node types, marks and attributes, and checks every URL.
 * The renderer only understands the same allowlist, so no raw HTML ever reaches the page.
 */

export type DocNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
};

export type Doc = DocNode & { type: "doc"; content: DocNode[] };

const BLOCKS = new Set(["paragraph", "heading", "bulletList", "orderedList", "listItem", "blockquote", "horizontalRule", "image", "table", "embed", "attachment"]);
const TABLE_PARTS = new Set(["tableRow", "tableCell", "tableHeader"]);
const INLINE = new Set(["text", "hardBreak"]);
const MARKS = new Set(["bold", "italic", "underline", "strike", "link", "textStyle"]);

/** Text colours offered in the editor; anything else is dropped (keeps text readable in every theme). */
export const TEXT_COLORS = [
  { name: "แดง", value: "#dc2626" },
  { name: "ส้ม", value: "#ea580c" },
  { name: "เหลืองทอง", value: "#ca8a04" },
  { name: "เขียว", value: "#16a34a" },
  { name: "ฟ้า", value: "#0284c7" },
  { name: "น้ำเงิน", value: "#1d4ed8" },
  { name: "ม่วง", value: "#7c3aed" },
  { name: "ชมพู", value: "#db2777" },
  { name: "เทา", value: "#6b7280" },
] as const;
const COLOR_VALUES = new Set<string>(TEXT_COLORS.map((c) => c.value));

export const TEXT_ALIGNS = ["left", "center", "right"] as const;
export type TextAlign = (typeof TEXT_ALIGNS)[number];

export function safeColor(v: unknown): string | null {
  return typeof v === "string" && COLOR_VALUES.has(v.toLowerCase()) ? v.toLowerCase() : null;
}

function cellSpan(v: unknown) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 20 ? n : 1;
}

export const MAX_DOC_CHARS = 300_000;
const MAX_DEPTH = 12;

/** Links: http(s), mailto, tel, or site-relative paths. */
export function safeHref(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(s)) return s.slice(0, 2000);
  if (/^\/[^/\\]/.test(s)) return s.slice(0, 2000);
  return null;
}

/** Images: this school's media route, or any https URL (hotlinked). */
export function safeImageSrc(v: unknown, schoolCode: string): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (s.startsWith(`/${schoolCode}/media/`) && /^[a-zA-Z0-9/_.-]+$/.test(s)) return s;
  if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s.slice(0, 2000);
  return null;
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);

function cleanNode(node: unknown, schoolCode: string, depth: number): DocNode | null {
  if (!node || typeof node !== "object" || depth > MAX_DEPTH) return null;
  const n = node as DocNode;

  if (n.type === "text") {
    if (typeof n.text !== "string" || n.text.length === 0) return null;
    const marks = (Array.isArray(n.marks) ? n.marks : [])
      .filter((m) => m && MARKS.has(m.type))
      .map((m) => {
        if (m.type === "link") {
          const href = safeHref(m.attrs?.href);
          return href ? { type: "link", attrs: { href } } : null;
        }
        if (m.type === "textStyle") {
          const color = safeColor(m.attrs?.color);
          return color ? { type: "textStyle", attrs: { color } } : null;
        }
        return { type: m.type };
      })
      .filter((m): m is NonNullable<typeof m> => m !== null);
    return { type: "text", text: n.text.slice(0, 20_000), ...(marks.length ? { marks } : {}) };
  }
  if (n.type === "hardBreak") return { type: "hardBreak" };
  if (n.type === "horizontalRule") return { type: "horizontalRule" };
  if (n.type === "image") {
    const src = safeImageSrc(n.attrs?.src, schoolCode);
    if (!src) return null;
    // alt = description for screen readers; title = visible caption under the image
    return { type: "image", attrs: { src, alt: str(n.attrs?.alt, 300) ?? "", title: str(n.attrs?.title, 300) || null } };
  }
  if (n.type === "attachment") {
    const key = n.attrs?.key;
    const ext = n.attrs?.ext;
    if (typeof key !== "string" || !ATTACHMENT_KEY.test(key) || !isFileExt(ext) || !key.endsWith(`.${ext}`)) return null;
    const size = Number(n.attrs?.size);
    // title = display name chosen by the writer (optional); name = original file name
    return {
      type: "attachment",
      attrs: { key, ext, name: cleanFileName(String(n.attrs?.name ?? "file")), title: str(n.attrs?.title, 150) || null, size: Number.isFinite(size) && size > 0 ? Math.round(size) : 0 },
    };
  }
  if (n.type === "embed") {
    // Only a link is stored; the iframe is rebuilt from an allowlist when rendering
    const e = parseEmbed(n.attrs?.url);
    return e ? { type: "embed", attrs: { url: e.url, caption: str(n.attrs?.caption, 300) || null } } : null;
  }
  if (!BLOCKS.has(n.type) && !TABLE_PARTS.has(n.type)) return null;

  const children = (Array.isArray(n.content) ? n.content : [])
    .map((c) => cleanNode(c, schoolCode, depth + 1))
    .filter((c): c is DocNode => c !== null);

  const out: DocNode = { type: n.type };
  if (n.type === "heading") out.attrs = { level: n.attrs?.level === 3 ? 3 : 2 };
  if (n.type === "paragraph" || n.type === "heading") {
    const align = n.attrs?.textAlign;
    if (align === "center" || align === "right") out.attrs = { ...out.attrs, textAlign: align };
  }
  if (n.type === "tableCell" || n.type === "tableHeader") out.attrs = { colspan: cellSpan(n.attrs?.colspan), rowspan: cellSpan(n.attrs?.rowspan) };
  if (n.type === "orderedList") {
    const start = Number(n.attrs?.start);
    out.attrs = { start: Number.isInteger(start) && start > 0 && start < 10_000 ? start : 1 };
  }
  // Lists must only hold list items; list items must hold blocks
  if (n.type === "bulletList" || n.type === "orderedList") out.content = children.filter((c) => c.type === "listItem");
  else if (n.type === "listItem" || n.type === "blockquote") out.content = children.filter((c) => BLOCKS.has(c.type) && c.type !== "table" && c.type !== "embed" && c.type !== "attachment");
  else if (n.type === "table") out.content = children.filter((c) => c.type === "tableRow");
  else if (n.type === "tableRow") out.content = children.filter((c) => c.type === "tableCell" || c.type === "tableHeader");
  else if (n.type === "tableCell" || n.type === "tableHeader") {
    // Cells hold simple blocks only (no nested tables); never leave a cell empty
    out.content = children.filter((c) => c.type === "paragraph" || c.type === "bulletList" || c.type === "orderedList");
    if (out.content.length === 0) out.content = [{ type: "paragraph", content: [] }];
  } else out.content = children.filter((c) => INLINE.has(c.type));
  if ((n.type === "table" || n.type === "tableRow") && out.content.length === 0) return null;
  return out;
}

/** Throws on malformed input; returns a document that only contains allowed content. */
export function sanitizeDoc(input: unknown, schoolCode: string): Doc {
  const raw = typeof input === "string" ? input : JSON.stringify(input ?? null);
  if (raw.length > MAX_DOC_CHARS) throw new Error("เนื้อหายาวเกินไป");
  const parsed = typeof input === "string" ? JSON.parse(input) : input;
  if (!parsed || parsed.type !== "doc" || !Array.isArray(parsed.content)) throw new Error("รูปแบบเนื้อหาไม่ถูกต้อง");
  const content = (parsed.content as unknown[])
    .map((c) => cleanNode(c, schoolCode, 1))
    .filter((c): c is DocNode => c !== null && BLOCKS.has(c.type));
  return { type: "doc", content };
}

/** Plain text: blocks separated by blank lines (for excerpts and search). */
export function docToText(doc: DocNode): string {
  const parts: string[] = [];
  const walk = (n: DocNode): string => {
    if (n.type === "text") return n.text ?? "";
    if (n.type === "hardBreak") return "\n";
    return (n.content ?? []).map(walk).join("");
  };
  const blocks = (n: DocNode) => {
    for (const c of n.content ?? []) {
      if (c.type === "table") {
        const rows = (c.content ?? []).map((r) => (r.content ?? []).map((cell) => walk(cell).trim()).join(" | "));
        if (rows.some((r) => r.replace(/[|\s]/g, ""))) parts.push(rows.join("\n"));
      } else if (c.type === "bulletList" || c.type === "orderedList" || c.type === "blockquote") blocks(c);
      else if (c.type === "listItem") blocks(c);
      else {
        const t = walk(c).trim();
        if (t) parts.push(t);
      }
    }
  };
  blocks(doc);
  return parts.join("\n\n");
}

/** Old plain-text body -> paragraphs document (used when editing legacy posts). */
export function textToDoc(body: string): Doc {
  const paras = body.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean);
  return {
    type: "doc",
    content: paras.map((p) => {
      const lines = p.split(/\r?\n/);
      const content: DocNode[] = [];
      lines.forEach((l, i) => {
        if (i > 0) content.push({ type: "hardBreak" });
        if (l) content.push({ type: "text", text: l });
      });
      return { type: "paragraph", content };
    }),
  };
}

/** All image sources in document order (for the lightbox gallery). */
export function docImages(doc: DocNode): { src: string; alt: string }[] {
  const out: { src: string; alt: string }[] = [];
  const walk = (n: DocNode) => {
    if (n.type === "image" && typeof n.attrs?.src === "string") out.push({ src: n.attrs.src, alt: String(n.attrs.title || n.attrs.alt || "") });
    n.content?.forEach(walk);
  };
  walk(doc);
  return out;
}

export function isDocEmpty(doc: DocNode) {
  return docToText(doc).trim() === "" && docImages(doc).length === 0 && !(doc.content ?? []).some((n) => n.type === "embed" || n.type === "attachment");
}

/** Storage keys this document owns: uploaded inline images and attached files. */
export function inlineMediaKeys(doc: DocNode, schoolCode: string): string[] {
  const prefix = `/${schoolCode}/media/`;
  const images = docImages(doc)
    .map((i) => i.src)
    .filter((src) => src.startsWith(`${prefix}posts/inline/`))
    .map((src) => src.slice(prefix.length));
  const files = (doc.content ?? []).filter((n) => n.type === "attachment" && typeof n.attrs?.key === "string").map((n) => String(n.attrs!.key));
  return [...images, ...files];
}
