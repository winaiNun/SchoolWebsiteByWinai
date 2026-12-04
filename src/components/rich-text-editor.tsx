"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NodeSelection } from "@tiptap/pm/state";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle, Color, BackgroundColor, FontSize } from "@tiptap/extension-text-style";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { FONT_SIZES, HIGHLIGHT_COLORS, TEXT_COLORS, type Doc } from "@/core/content/doc";
import { EMBED_RATIOS, embedHint, parseEmbed, type EmbedRatio } from "@/core/content/embeds";
import { EmbedNode } from "@/components/editor/embed-node";
import { useImageUpload } from "@/components/media/use-image-upload";
import { AttachmentNode } from "@/components/editor/attachment-node";
import { ACCEPT_FILES, MAX_FILE_BYTES } from "@/core/media/files";

type DialogState =
  | { kind: "link"; href: string; newTab: boolean | null }
  | { kind: "imageUrl" }
  | { kind: "caption"; title: string; alt: string }
  | { kind: "embed" }
  | { kind: "embedSettings"; url: string; caption: string; ratio: EmbedRatio; autoplay: boolean; loop: boolean }
  /** pending = just uploaded, not inserted yet (inserted on save or cancel) */
  | { kind: "attachmentTitle"; title: string; fileName: string; ext: string; preview: boolean; ratio: EmbedRatio; pending?: { key: string; name: string; size: number; ext: string } }
  | null;

/** Places inside the school site, for the link dialog (from /manage/link-targets). */
type LinkTargetGroup = { key: string; label: string; items: { label: string; path: string }[] };

