import { Fragment } from "react";
import type { DocNode } from "@/core/content/doc";
import { safeHref } from "@/core/content/doc";
import { ZoomImage } from "@/components/lightbox";

/**
 * Renders a sanitized document as React elements (never as raw HTML).
 * Unknown node types are skipped. Images open the surrounding LightboxGroup;
 * `imageOffset` is the gallery index of the first inline image (e.g. 1 when a cover comes first).
 */
export function RichContent({ doc, imageOffset = 0 }: { doc: DocNode; imageOffset?: number }) {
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
        else if (m.type === "link") {
          const href = safeHref(m.attrs?.href);
          if (href) {
            const external = /^https?:\/\//i.test(href);
            el = (
              <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>
                {el}
              </a>
            );
          }
        }
      }
      return <Fragment key={i}>{el}</Fragment>;
    });

  const block = (n: DocNode, key: number): React.ReactNode => {
    switch (n.type) {
      case "paragraph":
        return <p key={key}>{inline(n.content)}</p>;
      case "heading":
        return n.attrs?.level === 3 ? <h3 key={key}>{inline(n.content)}</h3> : <h2 key={key}>{inline(n.content)}</h2>;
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
        const alt = String(n.attrs?.alt ?? "");
        const index = imageIndex++;
        return (
          <figure key={key}>
            <ZoomImage index={index} src={src} alt={alt} className="card" />
            {alt && <figcaption>{alt}</figcaption>}
          </figure>
        );
      }
      default:
        return null;
    }
  };

  return <div className="rich-content">{(doc.content ?? []).map(block)}</div>;
}
