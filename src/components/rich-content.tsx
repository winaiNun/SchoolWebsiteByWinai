import { Fragment } from "react";
import type { DocNode } from "@/core/content/doc";
import { colorKey, fontSizeKey, highlightKey, safeHref } from "@/core/content/doc";
import { isEmbedRatio } from "@/core/content/embeds";
import { ZoomImage } from "@/components/lightbox";
import { EmbedBlock } from "@/components/embed-block";
import { AttachmentBlock } from "@/components/attachment-block";
import type { CommonTexts } from "@/core/site/label";

/**
 * Renders a sanitized document as React elements (never as raw HTML).
 * Unknown node types are skipped. Images open the surrounding LightboxGroup;
 * `imageOffset` is the gallery index of the first inline image (e.g. 1 when a cover comes first).
 */
export function RichContent({ doc, imageOffset = 0, schoolCode, texts }: { doc: DocNode; imageOffset?: number; schoolCode: string; texts: CommonTexts }) {
  let imageIndex = imageOffset;

  const inline = (nodes: DocNode[] = []) =>
    nodes.map((n, i) => {
      if (n.type === "hardBreak") return <br key={i} />;
      if (n.type !== "text") return null;
      let el: React.ReactNode = n.text;
      for (const m of n.marks ?? []) {
        if (m.type === "bold") el = <strong>{el}</strong>;
        else if (m.type === "italic") el = <em>{el}</em>;
        else if (m.type === "underline") el = <u>{el}</u>;
        else if (m.type === "strike") el = <s>{el}</s>;
        else if (m.type === "textStyle") {
          // classes, not inline colours: each has a dark-mode shade (globals.css)
          const c = colorKey(m.attrs?.color);
          const h = highlightKey(m.attrs?.backgroundColor);
          const f = fontSizeKey(m.attrs?.fontSize);
          const cls = [c && `tc-${c}`, h && `hl-${h}`, f && `fs-${f}`].filter(Boolean).join(" ");
          if (cls) el = <span className={cls}>{el}</span>;
        } else if (m.type === "link") {
          const href = safeHref(m.attrs?.href);
          if (href) {
            const external = /^https?:\/\//i.test(href);
            const target = m.attrs?.target;
            const newTab = target === "_blank" || (target !== "_self" && external);
            el = (
              <a href={href} {...(newTab ? { target: "_blank", rel: external ? "noopener noreferrer nofollow" : "noopener" } : {})}>
                {el}
              </a>
            );
          }
        }
      }
      return <Fragment key={i}>{el}</Fragment>;
    });

  const align = (n: DocNode): React.CSSProperties | undefined => {
    const a = n.attrs?.textAlign;
    return a === "center" || a === "right" ? { textAlign: a } : undefined;
  };
  const span = (v: unknown) => {
    const x = Number(v);
    return Number.isInteger(x) && x > 1 && x <= 20 ? x : undefined;
  };

  const block = (n: DocNode, key: number): React.ReactNode => {
    switch (n.type) {
      case "paragraph":
        return (
          <p key={key} style={align(n)}>
            {inline(n.content)}
          </p>
        );
      case "heading":
        return n.attrs?.level === 3 ? (
          <h3 key={key} style={align(n)}>
            {inline(n.content)}
          </h3>
        ) : (
          <h2 key={key} style={align(n)}>
            {inline(n.content)}
          </h2>
        );
      case "table":
        return (
          <div key={key} className="table-wrap" role="region" aria-label="ตาราง" tabIndex={0}>
            <table>
              <tbody>{(n.content ?? []).map(block)}</tbody>
            </table>
          </div>
        );
      case "tableRow":
        return <tr key={key}>{(n.content ?? []).map(block)}</tr>;
      case "tableHeader":
        return (
          <th key={key} colSpan={span(n.attrs?.colspan)} rowSpan={span(n.attrs?.rowspan)}>
            {(n.content ?? []).map(block)}
          </th>
        );
      case "tableCell":
        return (
          <td key={key} colSpan={span(n.attrs?.colspan)} rowSpan={span(n.attrs?.rowspan)}>
            {(n.content ?? []).map(block)}
          </td>
        );
      case "bulletList":
        return <ul key={key}>{(n.content ?? []).map(block)}</ul>;
      case "orderedList":
        return (
          <ol key={key} start={Number(n.attrs?.start) || 1}>
            {(n.content ?? []).map(block)}
          </ol>
        );
      case "listItem":
        return <li key={key}>{(n.content ?? []).map(block)}</li>;
      case "blockquote":
        return <blockquote key={key}>{(n.content ?? []).map(block)}</blockquote>;
      case "horizontalRule":
        return <hr key={key} />;
      case "image": {
        const src = String(n.attrs?.src ?? "");
        const caption = n.attrs?.title ? String(n.attrs.title) : "";
        const alt = String(n.attrs?.alt || caption);
        const index = imageIndex++;
        return (
          <figure key={key}>
            <ZoomImage index={index} src={src} alt={alt} className="card" />
            {caption && <figcaption>{caption}</figcaption>}
          </figure>
        );
      }
      case "attachment":
        return (
          <AttachmentBlock
            key={key}
            schoolCode={schoolCode}
            fileKey={String(n.attrs?.key ?? "")}
            name={String(n.attrs?.name ?? "file")}
            title={n.attrs?.title ? String(n.attrs.title) : null}
            size={Number(n.attrs?.size ?? 0)}
            ext={String(n.attrs?.ext ?? "")}
            preview={n.attrs?.preview === true}
            ratio={isEmbedRatio(n.attrs?.ratio) ? n.attrs.ratio : "a4"}
            texts={texts}
          />
        );
      case "embed":
        return (
          <EmbedBlock
            key={key}
            url={String(n.attrs?.url ?? "")}
            caption={n.attrs?.caption ? String(n.attrs.caption) : null}
            options={{ ratio: isEmbedRatio(n.attrs?.ratio) ? n.attrs.ratio : null, autoplay: n.attrs?.autoplay === true, loop: n.attrs?.loop === true }}
            texts={texts}
          />
        );
      default:
        return null;
    }
  };

  return <div className="rich-content">{(doc.content ?? []).map(block)}</div>;
}