/** Page shape of an uploaded PDF from its first /MediaBox (best effort; A4 portrait when unknown). */
async function detectPdfRatio(f: File): Promise<EmbedRatio> {
  try {
    const text = new TextDecoder("latin1").decode(await f.slice(0, 8 * 1024 * 1024).arrayBuffer());
    const m = text.match(/\/MediaBox\s*\[\s*(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*\]/);
    if (!m) return "a4";
    const w = Math.abs(Number(m[3]) - Number(m[1]));
    const h = Math.abs(Number(m[4]) - Number(m[2]));
    if (!w || !h) return "a4";
    const r = w / h;
    // nearest of: A4 portrait 0.707, A4 landscape 1.414, 16:9 1.778, 4:3 1.333, square 1
    const options: [EmbedRatio, number][] = [["a4", 1 / 1.4142], ["a4l", 1.4142], ["16:9", 16 / 9], ["4:3", 4 / 3], ["1:1", 1]];
    return options.reduce((best, o) => (Math.abs(Math.log(o[1] / r)) < Math.abs(Math.log(best[1] / r)) ? o : best))[0];
  } catch {
    return "a4";
  }
}

/**
 * Rich-text editor (Tiptap, MIT packages only). Writes the document JSON into a hidden
 * input so it posts with the surrounding <form>; the server re-sanitizes it.
 */
export function RichTextEditor({ name, initial, uploadUrl, placeholder = "พิมพ์เนื้อหาข่าว…" }: { name: string; initial: Doc | null; uploadUrl: string; placeholder?: string }) {
  const [json, setJson] = useState(() => JSON.stringify(initial ?? { type: "doc", content: [] }));
  const [dialog, setDialog] = useState<DialogState>(null);
  const editorRef = useRef<Editor | null>(null);
  // Internal link targets + school colour (for "school colour" text in the editor)
  const [targets, setTargets] = useState<LinkTargetGroup[]>([]);
  const [brand, setBrand] = useState<string | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(uploadUrl.replace(/upload$/, "link-targets"), { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { groups: LinkTargetGroup[]; brand: string | null } | null) => {
        if (!d) return;
        setTargets(d.groups ?? []);
        setBrand(d.brand);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [uploadUrl]);
  // Shared pipeline: pick -> crop -> upload (HEIC/GIF/large photos handled server-side)
  const upload = useImageUpload({
    uploadUrl,
    preset: "content",
    onUploaded: (img) => {
      const ed = editorRef.current;
      if (!ed) return;
      const chain = ed.chain().focus();
      // If an image/embed is selected, insert after it instead of replacing it
      if (ed.state.selection instanceof NodeSelection) chain.setTextSelection(ed.state.selection.to);
      chain.setImage({ src: img.url, alt: "" }).run();
    },
  });

  const editor = useEditor({
    immediatelyRender: false, // avoid SSR hydration mismatch in Next.js
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        // target is chosen per link in the dialog (null = automatic: other sites open in a new tab)
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", HTMLAttributes: { rel: "noopener noreferrer nofollow", target: null } },
      }),
      Image.configure({ inline: false }),
      TextStyle,
      Color,
      BackgroundColor,
      FontSize,
      TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right"] }),
      TableKit.configure({ table: { resizable: false } }),
      EmbedNode,
      AttachmentNode,
      Placeholder.configure({ placeholder: `${placeholder} (ใช้แถบเครื่องมือด้านบนเพื่อจัดรูปแบบ แทรกรูป หรือตาราง)` }),
    ],
    content: initial ?? "",
    editorProps: { attributes: { class: "rich-content min-h-72 px-4 py-3 focus:outline-none", "aria-label": "เนื้อหาข่าว" } },
    onUpdate: ({ editor }) => setJson(JSON.stringify(editor.getJSON())),
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // Document attachments: upload, then insert a download block
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  async function attachFile(f: File) {
    if (!editor) return;
    setFileError(null);
    if (f.size > MAX_FILE_BYTES) return setFileError("ไฟล์ใหญ่เกิน 20 MB");
    setFileBusy(true);
    const body = new FormData();
    body.append("file", f);
    const res = await fetch(uploadUrl.replace(/upload$/, "upload-file"), { method: "POST", body }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setFileBusy(false);
    if (!res?.ok || !data.key) return setFileError(data.error ?? "แนบไฟล์ไม่สำเร็จ");
    if (editor.state.selection instanceof NodeSelection) editor.commands.setTextSelection(editor.state.selection.to);
    // ask for a display name first; the block is inserted when the dialog closes
    const pending = { key: data.key, name: data.name, size: data.size, ext: data.ext };
    const isPdf = data.ext === "pdf";
    const ratio = isPdf ? await detectPdfRatio(f) : "a4";
    setDialog({ kind: "attachmentTitle", title: String(data.name).replace(/\.[^.]+$/, ""), fileName: data.name, ext: data.ext, preview: isPdf, ratio, pending });
  }

  return (
    <div className="rounded-md border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900" style={brand ? ({ "--brand": brand } as React.CSSProperties) : undefined}>
      <input type="hidden" name={name} value={json} />
      {editor && (
        <Toolbar editor={editor} onPickImage={upload.pick} uploading={upload.busy} onPickFile={() => fileInputRef.current?.click()} fileBusy={fileBusy} openDialog={setDialog} />
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_FILES}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void attachFile(f);
        }}
      />
      {fileError && <p className="border-b border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:text-red-400">{fileError}</p>}
      {upload.error && <p className="border-b border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:text-red-400">{upload.error}</p>}
      {upload.notice && !upload.error && <p className="border-b border-green-200 bg-green-50 px-3 py-1.5 text-xs text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200">✓ แทรกรูปแล้ว {upload.notice}</p>}
      {upload.ui}
      <EditorContent editor={editor} />
      {/* Portal: the dialog has its own <form>, which must not sit inside the news form */}
      {editor &&
        typeof document !== "undefined" &&
        createPortal(
          <EditorDialog editor={editor} state={dialog} onClose={() => setDialog(null)} embedCheckUrl={uploadUrl.replace(/upload$/, "embed-check")} targets={targets} />,
          document.body,
        )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------

function Toolbar({
  editor,
  onPickImage,
  uploading,
  onPickFile,
  fileBusy,
  openDialog,
}: {
  editor: Editor;
  onPickImage: () => void;
  uploading: boolean;
  onPickFile: () => void;
  fileBusy: boolean;
  openDialog: (d: DialogState) => void;
}) {
  // Re-render the toolbar when the selection's formatting changes
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      image: e.isActive("image"),
      table: e.isActive("table"),
      embed: e.isActive("embed"),
      attachment: e.isActive("attachment"),
      alignCenter: e.isActive({ textAlign: "center" }),
      alignRight: e.isActive({ textAlign: "right" }),
      color: (e.getAttributes("textStyle").color as string | undefined) ?? null,
      highlight: (e.getAttributes("textStyle").backgroundColor as string | undefined) ?? null,
      fontSize: (e.getAttributes("textStyle").fontSize as string | undefined) ?? null,
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();
  const alignLeft = !s.alignCenter && !s.alignRight;

  return (
    <div role="toolbar" aria-label="จัดรูปแบบ" className="sticky top-0 z-10 rounded-t-md border-b border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800">
      <div className="flex flex-wrap items-center gap-0.5 p-1.5">
        <Btn label="หัวข้อใหญ่" active={s.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}>H2</Btn>
        <Btn label="หัวข้อย่อย" active={s.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}>H3</Btn>
        <Sep />
        <Btn label="ตัวหนา" active={s.bold} onClick={() => chain().toggleBold().run()}><b>B</b></Btn>
        <Btn label="ตัวเอียง" active={s.italic} onClick={() => chain().toggleItalic().run()}><i>I</i></Btn>
        <Btn label="ขีดเส้นใต้" active={s.underline} onClick={() => chain().toggleUnderline().run()}><u>U</u></Btn>
        <Btn label="ขีดฆ่า" active={s.strike} onClick={() => chain().toggleStrike().run()}><s>S</s></Btn>
        <SwatchPicker
          label="สีตัวอักษร"
          colors={TEXT_COLORS}
          current={s.color}
          onPick={(v) => (v ? chain().setColor(v) : chain().unsetColor()).run()}
          icon={(c) => (
            <span className="flex flex-col items-center leading-none">
              <span className="text-sm font-bold">A</span>
              <span className="mt-0.5 h-1 w-4 rounded-sm" style={{ background: c ?? "currentColor" }} />
            </span>
          )}
          resetLabel="↺ สีปกติ"
        />
        <SwatchPicker
          label="ไฮไลต์"
          colors={HIGHLIGHT_COLORS}
          current={s.highlight}
          onPick={(v) => (v ? chain().setBackgroundColor(v) : chain().unsetBackgroundColor()).run()}
          icon={(c) => (
            <span className="rounded px-1 text-sm font-bold leading-5" style={{ background: c ?? "#fef08a", color: "#1c1917" }}>
              ab
            </span>
          )}
          resetLabel="↺ ไม่ไฮไลต์"
        />
        <FontSizePicker current={s.fontSize} onPick={(v) => (v ? chain().setFontSize(v) : chain().unsetFontSize()).run()} />
        <Sep />
        <Btn label="ชิดซ้าย" active={alignLeft} onClick={() => chain().setTextAlign("left").run()}>
          <Svg d="M4 6h16M4 10h10M4 14h16M4 18h10" />
        </Btn>
        <Btn label="จัดกึ่งกลาง" active={s.alignCenter} onClick={() => chain().setTextAlign("center").run()}>
          <Svg d="M4 6h16M7 10h10M4 14h16M7 18h10" />
        </Btn>
        <Btn label="ชิดขวา" active={s.alignRight} onClick={() => chain().setTextAlign("right").run()}>
          <Svg d="M4 6h16M10 10h10M4 14h16M10 18h10" />
        </Btn>
        <Sep />
        <Btn label="รายการจุด" active={s.bullet} onClick={() => chain().toggleBulletList().run()}>
          <Svg d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
        </Btn>
        <Btn label="รายการตัวเลข" active={s.ordered} onClick={() => chain().toggleOrderedList().run()}>
          <Svg d="M10 6h10M10 12h10M10 18h10M4 5h1v4M4 9h2M4 15.5a1 1 0 0 1 2 0c0 1-2 1.5-2 2.5h2" />
        </Btn>
        <Btn label="ข้อความอ้างอิง" active={s.quote} onClick={() => chain().toggleBlockquote().run()}>
          <Svg d="M7 7h4v4H8a3 3 0 0 0 3 3M14 7h4v4h-3a3 3 0 0 0 3 3" />
        </Btn>
        <Btn label="เส้นคั่น" onClick={() => chain().setHorizontalRule().run()}>
          <Svg d="M4 12h16" />
        </Btn>
        <Sep />
        <Btn
          label="ลิงก์"
          active={s.link}
          onClick={() => {
            const a = editor.getAttributes("link");
            openDialog({ kind: "link", href: (a.href as string) ?? "", newTab: a.target === "_blank" ? true : a.target === "_self" ? false : null });
          }}
        >
          <Svg d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
        </Btn>
        <Btn label={uploading ? "กำลังอัปโหลด…" : "อัปโหลดรูป"} disabled={uploading} onClick={onPickImage}>
          {uploading ? <span className="text-xs">…</span> : <Svg d="M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9h.01" />}
        </Btn>
        <Btn label="รูปจากลิงก์" onClick={() => openDialog({ kind: "imageUrl" })}>
          <Svg d="M4 5h16v14H4zM8 15l3-3 2 2M10 9h.01M14 15h6M17 12v6" />
        </Btn>
        <Btn label="แทรกตาราง" active={s.table} onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
          <Svg d="M4 5h16v14H4zM4 10h16M4 15h16M10 5v14M15 5v14" />
        </Btn>
        <Btn label={fileBusy ? "กำลังแนบไฟล์…" : "แนบไฟล์ (PDF, Word, Excel, PowerPoint)"} disabled={fileBusy} onClick={onPickFile}>
          {fileBusy ? <span className="text-xs">…</span> : <Svg d="m21 12-8.6 8.6a5 5 0 0 1-7-7l8.5-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L16 8" />}
        </Btn>
        <Btn label="ฝังจากลิงก์ (YouTube, Drive/PDF, Slides, Canva, Facebook, Maps)" onClick={() => openDialog({ kind: "embed" })}>
          <Svg d="M4 5h16v14H4zM10 9.5v5l4-2.5z" />
        </Btn>
        <span className="ml-auto flex">
          <Btn label="เลิกทำ" disabled={!s.canUndo} onClick={() => chain().undo().run()}>
            <Svg d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
          </Btn>
          <Btn label="ทำซ้ำ" disabled={!s.canRedo} onClick={() => chain().redo().run()}>
            <Svg d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
          </Btn>
        </span>
      </div>

      {/* Context rows: only while the cursor is in a table / on an image */}
      {s.table && (
        <div className="flex flex-wrap items-center gap-1 border-t border-zinc-200 px-2 py-1.5 text-xs dark:border-zinc-700">
          <span className="mr-1 font-medium text-zinc-500">ตาราง:</span>
          <Chip onClick={() => chain().addRowAfter().run()}>+ แถว</Chip>
          <Chip onClick={() => chain().addColumnAfter().run()}>+ คอลัมน์</Chip>
          <Chip onClick={() => chain().deleteRow().run()}>ลบแถว</Chip>
          <Chip onClick={() => chain().deleteColumn().run()}>ลบคอลัมน์</Chip>
          <Chip onClick={() => chain().toggleHeaderRow().run()}>สลับแถวหัวตาราง</Chip>
          <Chip onClick={() => chain().mergeOrSplit().run()}>รวม/แยกช่อง</Chip>
          <Chip danger onClick={() => chain().deleteTable().run()}>ลบตาราง</Chip>
        </div>
      )}
      {s.embed && (
        <div className="flex flex-wrap items-center gap-1 border-t border-zinc-200 px-2 py-1.5 text-xs dark:border-zinc-700">
          <span className="mr-1 font-medium text-zinc-500">สื่อฝัง:</span>
          <Chip
            onClick={() => {
              const a = editor.getAttributes("embed");
              openDialog({
                kind: "embedSettings",
                url: (a.url as string) ?? "",
                caption: (a.caption as string) ?? "",
                ratio: (a.ratio as EmbedRatio) ?? "auto",
                autoplay: a.autoplay === true,
                loop: a.loop === true,
              });
            }}
          >
            ขนาด / คำบรรยาย
          </Chip>
          <Chip danger onClick={() => chain().deleteSelection().run()}>ลบสื่อ</Chip>
        </div>
      )}
      {s.attachment && (
        <div className="flex flex-wrap items-center gap-1 border-t border-zinc-200 px-2 py-1.5 text-xs dark:border-zinc-700">
          <span className="mr-1 font-medium text-zinc-500">ไฟล์แนบ:</span>
          <Chip
            onClick={() => {
              const a = editor.getAttributes("attachment");
              openDialog({
                kind: "attachmentTitle",
                title: (a.title as string) ?? "",
                fileName: (a.name as string) ?? "",
                ext: (a.ext as string) ?? "",
                preview: a.preview === true,
                ratio: (a.ratio as EmbedRatio) ?? "a4",
              });
            }}
          >
            {editor.getAttributes("attachment").ext === "pdf" ? "ชื่อ / แสดงในหน้า" : "ตั้งชื่อที่แสดง"}
          </Chip>
          <Chip danger onClick={() => chain().deleteSelection().run()}>ลบไฟล์แนบ</Chip>
        </div>
      )}
      {s.image && (
        <div className="flex flex-wrap items-center gap-1 border-t border-zinc-200 px-2 py-1.5 text-xs dark:border-zinc-700">
          <span className="mr-1 font-medium text-zinc-500">รูปภาพ:</span>
          <Chip
            onClick={() => {
              const a = editor.getAttributes("image");
              openDialog({ kind: "caption", title: (a.title as string) ?? "", alt: (a.alt as string) ?? "" });
            }}
          >
            คำบรรยายรูป
          </Chip>
          <Chip danger onClick={() => chain().deleteSelection().run()}>ลบรูป</Chip>
        </div>
      )}
    </div>
  );
}

/** Closes a popover on outside click. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);
  return { open, setOpen, ref };
}

/** Colour menu (text colour / highlighter): fixed palettes only, each with a dark-mode pair on the site. */
function SwatchPicker({
  label,
  colors,
  current,
  onPick,
  icon,
  resetLabel,
}: {
  label: string;
  colors: readonly { key: string; name: string; value: string }[];
  current: string | null;
  onPick: (value: string | null) => void;
  icon: (current: string | null) => React.ReactNode;
  resetLabel: string;
}) {
  const { open, setOpen, ref } = usePopover();
  const pick = (v: string | null) => {
    onPick(v);
    setOpen(false);
  };
  return (
    <div ref={ref} className="relative">
      <Btn label={label} active={open} onClick={() => setOpen((v) => !v)}>
        {icon(current)}
      </Btn>
      {open && (
        <div role="menu" aria-label={label} className="absolute left-0 top-full z-20 mt-1 w-60 rounded-lg border border-zinc-200 bg-white p-2 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <div className="grid grid-cols-5 gap-1.5">
            {colors.map((c) => (
              <button
                key={c.key}
                type="button"
                role="menuitem"
                title={c.name}
                aria-label={c.name}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(c.value)}
                className={`relative h-8 w-8 rounded-full border-2 ${current === c.value ? "border-zinc-900 dark:border-white" : "border-zinc-200 dark:border-zinc-700"}`}
                style={{ background: c.value.startsWith("var(") ? `var(--brand, #1d4ed8)` : c.value }}
              >
                {c.key === "brand" && <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white mix-blend-difference">ร.ร.</span>}
              </button>
            ))}
          </div>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(null)} className="mt-2 w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
            {resetLabel}
          </button>
        </div>
      )}
    </div>
  );
}

function FontSizePicker({ current, onPick }: { current: string | null; onPick: (value: string | null) => void }) {
  const { open, setOpen, ref } = usePopover();
  const pick = (v: string | null) => {
    onPick(v);
    setOpen(false);
  };
  const item = (active: boolean) => `flex w-full items-center rounded-md px-2 py-1.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 ${active ? "bg-blue-50 font-semibold text-blue-800 dark:bg-blue-500/10 dark:text-blue-300" : ""}`;
  return (
    <div ref={ref} className="relative">
      <Btn label="ขนาดตัวอักษร" active={open || Boolean(current)} onClick={() => setOpen((v) => !v)}>
        <span className="text-sm font-semibold leading-none">
          ก<span className="text-[10px]">ก</span>
        </span>
      </Btn>
      {open && (
        <div role="menu" aria-label="ขนาดตัวอักษร" className="absolute left-0 top-full z-20 mt-1 w-44 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <button type="button" role="menuitem" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(null)} className={item(!current)}>
            ปกติ
          </button>
          {FONT_SIZES.map((f) => (
            <button key={f.key} type="button" role="menuitem" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(f.value)} className={item(current === f.value)} style={{ fontSize: f.value }}>
              {f.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dialogs (replace window.prompt)
// ---------------------------------------------------------------------------

function EditorDialog({ editor, state, onClose, embedCheckUrl, targets }: { editor: Editor; state: DialogState; onClose: () => void; embedCheckUrl: string; targets: LinkTargetGroup[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [embedInput, setEmbedInput] = useState("");
  const [checking, setChecking] = useState(false);
  const [driveWarned, setDriveWarned] = useState<string | null>(null);
  // link dialog: typed address (an internal page picked from the list fills it in)
  const [href, setHref] = useState("");
  const [newTab, setNewTab] = useState<boolean | null>(null);
  // embed dialog shape options
  const [ratio, setRatio] = useState<EmbedRatio>("auto");
  const [preview, setPreview] = useState(false);
  // reset the fields whenever a dialog opens (state adjusted during render, not in an effect)
  const [seen, setSeen] = useState<DialogState>(null);
  if (state !== seen) {
    setSeen(state);
    if (state?.kind === "link") {
      setHref(state.href || "");
      setNewTab(state.newTab);
    }
    if (state?.kind === "embed") setRatio("auto");
    if (state?.kind === "embedSettings") setRatio(state.ratio);
    if (state?.kind === "attachmentTitle") {
      setRatio(state.ratio);
      setPreview(state.preview);
    }
  }

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (state && !d.open) d.showModal();
    if (!state && d.open) d.close();
  }, [state]);

  const insertedRef = useRef(false);
  /** A just-uploaded file is always inserted, even if the name dialog is cancelled. */
  const insertPending = (title: string | null, opts: { preview: boolean; ratio: EmbedRatio } = state?.kind === "attachmentTitle" ? { preview: state.preview, ratio: state.ratio } : { preview: false, ratio: "a4" }) => {
    if (state?.kind !== "attachmentTitle" || !state.pending || insertedRef.current) return;
    insertedRef.current = true;
    const pdf = state.pending.ext === "pdf";
    editor
      .chain()
      .focus()
      .insertContent({ type: "attachment", attrs: { ...state.pending, title, preview: pdf && opts.preview, ratio: opts.ratio } })
      .run();
  };
  useEffect(() => {
    insertedRef.current = false;
  }, [state]);

  const done = () => {
    insertPending(null);
    setError(null);
    setEmbedInput("");
    setDriveWarned(null);
    onClose();
  };

  async function submit(form: FormData) {
    const chain = editor.chain().focus();
    if (state?.kind === "link") {
      const url = href.trim();
      if (!url || url === "https://") {
        chain.extendMarkRange("link").unsetLink().run();
        return done();
      }
      if (!/^(https?:\/\/|mailto:|tel:|\/)/i.test(url)) return setError("ลิงก์ต้องขึ้นต้นด้วย https://, mailto:, tel: หรือเลือกหน้าในเว็บจากรายการ");
      // null = automatic (other sites → new tab); store the explicit choice otherwise
      const target = newTab === null ? null : newTab ? "_blank" : "_self";
      if (editor.state.selection.empty && !editor.isActive("link")) {
        // Nothing selected: insert the link text itself (an internal page uses its name)
        const picked = targets.flatMap((g) => g.items).find((i) => i.path === url);
        const text = String(form.get("text") ?? "").trim() || picked?.label || url;
        chain.insertContent({ type: "text", text, marks: [{ type: "link", attrs: { href: url, target } }] }).run();
      } else {
        chain.extendMarkRange("link").setLink({ href: url, target }).run();
      }
      return done();
    }
    if (state?.kind === "imageUrl") {
      const src = String(form.get("src") ?? "").trim();
      if (!/^https:\/\/\S+$/i.test(src)) return setError("ลิงก์รูปต้องขึ้นต้นด้วย https://");
      const title = String(form.get("title") ?? "").trim();
      chain.setImage({ src, alt: title, title: title || undefined }).run();
      return done();
    }
    if (state?.kind === "embed") {
      const e = parseEmbed(embedInput);
      if (!e) return setError(embedHint(embedInput));
      // Drive/Docs files must be shared "anyone with the link" or visitors see a sign-in page
      if (e.driveId && driveWarned !== e.driveId) {
        setChecking(true);
        const res = await fetch(`${embedCheckUrl}?id=${encodeURIComponent(e.driveId)}`).catch(() => null);
        const data = res?.ok ? ((await res.json()) as { public: boolean | null }) : { public: null };
        setChecking(false);
        if (data.public === false) {
          setDriveWarned(e.driveId);
          return setError("ไฟล์นี้ยังไม่ได้แชร์เป็นสาธารณะ ผู้เข้าชมจะเปิดไม่ได้ — ใน Drive ตั้งค่าแชร์เป็น \"ทุกคนที่มีลิงก์\" แล้วกดบันทึกอีกครั้ง (หรือกดบันทึกเพื่อแทรกต่อ)");
        }
      }
      const caption = String(form.get("caption") ?? "").trim();
      editor
        .chain()
        .focus()
        .insertContent({ type: "embed", attrs: { url: e.url, caption: caption || null, ratio: ratio === "auto" ? null : ratio, autoplay: form.get("autoplay") === "on", loop: form.get("loop") === "on" } })
        .run();
      return done();
    }
    if (state?.kind === "embedSettings") {
      const caption = String(form.get("caption") ?? "").trim();
      editor
        .chain()
        .focus()
        .updateAttributes("embed", { caption: caption || null, ratio: ratio === "auto" ? null : ratio, autoplay: form.get("autoplay") === "on", loop: form.get("loop") === "on" })
        .run();
      return done();
    }
    if (state?.kind === "attachmentTitle") {
      const title = String(form.get("title") ?? "").trim().slice(0, 150) || null;
      const opts = { preview: state.ext === "pdf" && preview, ratio };
      if (state.pending) insertPending(title, opts);
      else editor.chain().focus().updateAttributes("attachment", { title, ...opts }).run();
      return done();
    }
    if (state?.kind === "caption") {
      const title = String(form.get("title") ?? "").trim();
      const alt = String(form.get("alt") ?? "").trim();
      chain.updateAttributes("image", { title: title || null, alt }).run();
      return done();
    }
  }

  const field = "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900";
  const showTextField = state?.kind === "link" && editor.state.selection.empty && !editor.isActive("link");

  return (
    <dialog
      ref={ref}
      onClose={done}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xl bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-black/40 dark:bg-zinc-900 dark:text-zinc-100"
    >
      {state && (
        <form
          key={JSON.stringify(state)}
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation(); // don't submit the outer news form
            submit(new FormData(e.currentTarget));
          }}
          className="flex flex-col gap-3 p-5"
        >
          <h2 className="text-lg font-semibold">
            {{ link: "ใส่ลิงก์", imageUrl: "แทรกรูปจากลิงก์", caption: "คำบรรยายรูป", embed: "ฝังจากลิงก์", embedSettings: "ขนาดและคำบรรยายสื่อฝัง", attachmentTitle: "ไฟล์แนบ" }[state.kind]}
          </h2>

          {state.kind === "link" && (
            <>
              {targets.length > 0 && (
                <label className="flex flex-col gap-1 text-sm">
                  หน้าในเว็บไซต์โรงเรียน
                  <select
                    value={targets.some((g) => g.items.some((i) => i.path === href)) ? href : ""}
                    onChange={(e) => {
                      setHref(e.target.value);
                      setError(null);
                    }}
                    className={field}
                  >
                    <option value="">— เลือกหน้า หรือพิมพ์ลิงก์ภายนอกด้านล่าง —</option>
                    {targets.map((g) => (
                      <optgroup key={g.key} label={g.label}>
                        {g.items.map((i) => (
                          <option key={i.path} value={i.path}>
                            {i.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex flex-col gap-1 text-sm">
                ที่อยู่ลิงก์
                <input
                  name="href"
                  autoFocus
                  value={href}
                  onChange={(e) => {
                    setHref(e.target.value);
                    setError(null);
                  }}
                  className={field}
                  inputMode="url"
                  placeholder="https://…"
                />
              </label>
              <fieldset className="flex flex-col gap-1 text-sm">
                <legend className="mb-1">เปิดลิงก์</legend>
                {(
                  [
                    [null, "อัตโนมัติ (เว็บอื่นเปิดแท็บใหม่ หน้าในเว็บเปิดที่เดิม)"],
                    [true, "แท็บใหม่เสมอ"],
                    [false, "แท็บเดิม"],
                  ] as const
                ).map(([v, text]) => (
                  <label key={String(v)} className="flex items-center gap-2">
                    <input type="radio" name="newTab" checked={newTab === v} onChange={() => setNewTab(v)} />
                    {text}
                  </label>
                ))}
              </fieldset>
              {showTextField && (
                <label className="flex flex-col gap-1 text-sm">
                  ข้อความที่แสดง (ไม่บังคับ)
                  <input name="text" className={field} />
                </label>
              )}
              <p className="text-xs text-zinc-500">เว้นว่างแล้วกดบันทึกเพื่อลบลิงก์ · ใช้ได้กับ https://, mailto:, tel: และหน้าในเว็บ</p>
            </>
          )}

          {state.kind === "imageUrl" && (
            <>
              <label className="flex flex-col gap-1 text-sm">
                ลิงก์รูปภาพ (https://)
                <input name="src" autoFocus required className={field} inputMode="url" placeholder="https://..." />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                คำบรรยายใต้รูป (ไม่บังคับ)
                <input name="title" className={field} />
              </label>
              <p className="text-xs text-zinc-500">รูปจากเว็บอื่นอาจหายได้ถ้าเว็บนั้นลบรูป แนะนำให้อัปโหลดรูปเข้าระบบ</p>
            </>
          )}

          {state.kind === "caption" && (
            <>
              <label className="flex flex-col gap-1 text-sm">
                คำบรรยายใต้รูป (แสดงบนเว็บ)
                <input name="title" autoFocus defaultValue={state.title} className={field} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                คำอธิบายสำหรับผู้พิการทางสายตา (alt)
                <input name="alt" defaultValue={state.alt} className={field} placeholder="เช่น นักเรียนรับรางวัลบนเวที" />
              </label>
            </>
          )}

          {state.kind === "embed" && (
            <>
              <label className="flex flex-col gap-1 text-sm">
                วางลิงก์ หรือโค้ดฝัง (iframe)
                <textarea
                  name="embed"
                  autoFocus
                  rows={3}
                  value={embedInput}
                  onChange={(e) => {
                    setEmbedInput(e.target.value);
                    setError(null);
                  }}
                  className={`${field} font-mono text-sm`}
                  placeholder="https://www.youtube.com/watch?v=… หรือ https://drive.google.com/file/d/…"
                />
              </label>
              <EmbedDetect input={embedInput} />
              <EmbedShape ratio={ratio} setRatio={setRatio} slides={Boolean(parseEmbed(embedInput)?.slides)} field={field} />
              <label className="flex flex-col gap-1 text-sm">
                คำบรรยาย (ไม่บังคับ)
                <input name="caption" className={field} />
              </label>
              <p className="text-xs text-zinc-500">
                รองรับ YouTube · PDF/รูปจาก Google Drive · Google Docs/Sheets/Slides/Forms · Canva (แชร์ → ดูเพิ่มเติม → ฝัง) · โพสต์/วิดีโอ Facebook · Google Maps
              </p>
            </>
          )}

          {state.kind === "embedSettings" && (
            <>
              <EmbedShape ratio={ratio} setRatio={setRatio} slides={Boolean(parseEmbed(state.url)?.slides)} field={field} autoplay={state.autoplay} loop={state.loop} />
              <label className="flex flex-col gap-1 text-sm">
                คำบรรยายใต้สื่อ
                <input name="caption" autoFocus defaultValue={state.caption} className={field} />
              </label>
            </>
          )}

          {state.kind === "attachmentTitle" && (
            <>
              <label className="flex flex-col gap-1 text-sm">
                ชื่อที่ผู้อ่านเห็น
                <input name="title" autoFocus defaultValue={state.title} maxLength={150} className={field} placeholder="เช่น ประกาศรับสมัครนักเรียน ปีการศึกษา 2570" />
              </label>
              <p className="text-xs text-zinc-500">ไฟล์: {state.fileName} · เว้นว่างเพื่อใช้ชื่อไฟล์เดิม · ผู้อ่านดาวน์โหลดแล้วจะได้ไฟล์ชื่อนี้</p>
              {state.ext === "pdf" && (
                <div className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-700">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={preview} onChange={(e) => setPreview(e.target.checked)} />
                    แสดงเอกสารในหน้า (ใต้เอกสารยังมีปุ่มดาวน์โหลด)
                  </label>
                  {preview && (
                    <label className="flex flex-col gap-1">
                      ขนาดหน้า{state.pending ? " (ตรวจจากไฟล์ให้แล้ว)" : ""}
                      <select value={ratio} onChange={(e) => setRatio(e.target.value as EmbedRatio)} className={field}>
                        {(["a4", "a4l", "16:9", "4:3", "1:1"] as const).map((k) => (
                          <option key={k} value={k}>
                            {EMBED_RATIOS[k].label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <p className="text-xs text-zinc-500">บนมือถือจะแสดงเฉพาะปุ่มเปิด/ดาวน์โหลด เพราะมือถือหลายรุ่นแสดง PDF ในหน้าไม่ได้</p>
                </div>
              )}
            </>
          )}

          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <div className="mt-1 flex justify-end gap-2">
            <button type="button" onClick={() => ref.current?.close()} className="rounded-md px-4 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
              ยกเลิก
            </button>
            <button disabled={checking} className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60">
              {checking ? "กำลังตรวจสอบ…" : state?.kind === "embed" ? "แทรก" : "บันทึก"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

// ---------------------------------------------------------------------------
// Small UI pieces
// ---------------------------------------------------------------------------

function Btn({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the editor selection
      onClick={onClick}
      className={`flex h-9 min-w-9 items-center justify-center rounded px-2 text-sm transition-colors disabled:opacity-30 ${
        active ? "bg-blue-700 text-white" : "hover:bg-zinc-200 dark:hover:bg-zinc-700"
      }`}
    >
      {children}
    </button>
  );
}

function Chip({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 ${
        danger ? "border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400" : "border-zinc-300 hover:bg-zinc-200 dark:border-zinc-600 dark:hover:bg-zinc-700"
      }`}
    >
      {children}
    </button>
  );
}

const Sep = () => <span aria-hidden className="mx-1 h-6 w-px bg-zinc-300 dark:bg-zinc-600" />;

function Svg({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Frame shape (+ Google Slides playback) for an embed. */
function EmbedShape({
  ratio,
  setRatio,
  slides,
  field,
  autoplay = false,
  loop = false,
}: {
  ratio: EmbedRatio;
  setRatio: (r: EmbedRatio) => void;
  slides: boolean;
  field: string;
  autoplay?: boolean;
  loop?: boolean;
}) {
  return (
    <>
      <label className="flex flex-col gap-1 text-sm">
        สัดส่วนกรอบ
        <select value={ratio} onChange={(e) => setRatio(e.target.value as EmbedRatio)} className={field}>
          {(Object.keys(EMBED_RATIOS) as EmbedRatio[]).map((k) => (
            <option key={k} value={k}>
              {EMBED_RATIOS[k].label}
            </option>
          ))}
        </select>
        <span className="text-xs text-zinc-500">PDF ขนาด A4 เลือก “A4 แนวตั้ง” จะเห็นเต็มหน้าพอดี · Canva ใช้สัดส่วนเดียวกับงานที่ออกแบบ</span>
      </label>
      {slides && (
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="autoplay" defaultChecked={autoplay} /> เล่นสไลด์อัตโนมัติ (5 วินาที/หน้า)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="loop" defaultChecked={loop} /> วนซ้ำ
          </label>
        </div>
      )}
    </>
  );
}

/** Live feedback while pasting: which provider was recognised. */
function EmbedDetect({ input }: { input: string }) {
  if (!input.trim()) return null;
  const e = parseEmbed(input);
  return e ? (
    <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">✓ พบ: {e.label}</p>
  ) : (
    <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">{embedHint(input)}</p>
  );
}
