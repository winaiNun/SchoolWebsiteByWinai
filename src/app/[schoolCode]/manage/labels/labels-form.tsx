"use client";

import { useActionState, useMemo, useState } from "react";
import { ALL_HEADINGS_COLOR, LABEL_GROUPS, LABEL_KEYS, LABELS, type LabelGroup, type LabelKey, type LabelOverrides } from "@/core/site/labels";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { IconPicker } from "@/components/icons/icon-picker";
import { saveLabels, type LabelsState } from "./actions";
import { ColorPalette } from "./color-palette";

type Entry = { group: LabelGroup; default: string; where: string; max?: number; icon?: IconName };
const entry = (k: LabelKey) => LABELS[k] as Entry;

export function LabelsForm({ schoolCode, schoolName, brandColor, initial }: { schoolCode: string; schoolName: string; brandColor: string; initial: LabelOverrides }) {
  const [state, action, pending] = useActionState<LabelsState, FormData>(saveLabels, {});
  const [values, setValues] = useState<LabelOverrides>(initial);
  const [q, setQ] = useState("");
  const [iconOpen, setIconOpen] = useState<LabelKey | null>(null);

  const term = q.trim().toLowerCase();
  const keys = useMemo(
    () =>
      LABEL_KEYS.filter((k) => {
        if (!term) return true;
        const e = entry(k);
        return [k, e.default, e.where, values[k] ?? ""].some((s) => s.toLowerCase().includes(term));
      }),
    [term, values],
  );
  const changed = Object.keys(values).filter((k) => values[k]).length;
  const set = (k: string, v: string) => setValues((prev) => ({ ...prev, [k]: v }));
  const preview = (t: string) => t.replaceAll("{school}", schoolName);
  const allColor = values[ALL_HEADINGS_COLOR] ?? "";
  const ownColors = LABEL_KEYS.filter((k) => values[`${k}@color`]);
  const clearOwnColors = () => setValues((prev) => ({ ...prev, ...Object.fromEntries(ownColors.map((k) => [`${k}@color`, ""])) }));

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      {/* Every field is submitted; empty = default */}
      {LABEL_KEYS.flatMap((k) => [
        <input key={k} type="hidden" name={`label:${k}`} value={values[k] ?? ""} />,
        entry(k).icon ? <input key={`${k}@icon`} type="hidden" name={`label:${k}@icon`} value={values[`${k}@icon`] ?? ""} /> : null,
        entry(k).icon ? <input key={`${k}@color`} type="hidden" name={`label:${k}@color`} value={values[`${k}@color`] ?? ""} /> : null,
      ])}
      <input type="hidden" name={`label:${ALL_HEADINGS_COLOR}`} value={allColor} />

      <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="flex items-center gap-2 font-semibold">
          <AppIcon name="art" className="h-5 w-5" /> สีหัวข้อทั้งหมด
        </h2>
        <p className="mb-3 mt-0.5 text-xs text-zinc-500">ใช้สีเดียวกันกับทุกหัวข้อ (หัวข้อในหน้าแรกและหัวหน้าแต่ละหน้า) · หัวข้อที่เลือกสีเองด้านล่างจะใช้สีของตัวเอง</p>
        <ColorPalette value={allColor} onChange={(c) => set(ALL_HEADINGS_COLOR, c)} fallbackLabel="สีธีม" fallbackColor={brandColor} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-xs text-zinc-500">ตัวอย่าง:</span>
          <span className="flex items-center gap-2 text-lg font-bold" style={{ color: allColor || brandColor }}>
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
        <span className="text-sm text-zinc-500">กำหนดเองแล้ว {changed} รายการ</span>
      </div>

      {(Object.keys(LABEL_GROUPS) as LabelGroup[]).map((g) => {
        const groupKeys = keys.filter((k) => entry(k).group === g);
        if (groupKeys.length === 0) return null;
        return (
          <fieldset key={g} className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <legend className="px-1 font-semibold">{LABEL_GROUPS[g]}</legend>
            <ul className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
              {groupKeys.map((k) => {
                const e = entry(k);
                const v = values[k] ?? "";
                const icon = (values[`${k}@icon`] as IconName | undefined) || e.icon;
                const ownColor = values[`${k}@color`] ?? "";
                const shownColor = ownColor || allColor || brandColor;
                return (
                  <li key={k} className="flex flex-col gap-1.5 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-sm font-medium">{e.where}</span>
                      <code className="text-[11px] text-zinc-400">{k}</code>
                    </div>
                    <div className="flex items-center gap-2">
                      {e.icon && (
                        <button
                          type="button"
                          onClick={() => setIconOpen(iconOpen === k ? null : k)}
                          aria-label="เปลี่ยนไอคอนหัวข้อ"
                          aria-expanded={iconOpen === k}
                          title="เปลี่ยนไอคอน"
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border ${values[`${k}@icon`] ? "border-blue-600" : "border-zinc-300 dark:border-zinc-700"}`}
                          style={{ color: shownColor, background: `color-mix(in srgb, ${shownColor} 12%, transparent)` }}
                        >
                          <AppIcon name={icon ?? "hash"} className="h-5 w-5" />
                        </button>
                      )}
                      <div className="relative flex-1">
                        <input
                          value={v}
                          maxLength={e.max ?? 120}
                          onChange={(ev) => set(k, ev.target.value)}
                          placeholder={preview(e.default)}
                          aria-label={e.where}
                          className={`w-full rounded-md border bg-white px-3 py-2 pr-14 dark:bg-zinc-900 ${v ? "border-blue-600" : "border-zinc-300 dark:border-zinc-700"}`}
                        />
                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-zinc-400">
                          {v.length}/{e.max ?? 120}
                        </span>
                      </div>
                      {(v || values[`${k}@icon`] || ownColor) && (
                        <button
                          type="button"
                          onClick={() => setValues((prev) => ({ ...prev, [k]: "", [`${k}@icon`]: "", [`${k}@color`]: "" }))}
                          className="shrink-0 rounded-md px-2 py-2 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          title="คืนค่าเดิม"
                        >
                          ↺ ค่าเดิม
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500">
                      ค่าเริ่มต้น: “{preview(e.default)}”
                      {e.default.includes("{school}") && <> · ใช้ <code>{"{school}"}</code> แทนชื่อโรงเรียนได้</>}
                    </p>
                    {e.icon && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-zinc-500">สีหัวข้อ:</span>
                        <ColorPalette
                          value={ownColor}
                          onChange={(c) => set(`${k}@color`, c)}
                          fallbackLabel={allColor ? "ตามสีหัวข้อทั้งหมด" : "สีธีม"}
                          fallbackColor={allColor || brandColor}
                        />
                      </div>
                    )}
                    {iconOpen === k && (
                      <div className="mt-1">
                        <IconPicker value={icon ?? null} onChange={(ic) => set(`${k}@icon`, ic && ic !== e.icon ? ic : "")} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        );
      })}
      {keys.length === 0 && <p className="text-sm text-zinc-500">ไม่พบข้อความที่ค้นหา</p>}

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-zinc-200 bg-zinc-50/95 py-3 dark:border-zinc-800 dark:bg-zinc-950/95">
        <button disabled={pending} className="rounded-md bg-blue-700 px-5 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : "บันทึกข้อความ"}
        </button>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700">{state.ok}</p>}
      </div>
    </form>
  );
}
