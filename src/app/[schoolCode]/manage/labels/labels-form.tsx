"use client";

import { submitWithoutReset } from "@/lib/form-submit";
import { useActionState, useMemo, useState } from "react";
import {
  ALL_HEADINGS_COLOR,
  HEADING_DESC_MAX,
  LABEL_GROUPS,
  LABEL_KEYS,
  LABELS,
  type HeadingStyle,
  type LabelGroup,
  type LabelKey,
  type LabelOverrides,
} from "@/core/site/labels";
import { mediaUrl } from "@/core/site/urls";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { IconPicker } from "@/components/icons/icon-picker";
import { ImageField } from "@/components/media/image-field";
import { saveLabels, type LabelsState } from "./actions";
import { ColorPalette } from "./color-palette";

type Entry = { group: LabelGroup; default: string; where: string; max?: number; icon?: IconName };
const entry = (k: LabelKey) => LABELS[k] as Entry;
const isHeading = (k: LabelKey) => Boolean(entry(k).icon);
/** Every stored property of a key (text + heading extras), used for reset / "changed" checks. */
const PROPS = ["", "@icon", "@color", "@style", "@desc", "@image", "@banner"] as const;

const STYLE_OPTIONS: { value: HeadingStyle; label: string; hint: string }[] = [
  { value: "icon", label: "ไอคอน", hint: "ไอคอนจากคลัง" },
  { value: "image", label: "ภาพแทนไอคอน", hint: "ภาพจัตุรัสเล็กหน้าหัวข้อ" },
  { value: "banner", label: "แบนเนอร์", hint: "ภาพกว้างด้านหลังหัวข้อ" },
];

