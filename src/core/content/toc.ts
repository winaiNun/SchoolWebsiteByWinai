import type { Doc, DocNode } from "./doc";

/**
 * Table of contents for content pages (P5): the page's top-level h2/h3 headings get an `anchor`
 * attribute (rendered as the heading's id) built from their text, so links like #ประวัติ stay
 * readable and stable while the text stays the same. Runs on an already-sanitized doc.
 */
export type TocItem = { id: string; text: string; level: 2 | 3 };

const plain = (n: DocNode): string => (n.type === "text" ? (n.text ?? "") : (n.content ?? []).map(plain).join(""));

export function anchorFor(text: string) {
  const a = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^a-z0-9฀-๿]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return a || "section";
}

export function withAnchors(doc: Doc): { doc: Doc; toc: TocItem[] } {
  const used = new Map<string, number>();
  const toc: TocItem[] = [];
  const content = doc.content.map((n) => {
    if (n.type !== "heading") return n;
    const text = plain(n).trim();
    if (!text) return n;
    const base = anchorFor(text);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const id = seen ? `${base}-${seen + 1}` : base;
    toc.push({ id, text: text.slice(0, 120), level: n.attrs?.level === 3 ? 3 : 2 });
    return { ...n, attrs: { ...n.attrs, anchor: id } };
  });
  return { doc: { ...doc, content }, toc };
}
