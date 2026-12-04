import { Node } from "@tiptap/react";
import { Fragment, type Node as PMNode } from "@tiptap/pm/model";
import type { Editor, JSONContent } from "@tiptap/react";
import { BUTTON_STYLES, CALLOUT_TONES, COLUMN_LAYOUTS, SPACER_SIZES, isButtonStyle, isCalloutTone, isColumnLayout, isSpacerSize, type ColumnLayout } from "@/core/content/blocks";

/**
 * Editor side of the layout blocks (P3b). Containers are edited in place with the same classes the
 * site uses (globals.css), atoms (button, link card, spacer, album) show as labelled cards and are
 * edited through dialogs. The server re-sanitizes everything (doc.ts).
 */

export const Columns = Node.create({
  name: "columns",
  group: "block",
  content: "column{2,3}",
  defining: true,
  isolating: true,
  addAttributes() {
    return { layout: { default: "1-1", parseHTML: (el) => el.getAttribute("data-columns") || "1-1" } };
  },
  parseHTML() {
    return [{ tag: "div[data-columns]" }];
  },
  renderHTML({ node }) {
    const layout = isColumnLayout(node.attrs.layout) ? node.attrs.layout : "1-1";
    return ["div", { "data-columns": layout, class: `rc-columns l-${layout}` }, 0];
  },
});

export const Column = Node.create({
  name: "column",
  content: "block+",
  isolating: true,
  parseHTML() {
    return [{ tag: "div[data-column]" }];
  },
  renderHTML() {
    return ["div", { "data-column": "", class: "rc-column" }, 0];
  },
});

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return { tone: { default: "info", parseHTML: (el) => el.getAttribute("data-callout") || "info" } };
  },
  parseHTML() {
    return [{ tag: "div[data-callout]", contentElement: ".rc-callout-body" }];
  },
  renderHTML({ node }) {
    const tone = isCalloutTone(node.attrs.tone) ? node.attrs.tone : "info";
    return ["div", { "data-callout": tone, class: `rc-callout tone-${tone}` }, ["div", { class: "rc-callout-body" }, 0]];
  },
});

export const Faq = Node.create({
  name: "faq",
  group: "block",
  content: "faqQuestion faqAnswer",
  defining: true,
  isolating: true,
  parseHTML() {
    return [{ tag: "div[data-faq]" }];
  },
  renderHTML() {
    return ["div", { "data-faq": "", class: "rc-faq" }, 0];
  },
});

export const FaqQuestion = Node.create({
  name: "faqQuestion",
  content: "inline*",
  defining: true,
  parseHTML() {
    return [{ tag: "div[data-faq-q]" }];
  },
  renderHTML() {
    return ["div", { "data-faq-q": "", class: "rc-faq-q" }, 0];
  },
});

export const FaqAnswer = Node.create({
  name: "faqAnswer",
  content: "block+",
  defining: true,
  parseHTML() {
    return [{ tag: "div[data-faq-a]" }];
  },
  renderHTML() {
    return ["div", { "data-faq-a": "", class: "rc-faq-a" }, 0];
  },
});

/** Block atom shown as a card with a badge; `describe` builds its one-line summary. */
function atom(name: string, badge: string, attrs: Record<string, unknown>, describe: (a: Record<string, unknown>) => string) {
  return Node.create({
    name,
    group: "block",
    atom: true,
    selectable: true,
    draggable: true,
    addAttributes() {
      return Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, { default: v }]));
    },
    parseHTML() {
      return [{ tag: `div[data-atom="${name}"]` }];
    },
    renderHTML({ node }) {
      return ["div", { "data-atom": name, "data-badge": badge }, describe(node.attrs)];
    },
  });
}

export const ButtonNode = atom("button", "ปุ่ม", { label: "", href: "", style: "solid", align: "left", newTab: false }, (a) => {
  const style = isButtonStyle(a.style) ? BUTTON_STYLES[a.style].label : "";
  return `${a.label || "(ไม่มีข้อความ)"} → ${a.href || "?"} · ${style}`;
});
export const LinkCardNode = atom("linkCard", "การ์ดลิงก์", { title: "", text: "", href: "", icon: null, newTab: false }, (a) => `${a.title || "(ไม่มีชื่อ)"} → ${a.href || "?"}`);
export const SpacerNode = atom("spacer", "ช่องว่าง", { size: "md" }, (a) => `ขนาด${isSpacerSize(a.size) ? SPACER_SIZES[a.size].label : ""}`);
export const AlbumEmbedNode = atom("albumEmbed", "อัลบั้มภาพ", { albumId: null, title: "" }, (a) => String(a.title || "อัลบั้ม"));

