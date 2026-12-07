"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitWithoutReset } from "@/lib/form-submit";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { ImageField } from "@/components/media/image-field";
import { ContentBlockRenderer } from "@/components/blocks/content-block-renderer";
import {
  ANIMATED_TEXT_EFFECTS,
  ANIMATED_TEXT_FONTS,
  ANIMATED_TEXT_SIZES,
  BLOCK_KIND_KEYS,
  BLOCK_KINDS,
  extractYouTubeId,
  IMAGE_LINK_STYLES,
  PROMO_BUTTON_STYLES,
  YOUTUBE_STYLES,
  type AnimatedTextConfig,
  type AnimatedTextFont,
  type AnimatedTextSize,
  type BlockKind,
  type ContentBlockView,
  type ImageLinkEntry,
  type ImageLinksConfig,
  type PromoButtonEntry,
  type PromoButtonsConfig,
  type YouTubeGridConfig,
  type YouTubeVideoEntry,
} from "@/core/blocks/meta";
import {
  deleteCentralBlockAction,
  saveCentralBlockAction,
  toggleCentralBlockAction,
  type CentralBlockState,
} from "./actions";

export type CentralBlockRow = ContentBlockView & {
  category: string;
  description: string;
  published: boolean;
};

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

const KIND_ICON: Record<BlockKind, IconName> = {
  IMAGE_LINKS: "gallery",
  PROMO_BUTTONS: "announcement",
  ANIMATED_TEXT: "sparkles",
  YOUTUBE_GRID: "video",
};

