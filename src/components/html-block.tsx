"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { HTML_HEIGHT } from "@/core/content/doc";

/**
 * Raw HTML written by a school admin (PLAN §21.4, P4), shown in a sandboxed iframe:
 *  - `sandbox` WITHOUT allow-same-origin → the frame runs in an opaque origin: no access to the
 *    site's cookies, storage, DOM or logged-in session, even if the HTML contains scripts.
 *  - no allow-top-navigation / allow-forms → it cannot redirect the page or post forms.
 *  - links open in a new tab (<base target="_blank"> + allow-popups-to-escape-sandbox).
 *  - we add a viewport meta + small responsive CSS, and a tiny script that reports the content
 *    height to us (postMessage), so the frame grows to fit — on phones too.
 * The site's light/dark mode is passed in as <html data-theme> (style it with html[data-theme=dark] …);
 * the frame reloads when it changes.
 */

const SANDBOX = "allow-scripts allow-popups allow-popups-to-escape-sandbox allow-modals";

const BASE_CSS = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;color-scheme:light;background:transparent}
html[data-theme="dark"]{color:#e4e4e7}
body{margin:0;font-family:"Sarabun","Noto Sans Thai",system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.7;overflow-wrap:anywhere;background:transparent}
img,video,svg,canvas,iframe,embed,object{max-width:100%}
img,video{height:auto}
table{max-width:100%;border-collapse:collapse}
pre{white-space:pre-wrap}
a{color:inherit}
`;

/** Reports document height; `id` lets the parent match the message to this frame. */
const reporter = (id: string) =>
  `<script>(function(){var last=0;function send(){var h=Math.ceil(Math.max(document.documentElement.scrollHeight,document.body?document.body.scrollHeight:0));if(h!==last){last=h;parent.postMessage({type:"school-html-height",id:${JSON.stringify(id)},h:h},"*")}}
new ResizeObserver(send).observe(document.documentElement);addEventListener("load",send);setTimeout(send,300);setTimeout(send,1500)})();</script>`;

/** Wrap a fragment — or a full document the admin pasted — with our head bits and the reporter. */
export function buildSrcdoc(html: string, id: string, theme: "light" | "dark") {
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><style>${BASE_CSS}</style>`;
  const isDocument = /<html[\s>]/i.test(html) || /<head[\s>]/i.test(html) || /<body[\s>]/i.test(html);
  if (!isDocument) return `<!doctype html><html lang="th" data-theme="${theme}"><head>${head}</head><body>${html}${reporter(id)}</body></html>`;
  let doc = html;
  // our head first, so the admin's own CSS wins
  doc = /<head[^>]*>/i.test(doc) ? doc.replace(/<head[^>]*>/i, (m) => `${m}${head}`) : doc.replace(/<html[^>]*>/i, (m) => `${m}<head>${head}</head>`);
  doc = /<html[^>]*>/i.test(doc) ? doc.replace(/<html([^>]*)>/i, (_m, a: string) => `<html${a} data-theme="${theme}">`) : doc;
  doc = /<\/body>/i.test(doc) ? doc.replace(/<\/body>/i, `${reporter(id)}</body>`) : doc + reporter(id);
  return /^\s*<!doctype/i.test(doc) ? doc : `<!doctype html>${doc}`;
}

function subscribeTheme(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}
const readTheme = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function HtmlBlock({ html, title, height, fallbackTitle }: { html: string; title?: string | null; height?: number | null; fallbackTitle: string }) {
  const id = useId();
  const ref = useRef<HTMLIFrameElement>(null);
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "light" as const);
  const srcDoc = useMemo(() => buildSrcdoc(html, id, theme), [html, id, theme]);
  const [auto, setAuto] = useState(240);

  useEffect(() => {
    if (height) return;
    const onMessage = (e: MessageEvent) => {
      // only our frame (its window), only our message shape
      if (e.source !== ref.current?.contentWindow) return;
      const d = e.data as { type?: string; id?: string; h?: number };
      if (d?.type !== "school-html-height" || d.id !== id || typeof d.h !== "number") return;
      setAuto(Math.min(Math.max(Math.round(d.h), 40), 20_000));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [height, id]);

  return (
    <div className="html-block">
      <iframe
        ref={ref}
        srcDoc={srcDoc}
        sandbox={SANDBOX}
        title={title || fallbackTitle}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="block w-full border-0 bg-transparent"
        // color-scheme stays "light" on both sides even in dark mode: a dark scheme makes browsers paint an
        // opaque canvas behind the frame; dark mode reaches the content through <html data-theme> instead
        style={{ height: height ? Math.min(Math.max(height, HTML_HEIGHT.min), HTML_HEIGHT.max) : auto, colorScheme: "light" }}
        scrolling={height ? "auto" : "no"}
      />
    </div>
  );
}
