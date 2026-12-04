"use client";

import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { Alert, Field } from "@/components/backoffice/ui";
import { btn, input } from "@/components/backoffice/styles";
import { AppIcon } from "@/components/icons/registry";
import { slugify } from "@/core/pages/shared";
import { PAGE_TEMPLATES, type PageTemplate } from "@/core/pages/templates";
import { createPage, type PageFormState } from "./actions";

export function CreatePageForm({ schoolCode }: { schoolCode: string }) {
  const [state, action, pending] = useActionState<PageFormState, FormData>(createPage, {});
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const shownSlug = slugEdited ? slug : slugify(title);
  const [template, setTemplate] = useState<PageTemplate>("blank");

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-4">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <Field label="ชื่อหน้า">
        <input name="title" required maxLength={200} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น ประวัติโรงเรียน, วิสัยทัศน์ พันธกิจ, รับสมัครนักเรียน" className={`${input} h-11 text-base`} />
      </Field>
      <Field label="ที่อยู่หน้า" hint="สร้างจากชื่อให้อัตโนมัติ แก้ได้ · ตัวอักษรไทย/อังกฤษ ตัวเลข และขีด (-)">
        <span className="flex items-stretch overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-sm focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/15 dark:border-zinc-700 dark:bg-zinc-900">
          <span className="flex items-center border-r border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">/{schoolCode}/p/</span>
          <input
            name="slug"
            value={shownSlug}
            onChange={(e) => {
              setSlugEdited(true);
              setSlug(e.target.value);
            }}
            onBlur={() => slugEdited && setSlug((s) => slugify(s))}
            maxLength={80}
            className="h-10 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
          />
        </span>
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">เริ่มจากแม่แบบ</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(PAGE_TEMPLATES) as PageTemplate[]).map((k) => (
            <label
              key={k}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                template === k ? "border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-500/10" : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-600"
              }`}
            >
              <input type="radio" name="template" value={k} checked={template === k} onChange={() => setTemplate(k)} className="sr-only" />
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${template === k ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"}`}>
                <AppIcon name={PAGE_TEMPLATES[k].icon} className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0">
                <span className={`block text-sm font-semibold ${template === k ? "text-blue-800 dark:text-blue-200" : ""}`}>{PAGE_TEMPLATES[k].label}</span>
                <span className="block text-xs text-zinc-500 dark:text-zinc-400">{PAGE_TEMPLATES[k].hint}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">แม่แบบเป็นแค่จุดเริ่มต้น — แก้ข้อความ ลบ หรือเพิ่มบล็อกได้ทั้งหมด</p>
      </fieldset>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <div>
        <button disabled={pending} className={btn("primary")}>
          <AppIcon name="add" className="h-4 w-4" /> {pending ? "กำลังสร้าง…" : "สร้างแล้วไปเขียนเนื้อหา"}
        </button>
      </div>
    </form>
  );
}
