"use client";

import { useActionState, useMemo, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { IconPicker } from "@/components/icons/icon-picker";
import { ImageField } from "@/components/media/image-field";
import { ConfirmButton } from "@/components/confirm-button";
import { SiteNav } from "@/components/site-nav";
import type { ThemeTexts } from "@/components/theme-toggle";
import { Alert, Badge, Card } from "@/components/backoffice/ui";
import { btn, input } from "@/components/backoffice/styles";
import { mediaUrl } from "@/core/site/urls";
import { MENU_LIMITS, resolveMenu, type MenuColumn, type MenuFeature, type MenuItem, type MenuLink, type NavMenu, type SystemPage } from "@/core/site/menu";
import type { ModuleKey } from "@/core/site/modules";
import { saveMenu, type MenuState } from "./actions";

type Options = {
  system: { key: SystemPage; label: string; available: boolean }[];
  pages: { id: string; title: string; published: boolean }[];
  paths: { label: string; items: { label: string; path: string }[] }[];
  pagesModule: boolean;
};
type Preview = {
  modules: Record<ModuleKey, boolean>;
  systemLabels: Record<SystemPage, string>;
  pages: Record<string, { slug: string; title: string }>;
  theme: string;
  brand: string;
  brandFg: string;
  themeTexts: ThemeTexts;
};

const uid = () => Math.random().toString(36).slice(2, 10);
const small = `${input} h-9`;
const iconBtn = "inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";

function move<T>(list: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

const KIND = {
  link: { label: "ลิงก์", icon: "link" as IconName, hint: "กดแล้วไปหน้านั้นเลย" },
  dropdown: { label: "เมนูย่อย", icon: "checklist" as IconName, hint: "รายการลงมาแถวเดียว" },
  mega: { label: "เมก้าเมนู", icon: "grid" as IconName, hint: "แผงกว้าง 1–4 คอลัมน์ + การ์ดเด่น" },
};

/* ---------------- target picker ---------------- */

function useTargets(options: Options, code: string) {
  return useMemo(() => {
    const titles = new Map<string, string>();
    for (const s of options.system) titles.set(`system:${s.key}`, s.label);
    for (const p of options.pages) titles.set(`page:${p.id}`, p.title);
    for (const g of options.paths) for (const it of g.items) titles.set(`path:${it.path}`, it.label);
    /** default label of a target (shown when the link's own label is empty) */
    const title = (t: string) => titles.get(t) ?? (t.startsWith("url:") ? t.slice(4).replace(/^(https?:\/\/|mailto:|tel:)/, "") : "");
    /** why a target won't show on the site, or null */
    const problem = (t: string): string | null => {
      if (!t) return "ยังไม่ได้เลือกปลายทาง";
      if (t.startsWith("system:")) return options.system.find((s) => `system:${s.key}` === t)?.available === false ? "ระบบนี้ปิดอยู่ — ลิงก์จะไม่แสดง" : null;
      if (t.startsWith("page:")) {
        if (!options.pagesModule) return "ระบบหน้าเนื้อหาปิดอยู่";
        const p = options.pages.find((x) => `page:${x.id}` === t);
        return !p ? "ไม่พบหน้านี้ (อาจถูกลบ) — ลิงก์จะไม่แสดง" : !p.published ? "หน้านี้ยังไม่เผยแพร่ — ลิงก์จะยังไม่แสดง" : null;
      }
      if (t.startsWith("path:")) return titles.has(t) ? null : "ไม่พบข่าว/อัลบั้มนี้ หรือยังไม่เผยแพร่";
      if (t.startsWith("url:")) return /^url:(https?:\/\/\S+|mailto:\S+|tel:[+\d\s-]+)$/i.test(t) ? null : "ลิงก์ต้องขึ้นต้นด้วย https:// (หรือ mailto: / tel:)";
      return "ปลายทางไม่ถูกต้อง";
    };
    return { title, problem, code };
  }, [options, code]);
}

function TargetField({ value, onChange, options, targets }: { value: string; onChange: (t: string, title: string) => void; options: Options; targets: ReturnType<typeof useTargets> }) {
  const isUrl = value.startsWith("url:");
  const known = isUrl || value === "" || targets.title(value) !== "";
  const problem = targets.problem(value);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <select
        value={isUrl ? "__url" : value}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "__url") onChange("url:https://", "");
          else onChange(v, targets.title(v));
        }}
        className={small}
        aria-label="ปลายทางของลิงก์"
      >
        <option value="">— เลือกปลายทาง —</option>
        {!known && <option value={value}>(ลิงก์เสีย)</option>}
        <optgroup label="หน้าของระบบ">
          {options.system.map((s) => (
            <option key={s.key} value={`system:${s.key}`}>
              {s.label}
              {s.available ? "" : " (ระบบปิดอยู่)"}
            </option>
          ))}
        </optgroup>
        {options.pagesModule && options.pages.length > 0 && (
          <optgroup label="หน้าเนื้อหา">
            {options.pages.map((p) => (
              <option key={p.id} value={`page:${p.id}`}>
                {p.title}
                {p.published ? "" : " (ยังไม่เผยแพร่)"}
              </option>
            ))}
          </optgroup>
        )}
        {options.paths.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.items.map((it) => (
              <option key={it.path} value={`path:${it.path}`}>
                {it.label.length > 60 ? `${it.label.slice(0, 60)}…` : it.label}
              </option>
            ))}
          </optgroup>
        ))}
        <option value="__url">ลิงก์ภายนอก (พิมพ์ URL)…</option>
      </select>
      {isUrl && <input value={value.slice(4)} onChange={(e) => onChange(`url:${e.target.value.trim()}`, "")} placeholder="https://…" inputMode="url" className={small} aria-label="URL ภายนอก" />}
      {problem && value !== "" && (
        <span className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
          <AppIcon name="alert" className="h-3.5 w-3.5 shrink-0" /> {problem}
        </span>
      )}
    </div>
  );
}