export function LabelsForm({
  schoolCode,
  schoolName,
  brandColor,
  initial,
}: {
  schoolCode: string;
  schoolName: string;
  brandColor: string;
  initial: LabelOverrides;
}) {
  const [state, action, pending] = useActionState<LabelsState, FormData>(saveLabels, {});
  const [values, setValues] = useState<LabelOverrides>(initial);
  const [q, setQ] = useState("");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [iconOpen, setIconOpen] = useState<LabelKey | null>(null);

  const set = (k: string, v: string) => setValues((prev) => ({ ...prev, [k]: v }));
  const reset = (k: LabelKey) => setValues((prev) => ({ ...prev, ...Object.fromEntries(PROPS.map((p) => [`${k}${p}`, ""])) }));
  const isChanged = (k: LabelKey) => PROPS.some((p) => values[`${k}${p}`]);
  const preview = (t: string) => t.replaceAll("{school}", schoolName);
  const allColor = values[ALL_HEADINGS_COLOR] ?? "";
  const ownColors = LABEL_KEYS.filter((k) => values[`${k}@color`]);
  const clearOwnColors = () => setValues((prev) => ({ ...prev, ...Object.fromEntries(ownColors.map((k) => [`${k}@color`, ""])) }));

  const term = q.trim().toLowerCase();
  const filtering = Boolean(term) || onlyChanged;
  const keys = useMemo(
    () =>
      LABEL_KEYS.filter((k) => {
        if (onlyChanged && !PROPS.some((p) => values[`${k}${p}`])) return false;
        if (!term) return true;
        const e = entry(k);
        return [k, e.default, e.where, values[k] ?? "", values[`${k}@desc`] ?? ""].some((s) => s.toLowerCase().includes(term));
      }),
    [term, onlyChanged, values],
  );
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const changedCount = LABEL_KEYS.filter(isChanged).length;
  const groups = Object.keys(LABEL_GROUPS) as LabelGroup[];

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-4">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      {/* Every property is submitted; empty = default */}
      {LABEL_KEYS.flatMap((k) =>
        (isHeading(k) ? PROPS : ([""] as const)).map((p) => <input key={`${k}${p}`} type="hidden" name={`label:${k}${p}`} value={values[`${k}${p}`] ?? ""} />),
      )}
      <input type="hidden" name={`label:${ALL_HEADINGS_COLOR}`} value={allColor} />

      {/* ---- one colour for every heading ---- */}
      <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="flex items-center gap-2 font-semibold">
          <AppIcon name="art" className="h-5 w-5" /> สีหัวข้อทั้งหมด
        </h2>
        <p className="mb-3 mt-0.5 text-xs text-zinc-500">ใช้สีเดียวกันกับทุกหัวข้อหลัก · หัวข้อที่เลือกสีเองจะใช้สีของตัวเอง</p>
        <ColorPalette value={allColor} onChange={(c) => set(ALL_HEADINGS_COLOR, c)} fallbackLabel="สีธีม" fallbackColor={brandColor} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-xs text-zinc-500">ตัวอย่าง:</span>
          <span className="preview-color flex items-center gap-2 text-lg font-bold" style={{ "--c": allColor || brandColor } as React.CSSProperties}>
            <span className="flex h-8 w-8 items-center justify-center rounded-md" style={{ background: `color-mix(in srgb, ${allColor || brandColor} 14%, transparent)` }}>
              <AppIcon name="news" className="h-4 w-4" />
            </span>
            {preview(values["home.news.title"] || entry("home.news.title").default)}
          </span>
          {ownColors.length > 0 && (
            <button type="button" onClick={clearOwnColors} className="ml-auto rounded-md border border-zinc-300 px-3 py-1.5 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
              ให้ทุกหัวข้อใช้สีนี้ (ล้างสีรายหัวข้อ {ownColors.length} รายการ)
            </button>
          )}
        </div>
      </section>

      {/* ---- search / filter ---- */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-60 flex-1">
          <AppIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ค้นหาข้อความ เช่น ข่าว, เมนู"
            className="w-full rounded-md border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} className="h-4 w-4" />
          เฉพาะที่แก้แล้ว ({changedCount})
        </label>
        <button
          type="button"
          onClick={() => setOpen(open.size ? new Set() : new Set(groups))}
          className="rounded-md px-2 py-1 text-sm text-blue-700 hover:underline dark:text-blue-400"
        >
          {open.size ? "พับทั้งหมด" : "เปิดทั้งหมด"}
        </button>
      </div>

      {/* ---- groups (accordion) ---- */}
      <div className="flex flex-col gap-2">
        {groups.map((g) => {
          const groupKeys = keys.filter((k) => entry(k).group === g);
          if (groupKeys.length === 0) return null;
          const headings = groupKeys.filter(isHeading);
          const others = groupKeys.filter((k) => !isHeading(k));
          const changedHere = LABEL_KEYS.filter((k) => entry(k).group === g && isChanged(k)).length;
          const isOpen = filtering || open.has(g);
          const othersId = `${g}:others`;
          const othersOpen = filtering || open.has(othersId) || headings.length === 0;
          return (
            <section key={g} className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => toggle(g)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
              >
                <AppIcon name="chevron" className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                <span className="flex-1 font-semibold">{LABEL_GROUPS[g]}</span>
                <span className="text-xs text-zinc-500">
                  {headings.length > 0 && `หัวข้อหลัก ${headings.length} · `}ข้อความ {groupKeys.length}
                </span>
                {changedHere > 0 && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800 dark:bg-blue-950 dark:text-blue-300">แก้แล้ว {changedHere}</span>}
              </button>

              {isOpen && (
                <div className="flex flex-col gap-3 border-t border-zinc-100 p-4 dark:border-zinc-800">
                  {headings.map((k) => (
                    <HeadingCard
                      key={k}
                      k={k}
                      values={values}
                      set={set}
                      reset={() => reset(k)}
                      changed={isChanged(k)}
                      schoolCode={schoolCode}
                      brandColor={brandColor}
                      allColor={allColor}
                      preview={preview}
                      iconOpen={iconOpen === k}
                      toggleIcon={() => setIconOpen(iconOpen === k ? null : k)}
                    />
                  ))}

                  {others.length > 0 && (
                    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800">
                      {headings.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggle(othersId)}
                          aria-expanded={othersOpen}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                        >
                          <AppIcon name="chevron" className={`h-3.5 w-3.5 transition-transform ${othersOpen ? "rotate-90" : ""}`} />
                          ข้อความอื่น ๆ ({others.length})
                          <span className="text-xs text-zinc-500">ปุ่ม, ช่องค้นหา, ข้อความเมื่อไม่มีข้อมูล …</span>
                        </button>
                      )}
                      {othersOpen && (
                        <ul className="flex flex-col divide-y divide-zinc-100 px-3 dark:divide-zinc-800">
                          {others.map((k) => (
                            <li key={k} className="py-3">
                              <TextRow k={k} values={values} set={set} reset={() => reset(k)} changed={isChanged(k)} preview={preview} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
        {keys.length === 0 && <p className="text-sm text-zinc-500">{onlyChanged && !term ? "ยังไม่มีรายการที่แก้ — ทุกข้อความใช้ค่าเริ่มต้น" : "ไม่พบข้อความที่ค้นหา"}</p>}
      </div>

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-zinc-200 bg-zinc-50/95 py-3 dark:border-zinc-800 dark:bg-zinc-950/95">
        <button disabled={pending} className="rounded-md bg-blue-700 px-5 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : "บันทึกข้อความ"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}

type RowProps = {
  k: LabelKey;
  values: LabelOverrides;
  set: (k: string, v: string) => void;
  reset: () => void;
  changed: boolean;
  preview: (t: string) => string;
};

/** Text input with counter + reset, used by every label. */
function TextRow({ k, values, set, reset, changed, preview, lead }: RowProps & { lead?: React.ReactNode }) {
  const e = entry(k);
  const v = values[k] ?? "";
  const max = e.max ?? 120;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{e.where}</span>
        <code className="text-[11px] text-zinc-400">{k}</code>
      </div>
      <div className="flex items-center gap-2">
        {lead}
        <div className="relative flex-1">
          <input
            value={v}
            maxLength={max}
            onChange={(ev) => set(k, ev.target.value)}
            placeholder={preview(e.default)}
            aria-label={e.where}
            className={`w-full rounded-md border bg-white px-3 py-2 pr-14 dark:bg-zinc-900 ${v ? "border-blue-600" : "border-zinc-300 dark:border-zinc-700"}`}
          />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-zinc-400">
            {v.length}/{max}
          </span>
        </div>
        {changed && (
          <button type="button" onClick={reset} className="shrink-0 rounded-md px-2 py-2 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" title="คืนค่าเดิมทั้งหมดของรายการนี้">
            ↺ ค่าเดิม
          </button>
        )}
      </div>
      <p className="text-xs text-zinc-500">
        ค่าเริ่มต้น: “{preview(e.default)}”
        {e.default.includes("{school}") && <> · ใช้ <code>{"{school}"}</code> แทนชื่อโรงเรียนได้</>}
      </p>
    </div>
  );
}

/** Main heading: text + look (icon / picture / banner) + colour + intro text. */
function HeadingCard({
  schoolCode,
  brandColor,
  allColor,
  iconOpen,
  toggleIcon,
  ...row
}: RowProps & { schoolCode: string; brandColor: string; allColor: string; iconOpen: boolean; toggleIcon: () => void }) {
  const { k, values, set, preview } = row;
  const e = entry(k);
  const style = (values[`${k}@style`] as HeadingStyle | undefined) || "icon";
  const icon = (values[`${k}@icon`] as IconName | undefined) || e.icon || "hash";
  const ownColor = values[`${k}@color`] ?? "";
  const color = ownColor || allColor || brandColor;
  const image = values[`${k}@image`] || "";
  const banner = values[`${k}@banner`] || "";
  const desc = values[`${k}@desc`] ?? "";
  const text = preview(values[k] || e.default);
  const asImage = (key: string) => (key ? { key, url: mediaUrl(schoolCode, key) } : null);

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <TextRow
        {...row}
        lead={
          style === "icon" ? (
            <button
              type="button"
              onClick={toggleIcon}
              aria-label="เปลี่ยนไอคอนหัวข้อ"
              aria-expanded={iconOpen}
              title="เปลี่ยนไอคอน"
              className={`preview-color flex h-10 w-10 shrink-0 items-center justify-center rounded-md border ${values[`${k}@icon`] ? "border-blue-600" : "border-zinc-300 dark:border-zinc-700"}`}
              style={{ "--c": color, background: `color-mix(in srgb, ${color} 12%, transparent)` } as React.CSSProperties}
            >
              <AppIcon name={icon} className="h-5 w-5" />
            </button>
          ) : undefined
        }
      />

      {iconOpen && style === "icon" && <IconPicker value={icon} onChange={(ic) => set(`${k}@icon`, ic && ic !== e.icon ? ic : "")} />}

      {/* look */}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-xs text-zinc-500">รูปแบบหัวข้อ</legend>
        <div className="flex flex-wrap gap-2">
          {STYLE_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => set(`${k}@style`, o.value === "icon" ? "" : o.value)}
              aria-pressed={style === o.value}
              title={o.hint}
              className={`rounded-md border px-3 py-1.5 text-sm ${style === o.value ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" : "border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
        {style === "image" && (
          <ImageField
            name=""
            label="ภาพแทนไอคอน"
            hint="ครอปเป็นสี่เหลี่ยมจัตุรัส · PNG พื้นโปร่งใสได้ · ถ้าไม่ใส่ภาพจะแสดงไอคอนแทน"
            uploadUrl={`/${schoolCode}/manage/upload`}
            preset="headingIcon"
            initial={asImage(image)}
            value={asImage(image)}
            onChange={(v) => set(`${k}@image`, v?.key ?? "")}
            previewClassName="h-16 w-16 object-contain"
          />
        )}
        {style === "banner" && (
          <ImageField
            name=""
            label="ภาพแบนเนอร์"
            hint="ภาพแนวนอนกว้าง (แนะนำ 4:1) · ตัวอักษรบนแบนเนอร์เป็นสีขาว มีเงาไล่ระดับให้อ่านง่าย · ถ้าไม่ใส่ภาพจะแสดงไอคอนแทน"
            uploadUrl={`/${schoolCode}/manage/upload`}
            preset="headingBanner"
            initial={asImage(banner)}
            value={asImage(banner)}
            onChange={(v) => set(`${k}@banner`, v?.key ?? "")}
            previewClassName="aspect-[4/1] w-full max-w-md object-cover"
          />
        )}
      </fieldset>

      {style !== "banner" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-500">สีหัวข้อ:</span>
          <ColorPalette value={ownColor} onChange={(c) => set(`${k}@color`, c)} fallbackLabel={allColor ? "ตามสีหัวข้อทั้งหมด" : "สีธีม"} fallbackColor={allColor || brandColor} />
        </div>
      )}

      {/* intro text */}
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs text-zinc-500">ข้อความแนะนำใต้หัวข้อ (ไม่บังคับ)</span>
        <div className="relative">
          <textarea
            value={desc}
            maxLength={HEADING_DESC_MAX}
            rows={2}
            onChange={(ev) => set(`${k}@desc`, ev.target.value)}
            placeholder="เช่น ติดตามกิจกรรมและประกาศล่าสุดของโรงเรียน"
            className={`w-full resize-y rounded-md border bg-white px-3 py-2 pb-5 dark:bg-zinc-900 ${desc ? "border-blue-600" : "border-zinc-300 dark:border-zinc-700"}`}
          />
          <span className="pointer-events-none absolute bottom-2 right-2 text-[11px] text-zinc-400">
            {desc.length}/{HEADING_DESC_MAX}
          </span>
        </div>
      </label>

      {/* live preview */}
      <div className="rounded-md bg-zinc-50 p-3 dark:bg-zinc-950">
        <p className="mb-2 text-[11px] tracking-wide text-zinc-400">ตัวอย่าง</p>
        {style === "banner" && banner ? (
          <div className="relative isolate overflow-hidden rounded-md">
            {/* eslint-disable-next-line @next/next/no-img-element -- our own media */}
            <img src={mediaUrl(schoolCode, banner)} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/70 via-black/45 to-black/10" />
            <div className="flex min-h-24 flex-col justify-end gap-1 p-4 text-white">
              <span className="text-xl font-bold drop-shadow">{text}</span>
              {desc && <span className="whitespace-pre-line text-sm text-white/90">{desc}</span>}
            </div>
          </div>
        ) : (
          <div>
            <span className="preview-color flex items-center gap-2.5 text-xl font-bold" style={{ "--c": color } as React.CSSProperties}>
              {style === "image" && image ? (
                // eslint-disable-next-line @next/next/no-img-element -- our own media
                <img src={mediaUrl(schoolCode, image)} alt="" className="h-10 w-10 rounded-md object-contain" />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-md" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)` }}>
                  <AppIcon name={icon} className="h-5 w-5" />
                </span>
              )}
              {text}
            </span>
            {desc && <p className="mt-1.5 whitespace-pre-line text-sm opacity-75">{desc}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
