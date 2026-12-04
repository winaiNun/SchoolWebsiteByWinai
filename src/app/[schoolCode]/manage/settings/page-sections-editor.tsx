"use client";

import { useState } from "react";
import Link from "next/link";
import { BG_STYLES, MAX_SLIDESHOWS_PER_PAGE, PAGE_KEYS, PAGES, SECTIONS, type PageKey, type PageSections, type Section } from "@/core/site/sections";
import { SectionBgPicker } from "./section-bg-picker";

const btn = "rounded px-2 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800";

/** Ordered sections of every public page (PLAN §7.4) — writes JSON into a hidden input. */
export function PageSectionsEditor({
  schoolCode,
  initial,
  slideshows,
  modules,
  brand,
}: {
  schoolCode: string;
  /** school colour, for the background swatches and preview */
  brand: string;
  initial: PageSections;
  slideshows: { id: string; name: string }[];
  modules: Record<string, boolean>;
}) {
  const [pages, setPages] = useState(initial);
  const [tab, setTab] = useState<PageKey>("home");
  const [bgOpen, setBgOpen] = useState<string | null>(null);
  const list = pages[tab];
  const setList = (next: Section[]) => setPages({ ...pages, [tab]: next });
  const update = (i: number, patch: Partial<Section>) => setList(list.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setList(next);
  };
  const slideCount = list.filter((s) => s.type === "slideshow").length;
  const addSlideshow = () => {
    const id = `s-${Math.random().toString(36).slice(2, 10)}`;
    // new slideshow goes right under the hero on the home page, otherwise on top
    const at = tab === "home" ? Math.max(0, list.findIndex((s) => s.type === "hero") + 1) : 0;
    const next = [...list];
    next.splice(at, 0, { id, type: "slideshow", enabled: true, fullBleed: tab === "home", slideshowId: slideshows[0]?.id });
    setList(next);
  };
  const pageModule = PAGES[tab].module;

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name="pageSections" value={JSON.stringify(pages)} />
      <div role="tablist" aria-label="เลือกหน้า" className="flex flex-wrap gap-1">
        {PAGE_KEYS.map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={tab === p}
            onClick={() => setTab(p)}
            className={`rounded-full px-3 py-1 text-sm ${tab === p ? "bg-blue-700 text-white" : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"}`}
          >
            {PAGES[p].label}
          </button>
        ))}
      </div>
      {pageModule && !modules[pageModule] && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">หน้านี้ปิดอยู่ในเมนูระบบย่อย — ตั้งค่าไว้ได้ แต่ผู้เข้าชมจะยังไม่เห็น</p>
      )}

      <ul className="flex flex-col gap-1.5">
        {list.map((s, i) => {
          const def = SECTIONS[s.type];
          const off = def.module !== null && !modules[def.module];
          return (
            <li key={s.id} className="flex flex-col gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700">
              <div className="flex items-center gap-2">
                {"fixed" in def && def.fixed ? (
                  <span className="w-4" aria-hidden>
                    •
                  </span>
                ) : (
                  <input type="checkbox" checked={s.enabled} onChange={(e) => update(i, { enabled: e.target.checked })} aria-label={`แสดง ${def.label}`} />
                )}
                <span className="flex-1">
                  {def.label}
                  {off && <span className="ml-2 text-xs text-zinc-500">(ระบบย่อยปิดอยู่)</span>}
                </span>
                {"background" in def && def.background && (
                  <button
                    type="button"
                    onClick={() => setBgOpen(bgOpen === s.id ? null : s.id)}
                    aria-expanded={bgOpen === s.id}
                    className={`rounded-full border px-2.5 py-0.5 text-xs ${s.bg ? "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300" : "border-zinc-300 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"}`}
                  >
                    พื้นหลัง{s.bg ? `: ${BG_STYLES[s.bg.style].label}` : ""}
                  </button>
                )}
                {"fullBleed" in def && def.fullBleed && (
                  <label className="flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-300">
                    <input type="checkbox" checked={Boolean(s.fullBleed)} onChange={(e) => update(i, { fullBleed: e.target.checked })} />
                    เต็มขอบจอ
                  </label>
                )}
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className={btn} aria-label="เลื่อนขึ้น">
                  ↑
                </button>
                <button type="button" disabled={i === list.length - 1} onClick={() => move(i, 1)} className={btn} aria-label="เลื่อนลง">
                  ↓
                </button>
                {s.type === "slideshow" && (
                  <button type="button" onClick={() => setList(list.filter((_, j) => j !== i))} className="rounded px-2 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950" aria-label="เอาสไลด์โชว์นี้ออก">
                    ✕
                  </button>
                )}
              </div>
              {bgOpen === s.id && "background" in def && def.background && (
                <SectionBgPicker schoolCode={schoolCode} brand={brand} value={s.bg} onChange={(bg) => update(i, { bg })} />
              )}
              {s.type === "slideshow" && (
                <label className="flex items-center gap-2 pl-6 text-xs">
                  ชุดสไลด์
                  <select
                    value={s.slideshowId ?? ""}
                    onChange={(e) => update(i, { slideshowId: e.target.value || undefined })}
                    className="rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    <option value="">— เลือกชุด —</option>
                    {slideshows.map((sh) => (
                      <option key={sh.id} value={sh.id}>
                        {sh.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        {slideshows.length > 0 ? (
          <button
            type="button"
            onClick={addSlideshow}
            disabled={slideCount >= MAX_SLIDESHOWS_PER_PAGE}
            className="rounded-md border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            + เพิ่มแบนเนอร์สไลด์ในหน้านี้
          </button>
        ) : (
          <span className="text-zinc-500">ยังไม่มีชุดสไลด์</span>
        )}
        <Link href={`/${schoolCode}/manage/slideshows`} className="text-blue-700 hover:underline dark:text-blue-400">
          จัดการชุดสไลด์ →
        </Link>
      </div>
      <p className="text-xs text-zinc-500">
        หน้าละไม่เกิน {MAX_SLIDESHOWS_PER_PAGE} สไลด์โชว์ · “เต็มขอบจอ” = ภาพชิดขอบจอซ้ายขวาบนคอมพิวเตอร์ · ส่วนของระบบย่อยที่ปิดอยู่จะไม่แสดง
      </p>
    </div>
  );
}