/* ---------------- one link row ---------------- */

function LinkRow({
  link,
  onChange,
  onRemove,
  onMove,
  first,
  last,
  options,
  targets,
  rich,
}: {
  link: MenuLink;
  onChange: (l: MenuLink) => void;
  onRemove: () => void;
  onMove: (d: -1 | 1) => void;
  first: boolean;
  last: boolean;
  options: Options;
  targets: ReturnType<typeof useTargets>;
  /** mega/dropdown links can have icon + description */
  rich: boolean;
}) {
  const [more, setMore] = useState(false);
  const [iconOpen, setIconOpen] = useState(false);
  const set = (p: Partial<MenuLink>) => onChange({ ...link, ...p });
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-2.5 dark:border-zinc-800 dark:bg-zinc-800/30">
      <div className="flex items-start gap-1.5">
        <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-2">
          <input value={link.label} maxLength={MENU_LIMITS.label} onChange={(e) => set({ label: e.target.value })} placeholder={targets.title(link.target) || "ชื่อลิงก์"} className={small} aria-label="ชื่อลิงก์" />
          <TargetField
            value={link.target}
            options={options}
            targets={targets}
            onChange={(t) => set({ target: t, ...(t.startsWith("url:") && link.newTab === undefined ? { newTab: true } : {}) })}
          />
        </div>
        <div className="flex shrink-0 items-center">
          <button type="button" className={iconBtn} onClick={() => setMore((v) => !v)} aria-expanded={more} title="ตัวเลือกเพิ่มเติม">
            <AppIcon name="settings" className="h-4 w-4" />
          </button>
          <button type="button" className={iconBtn} onClick={() => onMove(-1)} disabled={first} title="เลื่อนขึ้น">
            <AppIcon name="chevron" className="h-4 w-4 -rotate-90" />
          </button>
          <button type="button" className={iconBtn} onClick={() => onMove(1)} disabled={last} title="เลื่อนลง">
            <AppIcon name="chevron" className="h-4 w-4 rotate-90" />
          </button>
          <button type="button" className={`${iconBtn} hover:!text-red-600`} onClick={onRemove} title="ลบลิงก์">
            <AppIcon name="delete" className="h-4 w-4" />
          </button>
        </div>
      </div>
      {more && (
        <div className="mt-2.5 flex flex-col gap-2.5 border-t border-zinc-200 pt-2.5 text-sm dark:border-zinc-700">
          {rich && (
            <>
              <input value={link.description ?? ""} maxLength={MENU_LIMITS.description} onChange={(e) => set({ description: e.target.value || undefined })} placeholder="คำอธิบายสั้นใต้ชื่อ (ไม่บังคับ)" className={small} aria-label="คำอธิบาย" />
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setIconOpen((v) => !v)} className={btn("secondary", "sm")}>
                  {link.icon ? <AppIcon name={link.icon} className="h-4 w-4" /> : <AppIcon name="sparkles" className="h-4 w-4" />} {link.icon ? "เปลี่ยนไอคอน" : "ใส่ไอคอน"}
                </button>
                {link.icon && (
                  <button type="button" onClick={() => set({ icon: undefined })} className={btn("ghost", "sm")}>
                    ไม่ใช้ไอคอน
                  </button>
                )}
              </div>
              {iconOpen && (
                <IconPicker
                  value={link.icon ?? null}
                  onChange={(ic) => {
                    set({ icon: ic ?? undefined });
                    setIconOpen(false);
                  }}
                />
              )}
            </>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={link.newTab ?? link.target.startsWith("url:")} onChange={(e) => set({ newTab: e.target.checked })} /> เปิดในแท็บใหม่
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={Boolean(link.footer)} onChange={(e) => set({ footer: e.target.checked || undefined })} /> แสดงในเมนูท้ายเว็บ
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

function LinksEditor({ links, onChange, max, options, targets, rich }: { links: MenuLink[]; onChange: (l: MenuLink[]) => void; max: number; options: Options; targets: ReturnType<typeof useTargets>; rich: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {links.map((l, i) => (
        <LinkRow
          key={l.id}
          link={l}
          rich={rich}
          options={options}
          targets={targets}
          first={i === 0}
          last={i === links.length - 1}
          onChange={(nl) => onChange(links.map((x) => (x.id === l.id ? nl : x)))}
          onRemove={() => onChange(links.filter((x) => x.id !== l.id))}
          onMove={(d) => onChange(move(links, i, d))}
        />
      ))}
      <button type="button" disabled={links.length >= max} onClick={() => onChange([...links, { id: uid(), label: "", target: "" }])} className={`${btn("ghost", "sm")} self-start`}>
        <AppIcon name="add" className="h-4 w-4" /> เพิ่มลิงก์ {links.length >= max ? `(ครบ ${max})` : ""}
      </button>
    </div>
  );
}

/* ---------------- mega: feature card ---------------- */

function FeatureEditor({ feature, onChange, code, options, targets }: { feature: MenuFeature | undefined; onChange: (f: MenuFeature | undefined) => void; code: string; options: Options; targets: ReturnType<typeof useTargets> }) {
  if (!feature)
    return (
      <button type="button" onClick={() => onChange({ title: "", target: "" })} className={`${btn("secondary", "sm")} self-start`}>
        <AppIcon name="star" className="h-4 w-4" /> เพิ่มการ์ดเด่น (ภาพ + ปุ่ม ด้านขวาของแผง)
      </button>
    );
  const set = (p: Partial<MenuFeature>) => onChange({ ...feature, ...p });
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-900/60 dark:bg-amber-950/20">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <AppIcon name="star" className="h-4 w-4 text-amber-600 dark:text-amber-400" /> การ์ดเด่น
        </p>
        <button type="button" onClick={() => onChange(undefined)} className={btn("ghost", "sm")}>
          เอาออก
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="flex flex-col gap-2">
          <input value={feature.title} maxLength={MENU_LIMITS.label} onChange={(e) => set({ title: e.target.value })} placeholder="หัวข้อ เช่น รับสมัครนักเรียน 2570" className={small} aria-label="หัวข้อการ์ด" />
          <textarea value={feature.text ?? ""} maxLength={MENU_LIMITS.featureText} onChange={(e) => set({ text: e.target.value || undefined })} rows={2} placeholder="ข้อความสั้น (ไม่บังคับ)" className={`${input} h-auto py-2`} aria-label="ข้อความการ์ด" />
          <div className="grid gap-2 sm:grid-cols-2">
            <input value={feature.button ?? ""} maxLength={MENU_LIMITS.label} onChange={(e) => set({ button: e.target.value || undefined })} placeholder="ข้อความปุ่ม เช่น สมัครเลย" className={small} aria-label="ข้อความปุ่ม" />
            <TargetField value={feature.target} options={options} targets={targets} onChange={(t) => set({ target: t, ...(t.startsWith("url:") ? { newTab: true } : {}) })} />
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={feature.newTab ?? feature.target.startsWith("url:")} onChange={(e) => set({ newTab: e.target.checked })} /> เปิดในแท็บใหม่
          </label>
        </div>
        <ImageField
          name="feature-image"
          label="ภาพ (ไม่บังคับ)"
          hint="16:9"
          uploadUrl={`/${code}/manage/upload`}
          preset="cover"
          initial={null}
          value={feature.imageKey ? { key: feature.imageKey, url: mediaUrl(code, feature.imageKey) } : null}
          onChange={(v) => set({ imageKey: v?.key })}
          previewClassName="aspect-video w-full object-cover"
        />
      </div>
    </div>
  );
}

/* ---------------- one top-level item ---------------- */

function ItemCard({
  item,
  onChange,
  onRemove,
  onMove,
  first,
  last,
  code,
  options,
  targets,
}: {
  item: MenuItem;
  onChange: (i: MenuItem) => void;
  onRemove: () => void;
  onMove: (d: -1 | 1) => void;
  first: boolean;
  last: boolean;
  code: string;
  options: Options;
  targets: ReturnType<typeof useTargets>;
}) {
  const [open, setOpen] = useState(item.kind !== "link");
  const placeholder = item.kind === "link" ? targets.title(item.target) || "ชื่อเมนู" : "ชื่อเมนู เช่น เกี่ยวกับโรงเรียน";
  const changeKind = (kind: MenuItem["kind"]) => {
    if (kind === item.kind) return;
    const label = item.label || (item.kind === "link" ? targets.title(item.target) : "");
    const carried: MenuLink[] = item.kind === "link" ? (item.target ? [{ id: uid(), label: item.label, target: item.target, newTab: item.newTab }] : []) : item.kind === "dropdown" ? item.links : item.columns.flatMap((c) => c.links);
    if (kind === "link") {
      const l = carried[0];
      onChange({ id: item.id, kind: "link", label: item.label, icon: item.icon, target: l?.target ?? "", newTab: l?.newTab });
    } else if (kind === "dropdown") onChange({ id: item.id, kind: "dropdown", label, icon: item.icon, links: carried.slice(0, MENU_LIMITS.links) });
    else onChange({ id: item.id, kind: "mega", label, icon: item.icon, columns: [{ id: uid(), links: carried.slice(0, MENU_LIMITS.columnLinks) }] });
    setOpen(true);
  };
  const problems =
    item.kind === "link"
      ? targets.problem(item.target)
      : (item.kind === "dropdown" ? item.links : item.columns.flatMap((c) => c.links)).some((l) => targets.problem(l.target))
        ? "มีลิงก์ที่จะไม่แสดง"
        : null;

  return (
    <Card bodyClassName="p-0">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:flex-nowrap">
        <div className="flex shrink-0 flex-col">
          <button type="button" className={`${iconBtn} h-6`} onClick={() => onMove(-1)} disabled={first} title="เลื่อนขึ้น">
            <AppIcon name="chevron" className="h-4 w-4 -rotate-90" />
          </button>
          <button type="button" className={`${iconBtn} h-6`} onClick={() => onMove(1)} disabled={last} title="เลื่อนลง">
            <AppIcon name="chevron" className="h-4 w-4 rotate-90" />
          </button>
        </div>
        <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 sm:flex dark:bg-blue-500/10 dark:text-blue-300" title={KIND[item.kind].label}>
          <AppIcon name={KIND[item.kind].icon} className="h-[18px] w-[18px]" />
        </span>
        <input value={item.label} maxLength={MENU_LIMITS.label} onChange={(e) => onChange({ ...item, label: e.target.value })} placeholder={placeholder} className={`${small} min-w-40 flex-1 font-medium`} aria-label="ชื่อเมนู" />
        <select value={item.kind} onChange={(e) => changeKind(e.target.value as MenuItem["kind"])} className={`${small} w-auto`} aria-label="ชนิดเมนู">
          {(Object.keys(KIND) as MenuItem["kind"][]).map((k) => (
            <option key={k} value={k}>
              {KIND[k].label}
            </option>
          ))}
        </select>
        {problems && (
          <span title={problems}>
            <Badge tone="amber">
              <AppIcon name="alert" className="h-3.5 w-3.5" /> <span className="hidden md:inline">{problems}</span>
            </Badge>
          </span>
        )}
        <button type="button" className={iconBtn} onClick={() => setOpen((v) => !v)} aria-expanded={open} title={open ? "ย่อ" : "ขยาย"}>
          <AppIcon name="chevron" className={`h-4 w-4 transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
        </button>
        <button type="button" className={`${iconBtn} hover:!text-red-600`} onClick={onRemove} title="ลบเมนูนี้">
          <AppIcon name="delete" className="h-4 w-4" />
        </button>
      </div>

      {open && (
        <div className="flex flex-col gap-3 border-t border-zinc-100 p-3 sm:p-4 dark:border-zinc-800">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{KIND[item.kind].hint}</p>
          {item.kind === "link" && (
            <div className="flex flex-col gap-2">
              <TargetField value={item.target} options={options} targets={targets} onChange={(t) => onChange({ ...item, target: t, ...(t.startsWith("url:") && item.newTab === undefined ? { newTab: true } : {}) })} />
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={item.newTab ?? item.target.startsWith("url:")} onChange={(e) => onChange({ ...item, newTab: e.target.checked })} /> เปิดในแท็บใหม่
                </label>
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={Boolean(item.footer)} onChange={(e) => onChange({ ...item, footer: e.target.checked || undefined })} /> แสดงในเมนูท้ายเว็บ
                </label>
              </div>
            </div>
          )}
          {item.kind === "dropdown" && <LinksEditor links={item.links} onChange={(links) => onChange({ ...item, links })} max={MENU_LIMITS.links} options={options} targets={targets} rich />}
          {item.kind === "mega" && (
            <>
              <div className={`grid gap-3 ${item.columns.length > 1 ? "xl:grid-cols-2" : ""}`}>
                {item.columns.map((c, ci) => {
                  const setCol = (p: Partial<MenuColumn>) => onChange({ ...item, columns: item.columns.map((x) => (x.id === c.id ? { ...x, ...p } : x)) });
                  return (
                    <div key={c.id} className="flex flex-col gap-2 rounded-xl border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
                      <div className="flex items-center gap-1.5">
                        <span className="shrink-0 text-xs font-semibold text-zinc-400">คอลัมน์ {ci + 1}</span>
                        <input value={c.title ?? ""} maxLength={MENU_LIMITS.label} onChange={(e) => setCol({ title: e.target.value || undefined })} placeholder="หัวคอลัมน์ (ไม่บังคับ)" className={`${small} flex-1`} aria-label="หัวคอลัมน์" />
                        <button type="button" className={iconBtn} disabled={ci === 0} onClick={() => onChange({ ...item, columns: move(item.columns, ci, -1) })} title="เลื่อนไปซ้าย">
                          <AppIcon name="chevron" className="h-4 w-4 rotate-180" />
                        </button>
                        <button type="button" className={iconBtn} disabled={ci === item.columns.length - 1} onClick={() => onChange({ ...item, columns: move(item.columns, ci, 1) })} title="เลื่อนไปขวา">
                          <AppIcon name="chevron" className="h-4 w-4" />
                        </button>
                        <button type="button" className={`${iconBtn} hover:!text-red-600`} onClick={() => onChange({ ...item, columns: item.columns.filter((x) => x.id !== c.id) })} title="ลบคอลัมน์">
                          <AppIcon name="delete" className="h-4 w-4" />
                        </button>
                      </div>
                      <LinksEditor links={c.links} onChange={(links) => setCol({ links })} max={MENU_LIMITS.columnLinks} options={options} targets={targets} rich />
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={item.columns.length >= MENU_LIMITS.columns}
                onClick={() => onChange({ ...item, columns: [...item.columns, { id: uid(), links: [] }] })}
                className={`${btn("secondary", "sm")} self-start`}
              >
                <AppIcon name="add" className="h-4 w-4" /> เพิ่มคอลัมน์ ({item.columns.length}/{MENU_LIMITS.columns})
              </button>
              <FeatureEditor feature={item.feature} onChange={(feature) => onChange({ ...item, feature })} code={code} options={options} targets={targets} />
            </>
          )}
        </div>
      )}
    </Card>
  );
}

/* ---------------- editor ---------------- */

export function MenuEditor({ schoolCode, schoolName, initial, custom, options, preview }: { schoolCode: string; schoolName: string; initial: NavMenu; custom: boolean; options: Options; preview: Preview }) {
  const [state, action, pending] = useActionState<MenuState, FormData>(saveMenu, {});
  const [items, setItems] = useState<MenuItem[]>(initial.items);
  const [saved, setSaved] = useState(() => JSON.stringify(initial.items));
  const [lastAt, setLastAt] = useState<number | undefined>(undefined);
  const targets = useTargets(options, schoolCode);
  const json = JSON.stringify({ v: 1, items });
  const dirty = JSON.stringify(items) !== saved;
  // after a successful save, the current list becomes the saved baseline (state change during render, React-approved pattern)
  if (state.ok && state.at !== lastAt) {
    setLastAt(state.at);
    setSaved(JSON.stringify(items));
  }

  const entries = useMemo(
    () => resolveMenu({ v: 1, items }, { code: schoolCode, modules: preview.modules, systemLabels: preview.systemLabels, pages: preview.pages, mediaUrl: (k) => mediaUrl(schoolCode, k) }),
    [items, schoolCode, preview],
  );
  const add = (kind: MenuItem["kind"]) =>
    setItems((list) => [
      ...list,
      kind === "link" ? { id: uid(), kind, label: "", target: "" } : kind === "dropdown" ? { id: uid(), kind, label: "", links: [] } : { id: uid(), kind, label: "", columns: [{ id: uid(), links: [] }] },
    ]);

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-5">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <input type="hidden" name="menu" value={json} />

      {/* live preview — the same component the site uses */}
      <Card
        title="ตัวอย่างเมนู"
        description="ชี้หรือคลิกเมนูย่อย/เมก้าเมนูเพื่อดูแผง · จอเล็กจะแสดงแบบมือถือ (ปุ่ม ☰)"
        actions={dirty ? <Badge tone="amber">ยังไม่ได้บันทึก</Badge> : custom || state.ok ? <Badge tone="green">ตรงกับหน้าเว็บ</Badge> : <Badge tone="gray">เมนูเริ่มต้น</Badge>}
        bodyClassName="p-0"
      >
        <div
          className={`site theme-${preview.theme} min-h-[22rem] overflow-visible rounded-b-2xl bg-zinc-100 dark:bg-zinc-950`}
          style={{ "--brand": preview.brand, "--brand-fg": preview.brandFg } as React.CSSProperties}
          onClickCapture={(e) => {
            if ((e.target as Element).closest("a")) e.preventDefault(); // preview: links don't navigate
          }}
        >
          <header className={`site-header relative ${preview.theme === "classic" ? "is-brand" : ""}`}>
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1 truncate font-bold">{schoolName}</span>
              <SiteNav entries={entries} homeHref={`/${schoolCode}`} loginHref="#" loginLabel="เข้าสู่ระบบ" theme={preview.theme} themeTexts={preview.themeTexts} preview />
            </div>
          </header>
        </div>
      </Card>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex flex-col gap-3">
          {items.map((it, i) => (
            <ItemCard
              key={it.id}
              item={it}
              code={schoolCode}
              options={options}
              targets={targets}
              first={i === 0}
              last={i === items.length - 1}
              onChange={(n) => setItems((list) => list.map((x) => (x.id === it.id ? n : x)))}
              onRemove={() => setItems((list) => list.filter((x) => x.id !== it.id))}
              onMove={(d) => setItems((list) => move(list, i, d))}
            />
          ))}
          <div className="flex flex-wrap gap-2">
            {(Object.keys(KIND) as MenuItem["kind"][]).map((k) => (
              <button key={k} type="button" disabled={items.length >= MENU_LIMITS.items} onClick={() => add(k)} className={btn("secondary", "sm")}>
                <AppIcon name="add" className="h-4 w-4" /> {KIND[k].label}
              </button>
            ))}
            {items.length >= MENU_LIMITS.items && <span className="self-center text-xs text-zinc-500">เมนูบนสุดได้ไม่เกิน {MENU_LIMITS.items} รายการ (หัวเว็บจะล้น)</span>}
          </div>
        </div>

        <div className="flex flex-col gap-4 xl:sticky xl:top-24">
          <Card title="บันทึก" bodyClassName="flex flex-col gap-3 p-5">
            {state.error && <Alert tone="error">{state.error}</Alert>}
            {state.ok && !state.error && !dirty && <Alert tone="success">{state.ok}</Alert>}
            <button disabled={pending} className={`${btn("primary")} w-full`}>
              <AppIcon name="approved" className="h-4 w-4" /> {pending ? "กำลังบันทึก…" : "บันทึกเมนู"}
            </button>
            {custom && (
              <ConfirmButton
                name="intent"
                value="reset"
                message="คืนค่าเมนูเริ่มต้น?"
                detail="เมนูที่จัดไว้ทั้งหมดจะถูกแทนด้วยเมนูเริ่มต้นของระบบ (หน้าแรก ข่าวสาร แกลเลอรี …)"
                confirmText="คืนค่าเริ่มต้น"
                tone="warning"
                className={`${btn("ghost", "sm")} w-full`}
              >
                คืนค่าเมนูเริ่มต้น
              </ConfirmButton>
            )}
          </Card>
          <Card title="เคล็ดลับ" bodyClassName="flex flex-col gap-2 p-5 text-sm text-zinc-600 dark:text-zinc-400">
            <p>• ปล่อยชื่อว่างไว้ = ใช้ชื่อของหน้านั้น (ชื่อหน้าระบบแก้ได้ที่ “ข้อความและสีหัวข้อ”)</p>
            <p>• เมนูบนสุดไม่ควรเกิน 6–7 รายการ จัดที่เหลือเป็นเมนูย่อยหรือเมก้าเมนู</p>
            <p>• ลิงก์ไปหน้าที่ยังไม่เผยแพร่จะซ่อนไว้ก่อน แล้วแสดงเองเมื่อเผยแพร่</p>
            <p>• กด ⚙ ที่ลิงก์เพื่อใส่ไอคอน คำอธิบาย แท็บใหม่ และท้ายเว็บ</p>
          </Card>
        </div>
      </div>
    </form>
  );
}