const KIND_THEME: Record<BlockKind, { card: string; orb: string; icon: string; pill: string; listIcon: string }> = {
  IMAGE_LINKS: {
    card: "border-sky-200/80 bg-gradient-to-br from-sky-50/95 via-blue-50/70 to-indigo-50/80 hover:border-sky-400/80 dark:border-sky-800/50 dark:from-sky-950/45 dark:via-blue-950/30 dark:to-indigo-950/35",
    orb: "bg-sky-400/20",
    icon: "bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm",
    pill: "bg-white/80 text-sky-700 ring-1 ring-sky-200/80 group-hover:bg-sky-600 group-hover:text-white dark:bg-sky-950/70 dark:text-sky-300",
    listIcon: "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  },
  PROMO_BUTTONS: {
    card: "border-amber-200/80 bg-gradient-to-br from-amber-50/95 via-orange-50/70 to-rose-50/65 hover:border-amber-400/80 dark:border-amber-800/50 dark:from-amber-950/45 dark:via-orange-950/30 dark:to-rose-950/30",
    orb: "bg-amber-400/20",
    icon: "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm",
    pill: "bg-white/80 text-amber-800 ring-1 ring-amber-200/80 group-hover:bg-amber-600 group-hover:text-white dark:bg-amber-950/70 dark:text-amber-300",
    listIcon: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  },
  ANIMATED_TEXT: {
    card: "border-violet-200/80 bg-gradient-to-br from-violet-50/95 via-purple-50/70 to-fuchsia-50/75 hover:border-violet-400/80 dark:border-violet-800/50 dark:from-violet-950/45 dark:via-purple-950/30 dark:to-fuchsia-950/30",
    orb: "bg-violet-400/20",
    icon: "bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-sm",
    pill: "bg-white/80 text-violet-700 ring-1 ring-violet-200/80 group-hover:bg-violet-600 group-hover:text-white dark:bg-violet-950/70 dark:text-violet-300",
    listIcon: "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
  },
  YOUTUBE_GRID: {
    card: "border-rose-200/80 bg-gradient-to-br from-rose-50/95 via-red-50/65 to-pink-50/75 hover:border-rose-400/80 dark:border-rose-800/50 dark:from-rose-950/45 dark:via-red-950/30 dark:to-pink-950/30",
    orb: "bg-rose-400/20",
    icon: "bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-sm",
    pill: "bg-white/80 text-rose-700 ring-1 ring-rose-200/80 group-hover:bg-rose-600 group-hover:text-white dark:bg-rose-950/70 dark:text-rose-300",
    listIcon: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  },
};

const PROMO_ICONS: { key: IconName; label: string }[] = [
  { key: "sparkles", label: "ไฮไลต์" },
  { key: "announcement", label: "ประกาศ" },
  { key: "graduation", label: "การศึกษา" },
  { key: "document", label: "เอกสาร/คำสั่ง" },
  { key: "download", label: "ดาวน์โหลด" },
  { key: "ita", label: "ITA/ประเมิน" },
  { key: "book", label: "หนังสือ/สื่อ" },
  { key: "video", label: "วิดีโอ" },
  { key: "globe", label: "เว็บไซต์" },
  { key: "trophy", label: "รางวัล" },
];

function defaultStyle(kind: BlockKind): string {
  if (kind === "IMAGE_LINKS") return "bento";
  if (kind === "PROMO_BUTTONS") return "shimmer";
  if (kind === "ANIMATED_TEXT") return "shimmer";
  return "cinema";
}

function defaultConfig(kind: BlockKind): ContentBlockView["config"] {
  if (kind === "IMAGE_LINKS") {
    return {
      heading: "โครงการและบริการสำคัญจากส่วนกลาง",
      subheading: "",
      cols: 3,
      items: [
        {
          id: "cimg-1",
          imageKey: "/landing/network-campus.jpg",
          imageUrl: "/landing/network-campus.jpg",
          title: "คลังสื่อการเรียนรู้ออนไลน์ สพฐ.",
          subtitle: "สื่อการเรียนรู้คุณภาพสำหรับครูและนักเรียนทั่วประเทศ",
          badge: "ส่วนกลาง",
          url: "https://www.obec.go.th",
          openNewTab: true,
        },
      ],
    } satisfies ImageLinksConfig;
  }
  if (kind === "PROMO_BUTTONS") {
    return {
      heading: "ช่องทางบริการกลาง สพฐ.",
      subheading: "",
      cols: 3,
      items: [
        {
          id: "cbtn-1",
          title: "ระบบสารสนเทศ สพฐ.",
          subtitle: "เชื่อมโยงบริการดิจิทัลสำหรับสถานศึกษา",
          badge: "บริการกลาง",
          url: "https://www.obec.go.th",
          iconName: "globe",
          color: "#1d4ed8",
          openNewTab: true,
        },
      ],
    } satisfies PromoButtonsConfig;
  }
  if (kind === "ANIMATED_TEXT") {
    return {
      text: "เรียนดี มีความสุข ก้าวทันเทคโนโลยีเพื่ออนาคต",
      subtext: "นโยบายขับเคลื่อนการศึกษาไทยสู่ยุคดิจิทัล",
      badge: "ข้อความรณรงค์กลาง",
      font: "chonburi",
      size: "lg",
      align: "center",
      colorFrom: "#1d4ed8",
      colorTo: "#d97706",
      url: "",
      openNewTab: false,
    } satisfies AnimatedTextConfig;
  }
  return {
    heading: "วิดีโออบรมและสื่อแนะนำจากส่วนกลาง",
    subheading: "",
    cols: 3,
    rows: 1,
    items: [
      {
        id: "cyt-1",
        videoId: "M7lc1UVf-VE",
        url: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
        title: "วิดีโอแนะนำการใช้งานระบบดิจิทัล",
        subtitle: "สำหรับครู บุคลากร และผู้ปกครอง",
      },
    ],
  } satisfies YouTubeGridConfig;
}

export function CentralBlocksManager({ blocks }: { blocks: CentralBlockRow[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<BlockKind | "ALL">("ALL");
  const [editing, setEditing] = useState<CentralBlockRow | null>(null);
  const [creatingKind, setCreatingKind] = useState<BlockKind | null>(null);
  const [busy, startTransition] = useTransition();

  const filtered = filter === "ALL" ? blocks : blocks.filter((b) => b.kind === filter);

  const closeEditor = () => {
    setEditing(null);
    setCreatingKind(null);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {/* 4 pastel-gradient creator cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {BLOCK_KIND_KEYS.map((k) => {
          const theme = KIND_THEME[k];
          return (
            <button
              key={k}
              type="button"
              onClick={() => {
                setEditing(null);
                setCreatingKind(k);
              }}
              className={`group relative flex flex-col items-start gap-2.5 overflow-hidden rounded-2xl border p-4 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${theme.card}`}
            >
              <span aria-hidden className={`pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full blur-2xl ${theme.orb}`} />
              <div className="relative flex w-full items-center justify-between">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${theme.icon}`}>
                  <AppIcon name={KIND_ICON[k]} className="h-5 w-5" />
                </span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${theme.pill}`}>
                  + สร้างบล็อกกลาง
                </span>
              </div>
              <div className="relative">
                <div className="font-bold text-zinc-900 dark:text-zinc-50">{BLOCK_KINDS[k].short}</div>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300/85">{BLOCK_KINDS[k].hint}</p>
              </div>
            </button>
          );
        })}
      </div>

      {(editing || creatingKind) && (
        <CentralBlockEditor
          key={editing ? editing.id : `new-${creatingKind}`}
          initial={
            editing ?? {
              id: "",
              kind: creatingKind!,
              name: "",
              category: "ทั่วไป",
              description: "",
              style: defaultStyle(creatingKind!),
              published: true,
              config: defaultConfig(creatingKind!),
            }
          }
          onClose={closeEditor}
        />
      )}

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilter("ALL")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${filter === "ALL" ? "bg-blue-700 text-white" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"}`}
        >
          ทั้งหมด ({blocks.length})
        </button>
        {BLOCK_KIND_KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${filter === k ? "bg-blue-700 text-white" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"}`}
          >
            {BLOCK_KINDS[k].short} ({blocks.filter((b) => b.kind === k).length})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
          ยังไม่มีบล็อกตกแต่งกลางในหมวดนี้ — กดการ์ดด้านบนเพื่อสร้างให้โรงเรียนทั่วระบบดึงไปใช้งาน
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((b) => (
            <div key={b.id} className="flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex min-w-0 items-center gap-3">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${KIND_THEME[b.kind].listIcon}`}>
                  <AppIcon name={KIND_ICON[b.kind]} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-bold text-zinc-900 dark:text-zinc-50">{b.name}</span>
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      {b.category}
                    </span>
                    {!b.published && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        ฉบับร่าง
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {BLOCK_KINDS[b.kind].short} · รูปแบบ: <code className="font-mono">{b.style}</code>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setCreatingKind(null);
                    setEditing(b);
                  }}
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  แก้ไข
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    startTransition(async () => {
                      await toggleCentralBlockAction(b.id, !b.published);
                      router.refresh();
                    })
                  }
                  className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {b.published ? "ซ่อน" : "เผยแพร่"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(`ลบบล็อกกลาง “${b.name}” ใช่หรือไม่?`)) return;
                    startTransition(async () => {
                      await deleteCentralBlockAction(b.id);
                      router.refresh();
                    });
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                >
                  ลบ
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CentralBlockEditor({ initial, onClose }: { initial: CentralBlockRow; onClose: () => void }) {
  const [state, action, pending] = useActionState<CentralBlockState, FormData>(saveCentralBlockAction, {});
  const [name, setName] = useState(initial.name);
  const [category, setCategory] = useState(initial.category);
  const [description, setDescription] = useState(initial.description);
  const [style, setStyle] = useState(initial.style);
  const [published, setPublished] = useState(initial.published);
  const [config, setConfig] = useState<ContentBlockView["config"]>(initial.config);

  const kind = initial.kind;
  const styleOptions =
    kind === "IMAGE_LINKS"
      ? IMAGE_LINK_STYLES
      : kind === "PROMO_BUTTONS"
        ? PROMO_BUTTON_STYLES
        : kind === "ANIMATED_TEXT"
          ? ANIMATED_TEXT_EFFECTS
          : YOUTUBE_STYLES;

  const previewBlock: ContentBlockView = { id: initial.id || "preview", kind, name: name || "ตัวอย่าง", style, config };

  return (
    <div className="rounded-3xl border-2 border-indigo-200 bg-white p-5 shadow-lg sm:p-6 dark:border-indigo-900 dark:bg-zinc-900">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <h2 className="font-bold text-zinc-900 dark:text-zinc-50">
          {initial.id ? `แก้ไขบล็อกกลาง: ${BLOCK_KINDS[kind].short}` : `สร้างบล็อกกลางใหม่: ${BLOCK_KINDS[kind].short}`}
        </h2>
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
          ปิด ✕
        </button>
      </div>

      <form onSubmit={submitWithoutReset(action)} className="space-y-5">
        <input type="hidden" name="id" value={initial.id} />
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="style" value={style} />
        <input type="hidden" name="published" value={published ? "on" : "off"} />
        <input type="hidden" name="config" value={JSON.stringify(config)} />

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm font-medium">
            ชื่อบล็อกกลาง *
            <input name="name" required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            หมวดหมู่ (เช่น วันสำคัญ / โครงการ สพฐ.)
            <input name="category" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            คำอธิบายสำหรับโรงเรียน
            <input name="description" value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </label>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
          เผยแพร่ให้ทุกโรงเรียนและเขตพื้นที่กดดึงไปใช้งานได้
        </label>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(styleOptions).map(([k, meta]) => (
            <button
              key={k}
              type="button"
              onClick={() => setStyle(k)}
              className={`rounded-xl border p-3 text-left ${
                style === k
                  ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600 dark:border-indigo-500 dark:bg-indigo-950/40"
                  : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/60"
              }`}
            >
              <div className="text-sm font-semibold">{meta.label}</div>
              <div className="mt-0.5 text-xs text-zinc-500">{meta.hint}</div>
            </button>
          ))}
        </div>

        {/* Kind-specific editor */}
        {kind === "IMAGE_LINKS" && <CentralImageLinksFields cfg={config as ImageLinksConfig} onChange={setConfig} />}
        {kind === "PROMO_BUTTONS" && <CentralPromoFields cfg={config as PromoButtonsConfig} onChange={setConfig} />}
        {kind === "ANIMATED_TEXT" && <CentralTextFields cfg={config as AnimatedTextConfig} onChange={setConfig} />}
        {kind === "YOUTUBE_GRID" && <CentralYouTubeFields cfg={config as YouTubeGridConfig} onChange={setConfig} />}

        <div className="space-y-2 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 sm:p-6 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">ตัวอย่างจริง (Live Preview)</div>
          <ContentBlockRenderer block={previewBlock} schoolSeg="demo" preview />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className="rounded-xl bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60">
            {pending ? "กำลังบันทึก…" : "บันทึกบล็อกตกแต่งกลาง"}
          </button>
          <button type="button" onClick={onClose} className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700">
            ยกเลิก
          </button>
          {state.error && <span className="text-sm text-red-600 dark:text-red-400">{state.error}</span>}
          {state.ok && <span className="text-sm text-emerald-700 dark:text-emerald-400">✓ {state.ok}</span>}
        </div>
      </form>
    </div>
  );
}

function CentralImageLinksFields({ cfg, onChange }: { cfg: ImageLinksConfig; onChange: (n: ImageLinksConfig) => void }) {
  const items = Array.isArray(cfg.items) ? cfg.items : [];
  const update = (i: number, p: Partial<ImageLinkEntry>) => onChange({ ...cfg, items: items.map((it, j) => (j === i ? { ...it, ...p } : it)) });
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <input value={cfg.heading ?? ""} onChange={(e) => onChange({ ...cfg, heading: e.target.value })} placeholder="หัวข้อเซกชัน" className={inputCls} />
        <input value={cfg.subheading ?? ""} onChange={(e) => onChange({ ...cfg, subheading: e.target.value })} placeholder="คำอธิบายย่อย" className={inputCls} />
        <select value={cfg.cols || 3} onChange={(e) => onChange({ ...cfg, cols: Number(e.target.value) as 2 | 3 | 4 })} className={inputCls}>
          <option value={2}>2 คอลัมน์</option>
          <option value={3}>3 คอลัมน์</option>
          <option value={4}>4 คอลัมน์</option>
        </select>
      </div>
      {items.map((it, idx) => (
        <div key={it.id} className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
          <div className="flex justify-between text-xs font-semibold text-zinc-500">
            <span>ภาพ #{idx + 1}</span>
            <button type="button" onClick={() => onChange({ ...cfg, items: items.filter((_, j) => j !== idx) })} className="text-red-600">ลบ</button>
          </div>
          <ImageField
            name={`cimg_${it.id}`}
            label="รูปภาพ (อัปโหลดส่วนกลาง)"
            uploadUrl="/admin/upload"
            preset="centralBlockImage"
            initial={it.imageKey ? { key: it.imageKey, url: it.imageUrl || it.imageKey } : null}
            onChange={(v) => update(idx, { imageKey: v?.key ?? "", imageUrl: v?.url ?? "" })}
            previewClassName="h-24 w-44 object-cover"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input value={it.title} onChange={(e) => update(idx, { title: e.target.value })} placeholder="ชื่อหัวข้อ *" className={inputCls} />
            <input value={it.url} onChange={(e) => update(idx, { url: e.target.value })} placeholder="ลิงก์ /... หรือ https:// *" className={inputCls} />
            <input value={it.subtitle ?? ""} onChange={(e) => update(idx, { subtitle: e.target.value })} placeholder="คำอธิบายสั้น" className={inputCls} />
            <input value={it.badge ?? ""} onChange={(e) => update(idx, { badge: e.target.value })} placeholder="ป้ายกำกับ (Badge)" className={inputCls} />
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange({ ...cfg, items: [...items, { id: `cimg-${Date.now()}`, imageKey: "", imageUrl: "", title: "หัวข้อใหม่", url: "https://www.obec.go.th", openNewTab: true }] })}
        className="rounded-xl border border-dashed border-zinc-400 px-4 py-2 text-sm"
      >
        + เพิ่มภาพลิงก์
      </button>
    </div>
  );
}

function CentralPromoFields({ cfg, onChange }: { cfg: PromoButtonsConfig; onChange: (n: PromoButtonsConfig) => void }) {
  const items = Array.isArray(cfg.items) ? cfg.items : [];
  const update = (i: number, p: Partial<PromoButtonEntry>) => onChange({ ...cfg, items: items.map((it, j) => (j === i ? { ...it, ...p } : it)) });
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <input value={cfg.heading ?? ""} onChange={(e) => onChange({ ...cfg, heading: e.target.value })} placeholder="หัวข้อเซกชัน" className={inputCls} />
        <input value={cfg.subheading ?? ""} onChange={(e) => onChange({ ...cfg, subheading: e.target.value })} placeholder="คำอธิบายย่อย" className={inputCls} />
        <select value={cfg.cols || 3} onChange={(e) => onChange({ ...cfg, cols: Number(e.target.value) as 1 | 2 | 3 | 4 })} className={inputCls}>
          <option value={1}>1 คอลัมน์</option>
          <option value={2}>2 คอลัมน์</option>
          <option value={3}>3 คอลัมน์</option>
          <option value={4}>4 คอลัมน์</option>
        </select>
      </div>
      {items.map((it, idx) => (
        <div key={it.id} className="grid gap-2 rounded-xl border border-zinc-200 p-3 sm:grid-cols-3 dark:border-zinc-800">
          <input value={it.title} onChange={(e) => update(idx, { title: e.target.value })} placeholder="ชื่อปุ่ม *" className={inputCls} />
          <input value={it.subtitle ?? ""} onChange={(e) => update(idx, { subtitle: e.target.value })} placeholder="คำอธิบาย" className={inputCls} />
          <input value={it.url} onChange={(e) => update(idx, { url: e.target.value })} placeholder="ลิงก์ *" className={inputCls} />
          <input value={it.badge ?? ""} onChange={(e) => update(idx, { badge: e.target.value })} placeholder="ป้ายกำกับ" className={inputCls} />
          <select value={it.iconName} onChange={(e) => update(idx, { iconName: e.target.value as IconName })} className={inputCls}>
            {PROMO_ICONS.map((ic) => (
              <option key={ic.key} value={ic.key}>{ic.label}</option>
            ))}
          </select>
          <div className="flex items-center justify-between gap-2">
            <input type="color" value={it.color || "#2563eb"} onChange={(e) => update(idx, { color: e.target.value })} className="h-9 w-12 cursor-pointer rounded border" />
            <button type="button" onClick={() => onChange({ ...cfg, items: items.filter((_, j) => j !== idx) })} className="text-xs text-red-600">ลบ</button>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange({ ...cfg, items: [...items, { id: `cbtn-${Date.now()}`, title: "ปุ่มใหม่", url: "https://www.obec.go.th", iconName: "sparkles", color: "#2563eb", openNewTab: true }] })}
        className="rounded-xl border border-dashed border-zinc-400 px-4 py-2 text-sm"
      >
        + เพิ่มปุ่ม
      </button>
    </div>
  );
}

function CentralTextFields({ cfg, onChange }: { cfg: AnimatedTextConfig; onChange: (n: AnimatedTextConfig) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <input value={cfg.text} onChange={(e) => onChange({ ...cfg, text: e.target.value })} placeholder="ข้อความหลัก *" className={`${inputCls} sm:col-span-3`} />
      <input value={cfg.subtext ?? ""} onChange={(e) => onChange({ ...cfg, subtext: e.target.value })} placeholder="คำบรรยายรอง" className={`${inputCls} sm:col-span-2`} />
      <input value={cfg.badge ?? ""} onChange={(e) => onChange({ ...cfg, badge: e.target.value })} placeholder="ป้ายหัวข้อ (Badge)" className={inputCls} />
      <select value={cfg.font} onChange={(e) => onChange({ ...cfg, font: e.target.value as AnimatedTextFont })} className={inputCls}>
        {Object.entries(ANIMATED_TEXT_FONTS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
      </select>
      <select value={cfg.size} onChange={(e) => onChange({ ...cfg, size: e.target.value as AnimatedTextSize })} className={inputCls}>
        {Object.entries(ANIMATED_TEXT_SIZES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
      </select>
      <select value={cfg.align} onChange={(e) => onChange({ ...cfg, align: e.target.value as "left" | "center" | "right" })} className={inputCls}>
        <option value="center">จัดกลาง</option>
        <option value="left">ชิดซ้าย</option>
        <option value="right">ชิดขวา</option>
      </select>
      <input type="color" value={cfg.colorFrom} onChange={(e) => onChange({ ...cfg, colorFrom: e.target.value })} className="h-9 w-16 cursor-pointer rounded border" />
      <input type="color" value={cfg.colorTo} onChange={(e) => onChange({ ...cfg, colorTo: e.target.value })} className="h-9 w-16 cursor-pointer rounded border" />
      <input value={cfg.url ?? ""} onChange={(e) => onChange({ ...cfg, url: e.target.value })} placeholder="ลิงก์เมื่อคลิก (ไม่บังคับ)" className={inputCls} />
    </div>
  );
}

function CentralYouTubeFields({ cfg, onChange }: { cfg: YouTubeGridConfig; onChange: (n: YouTubeGridConfig) => void }) {
  const items = Array.isArray(cfg.items) ? cfg.items : [];
  const update = (i: number, p: Partial<YouTubeVideoEntry>) => onChange({ ...cfg, items: items.map((it, j) => (j === i ? { ...it, ...p } : it)) });
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-4">
        <input value={cfg.heading ?? ""} onChange={(e) => onChange({ ...cfg, heading: e.target.value })} placeholder="หัวข้อ" className={inputCls} />
        <input value={cfg.subheading ?? ""} onChange={(e) => onChange({ ...cfg, subheading: e.target.value })} placeholder="คำอธิบายย่อย" className={inputCls} />
        <select value={cfg.cols || 3} onChange={(e) => onChange({ ...cfg, cols: Number(e.target.value) as 1 | 2 | 3 | 4 })} className={inputCls}>
          <option value={1}>1 คอลัมน์</option><option value={2}>2 คอลัมน์</option><option value={3}>3 คอลัมน์</option><option value={4}>4 คอลัมน์</option>
        </select>
        <select value={cfg.rows || 1} onChange={(e) => onChange({ ...cfg, rows: Number(e.target.value) as 1 | 2 | 3 })} className={inputCls}>
          <option value={1}>1 แถว</option><option value={2}>2 แถว</option><option value={3}>3 แถว</option>
        </select>
      </div>
      {items.map((it, idx) => (
        <div key={it.id} className="grid gap-2 rounded-xl border border-zinc-200 p-3 sm:grid-cols-3 dark:border-zinc-800">
          <input value={it.url} onChange={(e) => update(idx, { url: e.target.value, videoId: extractYouTubeId(e.target.value) ?? "" })} placeholder="ลิงก์ YouTube *" className={inputCls} />
          <input value={it.title} onChange={(e) => update(idx, { title: e.target.value })} placeholder="ชื่อคลิป *" className={inputCls} />
          <div className="flex items-center gap-2">
            <input value={it.subtitle ?? ""} onChange={(e) => update(idx, { subtitle: e.target.value })} placeholder="คำอธิบาย" className={inputCls} />
            <button type="button" onClick={() => onChange({ ...cfg, items: items.filter((_, j) => j !== idx) })} className="text-xs text-red-600">ลบ</button>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange({ ...cfg, items: [...items, { id: `cyt-${Date.now()}`, videoId: "", url: "", title: "" }] })}
        className="rounded-xl border border-dashed border-zinc-400 px-4 py-2 text-sm"
      >
        + เพิ่มวิดีโอ
      </button>
    </div>
  );
}
