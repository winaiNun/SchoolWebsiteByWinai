"use client";

import { useMemo, useState } from "react";
import { AppIcon, ICON_GROUPS, ICONS, type IconGroup, type IconName } from "./registry";

/**
 * Icon chooser for menus, section headings and module settings.
 * Stores the icon *key* (e.g. "news") in a hidden input named `name`.
 */
export function IconPicker({ name, value, onChange }: { name?: string; value: IconName | null; onChange?: (v: IconName | null) => void }) {
  const [current, setCurrent] = useState<IconName | null>(value);
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<IconGroup | "all">("all");

  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (Object.entries(ICONS) as [IconName, (typeof ICONS)[IconName]][]).filter(
      ([key, e]) => (group === "all" || e.group === group) && (!term || key.toLowerCase().includes(term) || e.label.toLowerCase().includes(term)),
    );
  }, [q, group]);

  const choose = (v: IconName | null) => {
    setCurrent(v);
    onChange?.(v);
  };

  return (
    <div className="flex flex-col gap-2">
      {name && <input type="hidden" name={name} value={current ?? ""} />}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ค้นหาไอคอน เช่น ข่าว, ปฏิทิน, book"
          className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
        <select
          value={group}
          onChange={(e) => setGroup(e.target.value as IconGroup | "all")}
          className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          aria-label="หมวดไอคอน"
        >
          <option value="all">ทุกหมวด</option>
          {(Object.keys(ICON_GROUPS) as IconGroup[]).map((g) => (
            <option key={g} value={g}>
              {ICON_GROUPS[g]}
            </option>
          ))}
        </select>
        {current && (
          <button type="button" onClick={() => choose(null)} className="text-sm text-zinc-500 underline">
            ไม่ใช้ไอคอน
          </button>
        )}
      </div>
      <div role="listbox" aria-label="ไอคอน" className="grid max-h-64 grid-cols-6 gap-1 overflow-y-auto rounded-md border border-zinc-200 p-2 sm:grid-cols-10 dark:border-zinc-700">
        {items.map(([key, e]) => (
          <button
            key={key}
            type="button"
            role="option"
            aria-selected={current === key}
            title={`${e.label} (${key})`}
            onClick={() => choose(key)}
            className={`flex aspect-square items-center justify-center rounded-md transition-colors ${
              current === key ? "bg-blue-700 text-white" : "hover:bg-zinc-100 dark:hover:bg-zinc-800"
            }`}
          >
            <AppIcon name={key} className="h-5 w-5" />
          </button>
        ))}
        {items.length === 0 && <p className="col-span-full p-2 text-sm text-zinc-500">ไม่พบไอคอน</p>}
      </div>
    </div>
  );
}
