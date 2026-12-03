"use client";

import { useMemo, useState } from "react";
import type { LinkTargetGroup } from "@/core/site/link-targets";

type Kind = "none" | "internal" | "external";

/**
 * Where a slide's button goes: nowhere, a page/news/album inside this site (same tab),
 * or an external https:// link (new tab by default). Writes `linkUrl` + `linkNewTab` fields.
 */
export function LinkPicker({
  targets,
  value,
  onChange,
  newTab: initialNewTab,
  broken,
}: {
  targets: LinkTargetGroup[];
  value: string;
  onChange: (v: string) => void;
  newTab: boolean;
  broken: boolean;
}) {
  const [kind, setKind] = useState<Kind>(!value ? "none" : value.startsWith("/") ? "internal" : "external");
  const [q, setQ] = useState("");
  const [newTab, setNewTab] = useState(initialNewTab);
  const all = useMemo(() => targets.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label }))), [targets]);
  const current = all.find((i) => i.path === value);
  const term = q.trim().toLowerCase();

  const field = "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
  const choose = (k: Kind) => {
    setKind(k);
    onChange("");
  };

  return (
    <fieldset className="flex flex-col gap-2 text-sm">
      <legend className="mb-1">ลิงก์เมื่อกดปุ่มบนสไลด์</legend>
      <input type="hidden" name="linkUrl" value={kind === "none" ? "" : value} />
      <input type="hidden" name="linkNewTab" value={kind === "external" && !newTab ? "off" : "on"} />
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="ชนิดลิงก์">
        {(
          [
            ["none", "ไม่มีลิงก์"],
            ["internal", "หน้าในเว็บนี้"],
            ["external", "ลิงก์ภายนอก"],
          ] as const
        ).map(([k, t]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => choose(k)}
            className={`rounded-md border px-3 py-1.5 ${kind === k ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" : "border-zinc-300 dark:border-zinc-700"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {kind === "internal" && (
        <div className="flex flex-col gap-2">
          {value && (
            <p className={`rounded-md px-3 py-2 text-xs ${broken && value ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200" : "bg-zinc-100 dark:bg-zinc-800"}`}>
              เลือกแล้ว: <b>{current ? `${current.group} · ${current.label}` : value}</b>
              {broken && " — ปลายทางถูกลบหรือยังไม่เผยแพร่ กรุณาเลือกใหม่"}
            </p>
          )}
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาหน้า ข่าว หรืออัลบั้ม" className={field} aria-label="ค้นหาปลายทาง" />
          <div className="max-h-56 overflow-y-auto rounded-md border border-zinc-200 dark:border-zinc-700">
            {targets.map((g) => {
              const items = g.items.filter((i) => !term || i.label.toLowerCase().includes(term));
              if (!items.length) return null;
              return (
                <div key={g.key}>
                  <p className="sticky top-0 bg-zinc-50 px-3 py-1 text-xs font-semibold text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">{g.label}</p>
                  {items.map((i) => (
                    <button
                      key={i.path}
                      type="button"
                      onClick={() => onChange(i.path)}
                      aria-pressed={value === i.path}
                      className={`block w-full truncate px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-blue-950 ${value === i.path ? "bg-blue-100 font-medium dark:bg-blue-900" : ""}`}
                    >
                      {i.label}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-zinc-500">เปิดในแท็บเดิม · ข่าว/อัลบั้มที่ถูกลบภายหลัง หน้านี้จะแจ้งว่า “ลิงก์เสีย”</p>
        </div>
      )}

      {kind === "external" && (
        <div className="flex flex-col gap-2">
          <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://…" inputMode="url" className={field} aria-label="ลิงก์ภายนอก" />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={newTab} onChange={(e) => setNewTab(e.target.checked)} /> เปิดในแท็บใหม่
          </label>
        </div>
      )}
    </fieldset>
  );
}
