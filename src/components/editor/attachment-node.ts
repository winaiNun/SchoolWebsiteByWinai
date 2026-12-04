import { Node } from "@tiptap/react";
import { FILE_TYPES, formatFileSize, isFileExt } from "@/core/media/files";
import { EMBED_RATIOS, isEmbedRatio } from "@/core/content/embeds";

/** Editor-side "attachment" block (atom). The site renders it as a download card. */
export const AttachmentNode = Node.create({
  name: "attachment",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return { key: { default: null }, name: { default: "file" }, title: { default: null }, size: { default: 0 }, ext: { default: null }, preview: { default: false }, ratio: { default: "a4" } };
  },

  parseHTML() {
    return [{ tag: "div[data-attachment]" }];
  },

  renderHTML({ node }) {
    const { name, title, size, ext, preview, ratio } = node.attrs as { name: string; title: string | null; size: number; ext: string; preview: boolean; ratio: string };
    const type = isFileExt(ext) ? FILE_TYPES[ext].label : "ไฟล์";
    const shown = title ? `${title} — ${name}` : name;
    const inline = preview && ext === "pdf" ? ` · แสดงในหน้า ${isEmbedRatio(ratio) ? EMBED_RATIOS[ratio].label : ""}` : "";
    return ["div", { "data-attachment": "" }, `ไฟล์แนบ · ${shown} (${type}, ${formatFileSize(Number(size) || 0)})${inline}`];
  },
});
