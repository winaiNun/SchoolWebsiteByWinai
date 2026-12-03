"use client";

import { useState } from "react";
import { ImageField } from "@/components/media/image-field";
import type { HeaderBrand } from "@/core/site/layout";

type Img = { key: string; url: string } | null;

/** Site header: logo + name + motto, or one picture (with an optional dark-mode version). */
export function HeaderBrandField({
  schoolCode,
  schoolName,
  initialMode,
  initialImage,
  initialDark,
  brandColor,
  classic,
}: {
  schoolCode: string;
  schoolName: string;
  initialMode: HeaderBrand;
  initialImage: Img;
  initialDark: Img;
  brandColor: string;
  classic: boolean;
}) {
  const [mode, setMode] = useState<HeaderBrand>(initialMode);
  const [image, setImage] = useState<Img>(initialImage);
  const [dark, setDark] = useState<Img>(initialDark);

  // Mock header strips: light, dark (classic theme = brand-coloured header in both)
  const strip = (bg: string, img: Img, label: string) => (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] text-zinc-500">{label}</span>
      <div className="flex h-14 items-center rounded-md border border-zinc-200 px-3 dark:border-zinc-700" style={{ background: bg }}>
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element -- our media
          <img src={img.url} alt={schoolName} className="h-10 w-auto max-w-full object-contain" />
        ) : (
          <span className="text-xs text-zinc-400">ยังไม่มีภาพ</span>
        )}
      </div>
    </div>
  );

  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
      <legend className="px-1 text-sm font-medium">ส่วนหัวเว็บ (แถบเมนูด้านบน)</legend>
      <input type="hidden" name="headerImageKey" value={image?.key ?? ""} />
      <input type="hidden" name="headerImageDarkKey" value={dark?.key ?? ""} />
      <div className="flex flex-wrap gap-4 text-sm">
        {(
          [
            ["logoText", "โลโก้ + ชื่อ + คำขวัญ"],
            ["image", "ภาพเดียวแทนทั้งหมด"],
          ] as const
        ).map(([k, t]) => (
          <label key={k} className="flex items-center gap-1.5">
            <input type="radio" name="headerBrand" value={k} checked={mode === k} onChange={() => setMode(k)} /> {t}
          </label>
        ))}
      </div>
      {mode === "image" && (
        <>
          <ImageField
            name=""
            label="ภาพหัวเว็บ"
            hint="ภาพแนวนอนที่มีโลโก้ ชื่อ และคำขวัญอยู่ในภาพเดียว · PNG พื้นโปร่งใสได้ · ไม่ครอป ระบบย่อให้สูงพอดีแถบเมนู (คอม ~56px มือถือ ~44px) · ใช้เฉพาะแถบเมนู โลโก้ที่อื่นยังใช้โลโก้หลัก"
            uploadUrl={`/${schoolCode}/manage/upload`}
            preset="headerBrand"
            initial={image}
            value={image}
            onChange={setImage}
            previewClassName="h-16 w-auto max-w-full object-contain"
          />
          <ImageField
            name=""
            label="ภาพหัวเว็บสำหรับโหมดมืด (ไม่บังคับ)"
            hint="ถ้าภาพหลักเป็นตัวหนังสือสีเข้ม บนพื้นมืดจะมองไม่เห็น — ใส่ภาพที่ตัวหนังสือสีอ่อนไว้ตรงนี้ · ไม่ใส่ = ใช้ภาพหลัก"
            uploadUrl={`/${schoolCode}/manage/upload`}
            preset="headerBrand"
            initial={dark}
            value={dark}
            onChange={setDark}
            previewClassName="h-16 w-auto max-w-full rounded bg-zinc-900 object-contain"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {strip(classic ? brandColor : "#ffffff", image, "ตัวอย่าง: โหมดสว่าง")}
            {strip(classic ? brandColor : "#18181b", dark ?? image, "ตัวอย่าง: โหมดมืด")}
          </div>
          {!image && <p className="text-xs text-amber-700 dark:text-amber-400">ยังไม่ได้ใส่ภาพ — ระหว่างนี้หัวเว็บจะแสดงโลโก้ + ชื่อตามเดิม</p>}
        </>
      )}
    </fieldset>
  );
}
