"use client";

import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { RichTextEditor } from "@/components/rich-text-editor";
import { ImageField } from "@/components/media/image-field";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { Alert, Card } from "@/components/backoffice/ui";
import { btn, input } from "@/components/backoffice/styles";
import { PAGE_HEADERS, PAGE_LAYOUTS, slugify, type PageHeaderStyle, type PageLayout } from "@/core/pages/shared";
import type { Doc } from "@/core/content/doc";
import { savePage, type PageFormState } from "./actions";

type Props = {
  schoolCode: string;
  page: {
    id: string;
    slug: string;
    title: string;
    summary: string;
    content: Doc;
    cover: { key: string; url: string } | null;
    layout: PageLayout;
    header: PageHeaderStyle;
    showUpdated: boolean;
    toc: boolean;
    published: boolean;
  };
  /** teachers save drafts and submit for approval; only admins publish or add raw HTML */
  isAdmin: boolean;
  /** the page is linked from a dropdown / mega menu group (needed for the side menu) */
  inMenuGroup: boolean;
};

const LAYOUT_ICON: Record<PageLayout, IconName> = { standard: "document", wide: "files", full: "computer", sidebar: "menu" };

/** Layout thumbnails: grey bars show how wide the content runs. */
function LayoutThumb({ layout }: { layout: PageLayout }) {
  if (layout === "sidebar")
    return (
      <span className="flex h-10 w-full items-center gap-1.5 rounded-md bg-zinc-100 px-1.5 dark:bg-zinc-800">
        <span className="flex w-1/4 flex-col gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-1 rounded-full bg-blue-400 dark:bg-blue-500" />
          ))}
        </span>
        <span className="flex flex-1 flex-col gap-1">
          <span className="h-1.5 w-full rounded-full bg-zinc-400 dark:bg-zinc-500" />
          <span className="h-1 w-full rounded-full bg-zinc-300 dark:bg-zinc-600" />
          <span className="h-1 w-full rounded-full bg-zinc-300 dark:bg-zinc-600" />
        </span>
      </span>
    );
  const w = { standard: "w-1/2", wide: "w-3/4", full: "w-full" }[layout];
  return (
    <span className="flex h-10 w-full flex-col items-center justify-center gap-1 rounded-md bg-zinc-100 px-1.5 dark:bg-zinc-800">
      <span className={`h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 ${w}`} />
      <span className={`h-1 rounded-full bg-zinc-300 dark:bg-zinc-600 ${w}`} />
      <span className={`h-1 rounded-full bg-zinc-300 dark:bg-zinc-600 ${w}`} />
    </span>
  );
}

