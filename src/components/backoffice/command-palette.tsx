"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppIcon, type IconName } from "@/components/icons/registry";
import type { ShellNavGroup } from "./app-shell";

type Hit = { id: string; title: string; detail?: string; href: string; icon: IconName; external?: boolean };
type Group = { key: string; title: string; hits: Hit[] };

export type PaletteProps = {
  /** JSON endpoint: GET ?q= → { groups: Group[] } */
  url: string;
  placeholder: string;
  groups: ShellNavGroup[];
  extraLinks?: { href: string; label: string; icon: IconName; external?: boolean }[];
};

const MIN_CHARS = 2;
const norm = (s: string) => s.toLocaleLowerCase("th").replace(/\s+/g, "");

/**
 * Ctrl+K / ⌘K command palette for the back office: jumps to any menu page instantly and searches
 * module records (news, albums, students, staff… — see src/core/modules/search.ts) on the server.
 */
export function CommandPalette({ url, placeholder, groups, extraLinks = [] }: PaletteProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState<Group[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ctrl = useRef<AbortController>(undefined);
  const [isMac, setIsMac] = useState(false);

  const show = useCallback(() => {
    setOpen(true);
    setQ("");
    setRemote([]);
    setActive(0);
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    clearTimeout(timer.current);
    ctrl.current?.abort();
  }, []);

  // global shortcuts: Ctrl/⌘+K anywhere, "/" when not typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) close();
        else show();
      } else if (e.key === "/" && !typing && !open) {
        e.preventDefault();
        show();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, show, close]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const pages = useMemo<Group[]>(() => {
    const all: Hit[] = [
      ...groups.flatMap((g) => g.items.map((it) => ({ id: it.href, title: it.label, detail: g.label || undefined, href: it.href, icon: it.icon }))),
      ...extraLinks.map((l) => ({ id: l.href, title: l.label, href: l.href, icon: l.icon, external: l.external })),
    ];
    const n = norm(q);
    const hits = n ? all.filter((h) => norm(`${h.title}${h.detail ?? ""}`).includes(n)) : all;
    return hits.length ? [{ key: "pages", title: "เมนู", hits: hits.slice(0, n ? 6 : 20) }] : [];
  }, [groups, extraLinks, q]);

  const results = useMemo(() => [...pages, ...remote], [pages, remote]);
  const flat = useMemo(() => results.flatMap((g) => g.hits), [results]);

  function onChange(value: string) {
    setQ(value);
    setActive(0);
    clearTimeout(timer.current);
    ctrl.current?.abort();
    if (value.trim().length < MIN_CHARS) {
      setRemote([]);
      setLoading(false);
      setFailed(false);
      return;
    }
    setLoading(true);
    timer.current = setTimeout(async () => {
      const c = new AbortController();
      ctrl.current = c;
      try {
        const res = await fetch(`${url}?q=${encodeURIComponent(value.trim())}`, { signal: c.signal, headers: { accept: "application/json" } });
        if (!res.ok || !res.headers.get("content-type")?.includes("json")) throw new Error(String(res.status));
        const data = (await res.json()) as { groups: Group[] };
        setRemote(data.groups);
        setFailed(false);
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setRemote([]);
        setFailed(true);
      }
      setLoading(false);
    }, 220);
  }

  function go(h: Hit | undefined) {
    if (!h) return;
    close();
    if (h.external) window.open(h.href, "_blank", "noopener");
    else router.push(h.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!flat.length) return;
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + flat.length) % flat.length;
      setActive(next);
      listRef.current?.querySelector(`[data-i="${next}"]`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(flat[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  const searching = q.trim().length >= MIN_CHARS;
  let i = -1;

  return (
    <>
      {/* trigger: search field look on wider screens, icon on phones */}
      <button
        type="button"
        onClick={show}
        className="hidden h-9 w-56 items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-400 transition-colors hover:border-zinc-300 hover:bg-white md:flex lg:w-72 dark:border-zinc-700 dark:bg-zinc-800/60 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
        aria-label="ค้นหา"
      >
        <AppIcon name="search" className="h-4 w-4" />
        <span className="flex-1 truncate text-left">ค้นหา…</span>
        <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-medium text-zinc-500 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          {isMac ? "⌘" : "Ctrl"} K
        </kbd>
      </button>
      <button type="button" onClick={show} className="rounded-full p-2 text-zinc-600 hover:bg-zinc-100 md:hidden dark:text-zinc-300 dark:hover:bg-zinc-800" aria-label="ค้นหา">
        <AppIcon name="search" className="h-5 w-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-[8vh] sm:p-6 sm:pt-[12vh]" role="dialog" aria-modal="true" aria-label="ค้นหา">
          <div className="absolute inset-0 bg-zinc-950/50 backdrop-blur-sm" onClick={close} aria-hidden />
          <div className="bo-pop relative flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-3 border-b border-zinc-100 px-4 dark:border-zinc-800">
              <AppIcon name="search" className="h-5 w-5 shrink-0 text-zinc-400" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={placeholder}
                className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-zinc-400"
                role="combobox"
                aria-expanded="true"
                aria-controls="bo-palette-list"
                aria-activedescendant={flat[active] ? `bo-hit-${active}` : undefined}
                autoComplete="off"
                spellCheck={false}
              />
              {loading && <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-zinc-300 border-t-blue-600" aria-label="กำลังค้นหา" />}
              <button type="button" onClick={close} className="rounded-md border border-zinc-200 px-1.5 py-0.5 text-[11px] text-zinc-500 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
                Esc
              </button>
            </div>

            <div ref={listRef} id="bo-palette-list" role="listbox" className="flex-1 overflow-y-auto overscroll-contain p-2">
              {results.map((g) => (
                <div key={g.key} className="mb-1">
                  <p className="px-3 pb-1 pt-2 text-[11px] font-semibold tracking-wide text-zinc-400 dark:text-zinc-500">{g.title}</p>
                  {g.hits.map((h) => {
                    i += 1;
                    const idx = i;
                    const on = idx === active;
                    return (
                      <button
                        key={`${g.key}:${h.id}`}
                        id={`bo-hit-${idx}`}
                        data-i={idx}
                        type="button"
                        role="option"
                        aria-selected={on}
                        onMouseMove={() => active !== idx && setActive(idx)}
                        onClick={() => go(h)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${on ? "bg-blue-50 text-blue-900 dark:bg-blue-500/15 dark:text-blue-100" : "text-zinc-700 dark:text-zinc-300"}`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${on ? "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"}`}
                        >
                          <AppIcon name={h.icon} className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{h.title}</span>
                          {h.detail && <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{h.detail}</span>}
                        </span>
                        {h.external ? (
                          <AppIcon name="external" className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        ) : (
                          on && <AppIcon name="next" className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}

              {flat.length === 0 && (
                <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  <AppIcon name="search" className="h-8 w-8 opacity-40" />
                  {loading ? "กำลังค้นหา…" : failed ? "ค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง" : searching ? `ไม่พบ “${q.trim()}”` : "พิมพ์อย่างน้อย 2 ตัวอักษรเพื่อค้นหาข้อมูล"}
                </div>
              )}
              {flat.length > 0 && !searching && q.trim() && <p className="px-3 py-2 text-xs text-zinc-400">พิมพ์อย่างน้อย 2 ตัวอักษรเพื่อค้นหาข้อมูลด้วย</p>}
              {failed && flat.length > 0 && <p className="px-3 py-2 text-xs text-red-600 dark:text-red-400">ค้นหาข้อมูลไม่สำเร็จ แสดงเฉพาะเมนู</p>}
            </div>

            <div className="hidden items-center gap-4 border-t border-zinc-100 px-4 py-2 text-[11px] text-zinc-400 sm:flex dark:border-zinc-800">
              <span>
                <kbd className="font-sans">↑ ↓</kbd> เลือก
              </span>
              <span>
                <kbd className="font-sans">Enter</kbd> เปิด
              </span>
              <span>
                <kbd className="font-sans">Esc</kbd> ปิด
              </span>
              <span className="ml-auto">
                กด <kbd className="font-sans">/</kbd> หรือ <kbd className="font-sans">{isMac ? "⌘" : "Ctrl"} K</kbd> เพื่อเปิดได้ทุกหน้า
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
