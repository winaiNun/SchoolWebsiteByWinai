import { Node } from "@tiptap/react";
import { EMBED_RATIOS, isEmbedRatio, parseEmbed } from "@/core/content/embeds";

/**
 * Editor-side "embed" block: an atom that stores only a link (+ caption).
 * In the editor it shows a placeholder card; the real iframe renders on the site.
 */
export const EmbedNode = Node.create({
  name: "embed",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      url: { default: null },
      caption: { default: null },
      ratio: { default: null },
      autoplay: { default: false },
      loop: { default: false },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-embed]", getAttrs: (el) => ({ url: (el as HTMLElement).getAttribute("data-url") }) }];
  },

  renderHTML({ node }) {
    const e = parseEmbed(node.attrs.url);
    const label = e ? e.label : "สื่อฝัง (ลิงก์ไม่ถูกต้อง)";
    const detail = node.attrs.caption || node.attrs.url || "";
    const shape = isEmbedRatio(node.attrs.ratio) && node.attrs.ratio !== "auto" ? ` · ${EMBED_RATIOS[node.attrs.ratio].label}` : "";
    const play = node.attrs.autoplay ? " · เล่นอัตโนมัติ" : "";
    return ["div", { "data-embed": "", "data-url": node.attrs.url ?? "" }, `${label}${shape}${play} · ${detail}`];
  },
});