export function PageForm({ schoolCode, page, isAdmin, inMenuGroup }: Props) {
  const slugLocked = !isAdmin && page.published;
  const [state, action, pending] = useActionState<PageFormState, FormData>(savePage, {});
  const [slug, setSlug] = useState(page.slug);
  const [layout, setLayout] = useState<PageLayout>(page.layout);
  const [header, setHeader] = useState<PageHeaderStyle>(page.header);
  const [cover, setCover] = useState(page.cover);

  return (
    <form onSubmit={submitWithoutReset(action)} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <input type="hidden" name="pageId" value={page.id} />

      {/* main column */}
      <div className="flex min-w-0 flex-col gap-5">
        <Card bodyClassName="flex flex-col gap-4 p-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">ชื่อหน้า</span>
            <input name="title" required maxLength={200} defaultValue={page.title} className={`${input} h-12 text-lg font-semibold`} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">ที่อยู่หน้า</span>
            <span className="flex items-stretch overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-sm focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/15 dark:border-zinc-700 dark:bg-zinc-900">
              <span className="flex items-center border-r border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">/{schoolCode}/p/</span>
              <input
                name="slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                onBlur={() => setSlug((s) => slugify(s))}
                maxLength={80}
                readOnly={slugLocked}
                className="h-10 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
              />
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {slugLocked
                ? "หน้านี้เผยแพร่แล้ว — ขอให้แอดมินเปลี่ยนที่อยู่ถ้าจำเป็น"
                : `ตัวอักษรไทย/อังกฤษ ตัวเลข และขีด (-) · เปลี่ยนแล้วลิงก์เดิมที่แชร์ไว้จะเปิดไม่ได้${page.published ? " (มีผลทันทีที่บันทึก)" : ""}`}
            </span>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">คำอธิบายสั้น (ไม่บังคับ)</span>
            <textarea name="summary" rows={2} maxLength={300} defaultValue={page.summary} className={`${input} h-auto py-2`} placeholder="แสดงใต้ชื่อหน้า และใช้ตอนแชร์ลิงก์ / ผลการค้นหา Google" />
          </label>
        </Card>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">เนื้อหา</span>
          <RichTextEditor name="content" initial={page.content} uploadUrl={`/${schoolCode}/manage/upload`} placeholder="พิมพ์เนื้อหาของหน้า…" allowHtml={isAdmin} />
        </div>
      </div>

      {/* settings column */}
      <div className="flex flex-col gap-5 lg:sticky lg:top-24">
        <Card title="บันทึก / เผยแพร่" bodyClassName="flex flex-col gap-3 p-5">
          {state.error && <Alert tone="error">{state.error}</Alert>}
          {state.ok && !state.error && (
            <Alert tone="success" key={state.at}>
              {state.ok}
            </Alert>
          )}
          {isAdmin ? (
            <button name="intent" value="publish" disabled={pending} className={`${btn("primary")} w-full`}>
              <AppIcon name="globe" className="h-4 w-4" /> {page.published ? "บันทึกและเผยแพร่" : "เผยแพร่"}
            </button>
          ) : (
            <button name="intent" value="submit" disabled={pending} className={`${btn("primary")} w-full`}>
              <AppIcon name="send" className="h-4 w-4" /> บันทึกและส่งขออนุมัติ
            </button>
          )}
          <button name="intent" value="draft" disabled={pending} className={`${btn("secondary")} w-full`}>
            <AppIcon name="edit" className="h-4 w-4" /> บันทึกร่าง
          </button>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{pending ? "กำลังบันทึก…" : isAdmin
                ? "บันทึกร่าง = ผู้เข้าชมยังเห็นฉบับที่เผยแพร่ไว้ · กด “ดูตัวอย่าง” ด้านบนเพื่อดูร่างล่าสุดที่บันทึก"
                : "แอดมินโรงเรียนจะตรวจและเผยแพร่ให้ · บันทึกร่างไว้ก่อนได้ ผู้เข้าชมยังไม่เห็น"}</p>
        </Card>

        <Card title="รูปแบบหน้า" bodyClassName="flex flex-col gap-4 p-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">ความกว้างเนื้อหา</legend>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PAGE_LAYOUTS) as PageLayout[]).map((k) => (
                <label
                  key={k}
                  title={PAGE_LAYOUTS[k].hint}
                  className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-center text-xs transition-colors ${
                    layout === k ? "border-blue-500 bg-blue-50 font-semibold text-blue-800 dark:border-blue-400 dark:bg-blue-500/10 dark:text-blue-200" : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-600"
                  }`}
                >
                  <input type="radio" name="layout" value={k} checked={layout === k} onChange={() => setLayout(k)} className="sr-only" />
                  <LayoutThumb layout={k} />
                  {PAGE_LAYOUTS[k].label}
                </label>
              ))}
            </div>
            <p className="flex items-start gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <AppIcon name={LAYOUT_ICON[layout]} className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {PAGE_LAYOUTS[layout].hint}
            </p>
            {layout === "sidebar" && !inMenuGroup && (
              <Alert tone="warning">
                หน้านี้ยังไม่อยู่ในเมนูย่อย/เมก้าเมนู — เมนูข้างจะยังว่าง (แสดงเฉพาะสารบัญถ้าเปิดไว้){isAdmin ? " · เพิ่มลิงก์หน้านี้ในเมนูที่หน้า “เมนูเว็บไซต์”" : ""}
              </Alert>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">หัวหน้า</legend>
            {(Object.keys(PAGE_HEADERS) as PageHeaderStyle[]).map((k) => (
              <label key={k} className="flex cursor-pointer items-start gap-2.5 text-sm">
                <input type="radio" name="header" value={k} checked={header === k} onChange={() => setHeader(k)} className="mt-1" />
                <span>
                  <span className="font-medium">{PAGE_HEADERS[k].label}</span>
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">{PAGE_HEADERS[k].hint}</span>
                </span>
              </label>
            ))}
            {header === "banner" && !cover && <Alert tone="warning">แบบแบนเนอร์ต้องมีภาพปก — ใส่ภาพปกด้านล่าง</Alert>}
          </fieldset>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="showUpdated" defaultChecked={page.showUpdated} />
            แสดงวันที่ “อัปเดตล่าสุด”
          </label>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="checkbox" name="toc" defaultChecked={page.toc} className="mt-1" />
            <span>
              แสดงสารบัญ
              <span className="block text-xs text-zinc-500 dark:text-zinc-400">สร้างจากหัวข้อใหญ่/หัวข้อย่อยในเนื้อหา (ต้องมีอย่างน้อย 2 หัวข้อ){layout === "sidebar" ? " · แสดงในเมนูข้าง" : " · แสดงเหนือเนื้อหา"}</span>
            </span>
          </label>
        </Card>

        <Card title="ภาพปก" bodyClassName="p-5">
          <ImageField
            name="coverKey"
            label="ภาพปก (ไม่บังคับ)"
            hint="ครอบเป็น 16:9 · ใช้ตอนแชร์ลิงก์ด้วย"
            uploadUrl={`/${schoolCode}/manage/upload`}
            preset="cover"
            initial={page.cover}
            value={cover}
            onChange={setCover}
            previewClassName="aspect-video w-full object-cover"
          />
        </Card>
      </div>
    </form>
  );
}
