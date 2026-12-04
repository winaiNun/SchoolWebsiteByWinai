import { Fragment } from "react";
import type { DocNode } from "@/core/content/doc";
import { colorKey, fontSizeKey, highlightKey, safeHref } from "@/core/content/doc";
import { isEmbedRatio } from "@/core/content/embeds";
import { CALLOUT_TONES, isCalloutTone } from "@/core/content/blocks";
import { AppIcon, isIconName } from "@/components/icons/registry";
import { AlbumEmbedBlock } from "@/components/album-embed-block";
import { HtmlBlock } from "@/components/html-block";
import { ZoomImage } from "@/components/lightbox";
import { EmbedBlock } from "@/components/embed-block";
import { AttachmentBlock } from "@/components/attachment-block";
import type { CommonTexts } from "@/core/site/label";

/**
 * Renders a sanitized document as React elements (never as raw HTML).
 * Unknown node types are skipped. Images open the surrounding LightboxGroup;
 * `imageOffset` is the gallery index of the first inline image (e.g. 1 when a cover comes first).
 * `albumsFor` = school id when the gallery module is on (album embeds render only then).
 */
export function RichContent({ doc, imageOffset = 0, schoolCode, texts, albumsFor }: { doc: DocNode; imageOffset?: number; schoolCode: string; texts: CommonTexts; albumsFor?: string }) {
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

  /** A run of blocks; consecutive link cards share one responsive grid. */
  const blocks = (nodes: DocNode[] = []): React.ReactNode[] => {
    const out: React.ReactNode[] = [];
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].type !== "linkCard") {
        out.push(block(nodes[i], i));
        continue;
      }
      const start = i;
      const run: DocNode[] = [];
      while (i < nodes.length && nodes[i].type === "linkCard") run.push(nodes[i++]);
      i--;
      out.push(
        <div key={`cards-${start}`} className={`rc-cards ${run.length === 1 ? "is-single" : ""}`}>
          {run.map((c, j) => linkCard(c, j))}
        </div>,
      );
    }
    return out;
  };

  const linkProps = (href: string, newTab: boolean) => {
    const external = /^https?:\/\//i.test(href);
    return newTab || external ? { target: "_blank", rel: external ? "noopener noreferrer nofollow" : "noopener" } : {};
  };

  const linkCard = (n: DocNode, key: number) => {
    const href = safeHref(n.attrs?.href);
    if (!href) return null;
    const icon = isIconName(n.attrs?.icon) ? n.attrs.icon : "link";
    return (
      <a key={key} href={href} {...linkProps(href, n.attrs?.newTab === true)} className="rc-card card">
        <span aria-hidden className="rc-card-icon">
          <AppIcon name={icon} className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="rc-card-title">{String(n.attrs?.title ?? "")}</span>
          {n.attrs?.text ? <span className="rc-card-text">{String(n.attrs.text)}</span> : null}
        </span>
        <AppIcon name={/^https?:/i.test(href) ? "external" : "chevron"} className="rc-card-arrow h-4 w-4" />
      </a>
    );
  };

  const block = (n: DocNode, key: number): React.ReactNode => {
    switch (n.type) {
      case "paragraph":
        return (
          <p key={key} style={align(n)}>
            {inline(n.content)}
          </p>
        );
      case "heading": {
        // `anchor` is added by withAnchors() (core/content/toc.ts) for the table of contents
        const anchor = typeof n.attrs?.anchor === "string" && /^[a-z0-9฀-๿-]{1,64}$/.test(n.attrs.anchor) ? n.attrs.anchor : undefined;
        return n.attrs?.level === 3 ? (
          <h3 key={key} id={anchor} style={align(n)}>
            {inline(n.content)}
          </h3>
        ) : (
          <h2 key={key} id={anchor} style={align(n)}>
            {inline(n.content)}
          </h2>
        );
      }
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
      case "columns":
        return (
          <div key={key} className={`rc-columns l-${String(n.attrs?.layout ?? "1-1")}`}>
            {(n.content ?? []).map((c, i) => (
              <div key={i} className="rc-column">
                {blocks(c.content)}
              </div>
            ))}
          </div>
        );
      case "callout": {
        const tone = isCalloutTone(n.attrs?.tone) ? n.attrs.tone : "info";
        return (
          <div key={key} className={`rc-callout tone-${tone}`} role="note">
            <AppIcon name={CALLOUT_TONES[tone].icon} className="rc-callout-icon h-5 w-5" />
            <div className="rc-callout-body">{blocks(n.content)}</div>
          </div>
        );
      }
      case "faq": {
        const [q, a] = n.content ?? [];
        return (
          <details key={key} className="rc-faq">
            <summary>
              <span>{inline(q?.content)}</span>
              <AppIcon name="chevron" className="rc-faq-chevron h-4 w-4" />
            </summary>
            <div className="rc-faq-body">{blocks(a?.content)}</div>
          </details>
        );
      }
      case "button": {
        const href = safeHref(n.attrs?.href);
        if (!href) return null;
        const outline = n.attrs?.style === "outline";
        return (
          <div key={key} className={`rc-button-row align-${String(n.attrs?.align ?? "left")}`}>
            <a href={href} {...linkProps(href, n.attrs?.newTab === true)} className={outline ? "rc-btn rc-btn-outline" : "rc-btn btn-brand"}>
              {String(n.attrs?.label ?? "")}
              {/^https?:/i.test(href) && <AppIcon name="external" className="h-4 w-4" />}
            </a>
          </div>
        );
      }
      case "linkCard":
        return <div key={key} className="rc-cards is-single">{linkCard(n, 0)}</div>;
      case "htmlEmbed":
        return (
          <HtmlBlock
            key={key}
            html={String(n.attrs?.html ?? "")}
            title={n.attrs?.title ? String(n.attrs.title) : null}
            height={typeof n.attrs?.height === "number" ? n.attrs.height : null}
            fallbackTitle={texts.htmlFrame}
          />
        );
      case "spacer":
        return <div key={key} aria-hidden className={`rc-spacer s-${String(n.attrs?.size ?? "md")}`} />;
      case "albumEmbed":
        return albumsFor ? <AlbumEmbedBlock key={key} schoolId={albumsFor} schoolCode={schoolCode} albumId={String(n.attrs?.albumId ?? "")} moreLabel={texts.albumMore} /> : null;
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

  return <div className="rich-content">{blocks(doc.content)}</div>;
}
