"use client";

import { useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extensions";
import type { Doc } from "@/core/content/doc";

/**
 * Rich-text editor (Tiptap, MIT packages only). Writes the document JSON into a hidden
 * input so it posts with the surrounding <form>; the server re-sanitizes it.
 */
export function RichTextEditor({ name, initial, uploadUrl }: { name: string; initial: Doc | null; uploadUrl: string }) {
  const [json, setJson] = useState(() => JSON.stringify(initial ?? { type: "doc", content: [] }));
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editor = useEditor({
    immediatelyRender: false, // avoid SSR hydration mismatch in Next.js
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", HTMLAttributes: { rel: "noopener noreferrer nofollow" } },
      }),
      Image.configure({ inline: false }),
      Placeholder.configure({ placeholder: "พิมพ์เนื้อหาข่าว… (ใช้แถบเครื่องมือด้านบนเพื่อจัดรูปแบบหรือแทรกรูป)" }),
    ],
    content: initial ?? "",
    editorProps: { attributes: { class: "rich-content min-h-72 px-4 py-3 focus:outline-none", "aria-label": "เนื้อหาข่าว" } },
    onUpdate: ({ editor }) => setJson(JSON.stringify(editor.getJSON())),
  });

  async function uploadImage(file: File) {
    if (!editor) return;
    setError(null);
    setUploading(true);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch(uploadUrl, { method: "POST", body }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setUploading(false);
    if (!res?.ok || !data.url) {
      setError(data.error ?? "อัปโหลดรูปไม่สำเร็จ");
      return;
    }
    editor.chain().focus().setImage({ src: data.url, alt: "" }).run();
  }

  return (
    <div className="overflow-hidden rounded-md border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900">
      <input type="hidden" name={name} value={json} />
      {editor && <Toolbar editor={editor} onUpload={uploadImage} uploading={uploading} onError={setError} />}
      {error && <p className="border-b border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({ editor, onUpload, uploading, onError }: { editor: Editor; onUpload: (f: File) => void; uploading: boolean; onError: (e: string | null) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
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
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  function setLink() {
    const prev = (editor.getAttributes("link").href as string | undefined) ?? "";
    const url = window.prompt("ใส่ลิงก์ (เว้นว่างเพื่อลบลิงก์)", prev || "https://");
    if (url === null) return;
    if (url.trim() === "" || url.trim() === "https://") {
      chain().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!/^(https?:\/\/|mailto:|tel:|\/)/i.test(url.trim())) {
      onError("ลิงก์ต้องขึ้นต้นด้วย https://, mailto: หรือ tel:");
      return;
    }
    onError(null);
    chain().extendMarkRange("link").setLink({ href: url.trim() }).run();
  }

  function imageFromUrl() {
    const url = window.prompt("วางลิงก์รูปภาพ (ต้องขึ้นต้นด้วย https://)");
    if (!url) return;
    if (!/^https:\/\/\S+$/i.test(url.trim())) {
      onError("ลิงก์รูปต้องขึ้นต้นด้วย https://");
      return;
    }
    onError(null);
    chain().setImage({ src: url.trim() }).run();
  }

  return (
    <div role="toolbar" aria-label="จัดรูปแบบ" className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-zinc-200 bg-zinc-50 p-1.5 dark:border-zinc-700 dark:bg-zinc-800">
      <Btn label="หัวข้อใหญ่" active={s.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}>H2</Btn>
      <Btn label="หัวข้อย่อย" active={s.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}>H3</Btn>
      <Sep />
      <Btn label="ตัวหนา" active={s.bold} onClick={() => chain().toggleBold().run()}><b>B</b></Btn>
      <Btn label="ตัวเอียง" active={s.italic} onClick={() => chain().toggleItalic().run()}><i>I</i></Btn>
      <Btn label="ขีดเส้นใต้" active={s.underline} onClick={() => chain().toggleUnderline().run()}><u>U</u></Btn>
      <Btn label="ขีดฆ่า" active={s.strike} onClick={() => chain().toggleStrike().run()}><s>S</s></Btn>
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
      <Btn label="ลิงก์" active={s.link} onClick={setLink}>
        <Svg d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
      </Btn>
      <Btn label={uploading ? "กำลังอัปโหลด…" : "อัปโหลดรูป"} disabled={uploading} onClick={() => fileRef.current?.click()}>
        {uploading ? <span className="text-xs">…</span> : <Svg d="M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9h.01" />}
      </Btn>
      <Btn label="รูปจากลิงก์" onClick={imageFromUrl}>
        <Svg d="M4 5h16v14H4zM8 15l3-3 2 2M10 9h.01M14 15h6M17 12v6" />
      </Btn>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUpload(f);
          e.target.value = "";
        }}
      />
      <span className="ml-auto flex">
        <Btn label="เลิกทำ" disabled={!s.canUndo} onClick={() => chain().undo().run()}>
          <Svg d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
        </Btn>
        <Btn label="ทำซ้ำ" disabled={!s.canRedo} onClick={() => chain().redo().run()}>
          <Svg d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
        </Btn>
      </span>
    </div>
  );
}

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

const Sep = () => <span aria-hidden className="mx-1 h-6 w-px bg-zinc-300 dark:bg-zinc-600" />;

function Svg({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