export const HtmlEmbedNode = atom("htmlEmbed", "HTML", { html: "", title: null, height: null }, (a) => {
  const code = String(a.html ?? "");
  const preview = code.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return `${a.title || preview || "(โค้ด HTML)"} · ${code.length.toLocaleString("th-TH")} ตัวอักษร${a.height ? ` · สูง ${a.height}px` : " · สูงอัตโนมัติ"}`;
});

export const LAYOUT_NODES = [Columns, Column, Callout, Faq, FaqQuestion, FaqAnswer, ButtonNode, LinkCardNode, SpacerNode, AlbumEmbedNode, HtmlEmbedNode];

/* ---------------- commands used by the toolbar ---------------- */

const para = (text?: string): JSONContent => ({ type: "paragraph", content: text ? [{ type: "text", text }] : [] });

export const BLOCK_TEMPLATES: Record<"columns2" | "columns3" | "imageText" | "callout" | "faq" | "spacer", JSONContent> = {
  columns2: { type: "columns", attrs: { layout: "1-1" }, content: [{ type: "column", content: [para()] }, { type: "column", content: [para()] }] },
  columns3: { type: "columns", attrs: { layout: "1-1-1" }, content: [0, 1, 2].map(() => ({ type: "column", content: [para()] })) },
  imageText: {
    type: "columns",
    attrs: { layout: "1-1" },
    content: [
      { type: "column", content: [para("← คลิกบรรทัดนี้แล้วกด “อัปโหลดรูป” (ลบข้อความนี้ทิ้ง)")] },
      { type: "column", content: [{ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "หัวข้อ" }] }, para("ข้อความอธิบาย…")] },
    ],
  },
  callout: { type: "callout", attrs: { tone: "info" }, content: [para()] },
  faq: { type: "faq", content: [{ type: "faqQuestion", content: [{ type: "text", text: "คำถาม?" }] }, { type: "faqAnswer", content: [para("คำตอบ")] }] },
  spacer: { type: "spacer", attrs: { size: "md" } },
};

/** Nearest ancestor (or the selected node) of a type, with its position. */
export function findBlock(editor: Editor, name: string): { node: PMNode; pos: number } | null {
  const { selection } = editor.state;
  const { $from } = selection;
  const selected = (selection as { node?: PMNode }).node;
  if (selected?.type.name === name) return { node: selected, pos: selection.from };
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name === name) return { node: $from.node(d), pos: $from.before(d) };
  }
  return null;
}

/** Change 2 ↔ 3 columns or widths; extra columns are merged into the last one, so nothing is lost. */
export function setColumnsLayout(editor: Editor, layout: ColumnLayout) {
  const found = findBlock(editor, "columns");
  if (!found) return;
  const { schema } = editor.state;
  const count = COLUMN_LAYOUTS[layout].count;
  const cols: PMNode[] = [];
  found.node.forEach((c) => {
    cols.push(c);
  });
  while (cols.length < count) cols.push(schema.nodes.column.create(null, schema.nodes.paragraph.create()));
  if (cols.length > count) {
    const extra = cols.splice(count);
    let content = cols[count - 1].content;
    for (const e of extra) content = content.append(e.content);
    cols[count - 1] = cols[count - 1].copy(content);
  }
  editor.view.dispatch(editor.state.tr.replaceWith(found.pos, found.pos + found.node.nodeSize, schema.nodes.columns.create({ layout }, cols)));
  editor.commands.focus();
}

/** Remove a container but keep what was written inside it. */
export function unwrapBlock(editor: Editor, name: "columns" | "callout" | "faq") {
  const found = findBlock(editor, name);
  if (!found) return;
  const { schema } = editor.state;
  let inner: Fragment = Fragment.empty;
  if (name === "columns") found.node.forEach((col) => (inner = inner.append(col.content)));
  else if (name === "callout") inner = found.node.content;
  else {
    const [q, a] = [found.node.child(0), found.node.child(1)];
    inner = Fragment.from(schema.nodes.paragraph.create(null, q.content)).append(a.content);
  }
  editor.view.dispatch(editor.state.tr.replaceWith(found.pos, found.pos + found.node.nodeSize, inner));
  editor.commands.focus();
}

export function setCalloutTone(editor: Editor, tone: keyof typeof CALLOUT_TONES) {
  const found = findBlock(editor, "callout");
  if (!found) return;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, tone }));
  editor.commands.focus();
}
