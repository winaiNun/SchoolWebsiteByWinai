"use client";

import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { Alert, Field } from "@/components/backoffice/ui";
import { btn, input } from "@/components/backoffice/styles";
import { AppIcon } from "@/components/icons/registry";
import { slugify } from "@/core/pages/shared";
import { createPage, type PageFormState } from "./actions";

export function CreatePageForm({ schoolCode }: { schoolCode: string }) {
  const [state, action, pending] = useActionState<PageFormState, FormData>(createPage, {});
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const shownSlug = slugEdited ? slug : slugify(title);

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
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <div>
        <button disabled={pending} className={btn("primary")}>
          <AppIcon name="add" className="h-4 w-4" /> {pending ? "กำลังสร้าง…" : "สร้างแล้วไปเขียนเนื้อหา"}
        </button>
      </div>
    </form>
  );
}
