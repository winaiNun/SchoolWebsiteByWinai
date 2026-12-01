import { Node } from "@tiptap/react";
import { FILE_TYPES, formatFileSize, isFileExt } from "@/core/media/files";

/** Editor-side "attachment" block (atom). The site renders it as a download card. */
export const AttachmentNode = Node.create({
  name: "attachment",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return { key: { default: null }, name: { default: "file" }, size: { default: 0 }, ext: { default: null } };
  },

  parseHTML() {
    return [{ tag: "div[data-attachment]" }];
  },

  renderHTML({ node }) {
    const { name, size, ext } = node.attrs as { name: string; size: number; ext: string };
    const type = isFileExt(ext) ? FILE_TYPES[ext].label : "ไฟล์";
    return ["div", { "data-attachment": "" }, `ไฟล์แนบ · ${name} (${type}, ${formatFileSize(Number(size) || 0)})`];
  },
});
