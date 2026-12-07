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
  adoptCentralBlockAction,
  adoptDistrictBlockAction,
  deleteContentBlockAction,
  saveContentBlockAction,
  toggleBlockDelegationAction,
  toggleContentBlockAction,
  type BlockActionState,
} from "./actions";

export type ManagedBlock = ContentBlockView & {
  enabled: boolean;
  shareWithChildren?: boolean;
  sourceLabel?: string;
  sourceCentralId?: string;
  sourceBlockId?: string;
};

export type CatalogBlockItem = ContentBlockView & {
  category?: string;
  description?: string;
};

type TeacherRow = { membershipId: string; name: string; email: string; delegated: boolean };

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

const PROMO_ICONS: { key: IconName; label: string }[] = [
  { key: "sparkles", label: "ไฮไลต์" },
  { key: "announcement", label: "ประกาศ" },
  { key: "graduation", label: "การศึกษา" },
  { key: "document", label: "เอกสาร/คำสั่ง" },
  { key: "download", label: "ดาวน์โหลด" },
  { key: "ita", label: "ITA/ประเมิน" },
  { key: "calendar", label: "ปฏิทิน" },
  { key: "book", label: "หนังสือ/สื่อ" },
  { key: "video", label: "วิดีโอ" },
  { key: "globe", label: "เว็บไซต์" },
  { key: "phone", label: "ติดต่อ" },
  { key: "trophy", label: "รางวัล" },
];

const KIND_ICON: Record<BlockKind, IconName> = {
  IMAGE_LINKS: "gallery",
  PROMO_BUTTONS: "announcement",
  ANIMATED_TEXT: "sparkles",
  YOUTUBE_GRID: "video",
};

const KIND_CARD_THEME: Record<
  BlockKind,
  { card: string; orb: string; icon: string; pill: string; listIcon: string }
> = {
  IMAGE_LINKS: {
    card: "border-sky-200/80 bg-gradient-to-br from-sky-50/95 via-blue-50/70 to-indigo-50/80 hover:border-sky-400/80 hover:shadow-sky-500/10 dark:border-sky-800/50 dark:from-sky-950/45 dark:via-blue-950/30 dark:to-indigo-950/35 dark:hover:border-sky-600/70",
    orb: "bg-sky-400/20 dark:bg-sky-400/15",
    icon: "bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm shadow-sky-500/25",
    pill: "bg-white/80 text-sky-700 ring-1 ring-sky-200/80 group-hover:bg-sky-600 group-hover:text-white group-hover:ring-sky-600 dark:bg-sky-950/70 dark:text-sky-300 dark:ring-sky-800/70",
    listIcon: "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  },
  PROMO_BUTTONS: {
    card: "border-amber-200/80 bg-gradient-to-br from-amber-50/95 via-orange-50/70 to-rose-50/65 hover:border-amber-400/80 hover:shadow-amber-500/10 dark:border-amber-800/50 dark:from-amber-950/45 dark:via-orange-950/30 dark:to-rose-950/30 dark:hover:border-amber-600/70",
    orb: "bg-amber-400/20 dark:bg-amber-400/15",
    icon: "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm shadow-amber-500/25",
    pill: "bg-white/80 text-amber-800 ring-1 ring-amber-200/80 group-hover:bg-amber-600 group-hover:text-white group-hover:ring-amber-600 dark:bg-amber-950/70 dark:text-amber-300 dark:ring-amber-800/70",
    listIcon: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  },
  ANIMATED_TEXT: {
    card: "border-violet-200/80 bg-gradient-to-br from-violet-50/95 via-purple-50/70 to-fuchsia-50/75 hover:border-violet-400/80 hover:shadow-violet-500/10 dark:border-violet-800/50 dark:from-violet-950/45 dark:via-purple-950/30 dark:to-fuchsia-950/30 dark:hover:border-violet-600/70",
    orb: "bg-violet-400/20 dark:bg-violet-400/15",
    icon: "bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-sm shadow-violet-500/25",
    pill: "bg-white/80 text-violet-700 ring-1 ring-violet-200/80 group-hover:bg-violet-600 group-hover:text-white group-hover:ring-violet-600 dark:bg-violet-950/70 dark:text-violet-300 dark:ring-violet-800/70",
    listIcon: "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
  },
  YOUTUBE_GRID: {
    card: "border-rose-200/80 bg-gradient-to-br from-rose-50/95 via-red-50/65 to-pink-50/75 hover:border-rose-400/80 hover:shadow-rose-500/10 dark:border-rose-800/50 dark:from-rose-950/45 dark:via-red-950/30 dark:to-pink-950/30 dark:hover:border-rose-600/70",
    orb: "bg-rose-400/20 dark:bg-rose-400/15",
    icon: "bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-sm shadow-rose-500/25",
    pill: "bg-white/80 text-rose-700 ring-1 ring-rose-200/80 group-hover:bg-rose-600 group-hover:text-white group-hover:ring-rose-600 dark:bg-rose-950/70 dark:text-rose-300 dark:ring-rose-800/70",
    listIcon: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  },
};

function defaultStyleFor(kind: BlockKind): string {
  if (kind === "IMAGE_LINKS") return "bento";
  if (kind === "PROMO_BUTTONS") return "shimmer";
  if (kind === "ANIMATED_TEXT") return "shimmer";
  return "cinema";
}

function defaultConfigFor(kind: BlockKind): ContentBlockView["config"] {
  if (kind === "IMAGE_LINKS") {
    return {
      heading: "ไฮไลต์สำคัญของโรงเรียน",
      subheading: "",
      cols: 3,
      items: [
        {
          id: "img-1",
          imageKey: "/landing/smart-classroom.jpg",
          imageUrl: "/landing/smart-classroom.jpg",
          title: "คลังสื่อการเรียนรู้ออนไลน์",
          subtitle: "แหล่งเรียนรู้ดิจิทัลสำหรับครูและนักเรียน",
          badge: "แนะนำ",
          url: "/resources",
          openNewTab: false,
        },
      ],
    } satisfies ImageLinksConfig;
  }
  if (kind === "PROMO_BUTTONS") {
    return {
      heading: "บริการด่วนและช่องทางสำคัญ",
      subheading: "",
      cols: 3,
      items: [
        {
          id: "btn-1",
          title: "ตรวจสอบคำสั่งโรงเรียน",
          subtitle: "ค้นหาคำสั่งราชการและดาวน์โหลดเอกสาร PDF",
          badge: "อัปเดตล่าสุด",
          url: "/orders",
          iconName: "document",
          color: "#1d4ed8",
          openNewTab: false,
        },
      ],
    } satisfies PromoButtonsConfig;
  }
  if (kind === "ANIMATED_TEXT") {
    return {
      text: "มุ่งมั่นพัฒนาผู้เรียน สู่ความเป็นเลิศในศตวรรษที่ 21",
      subtext: "เรียนรู้ทันสมัย ใส่ใจคุณธรรม ก้าวทันเทคโนโลยี",
      badge: "วิสัยทัศน์สถานศึกษา",
      font: "chonburi",
      size: "lg",
      align: "center",
      colorFrom: "#1d4ed8",
      colorTo: "#d97706",
      url: "/about",
      openNewTab: false,
    } satisfies AnimatedTextConfig;
  }
  return {
    heading: "วิดีโอแนะนำและกิจกรรมโรงเรียน",
    subheading: "คลิกเพื่อรับชมวิดีโอคุณภาพสูง (โหลดไวไม่หน่วงหน้าเว็บ)",
    cols: 3,
    rows: 1,
    items: [
      {
        id: "yt-1",
        videoId: "dQw4w9WgXcQ",
        url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        title: "วิดีโอแนะนำโรงเรียน",
        subtitle: "บรรยากาศการเรียนรู้และกิจกรรมเด่น",
      },
    ],
  } satisfies YouTubeGridConfig;
}

export function BlocksManager({
  schoolCode,
  isAdmin,
  isDistrict,
  blocks,
  centralBlocks,
  districtBlocks,
  parentDistrictName,
  teachers,
}: {
  schoolCode: string;
  isAdmin: boolean;
  isDistrict: boolean;
  blocks: ManagedBlock[];
  centralBlocks: CatalogBlockItem[];
  districtBlocks: CatalogBlockItem[];
  parentDistrictName: string | null;
  teachers: TeacherRow[];
}) {
  const router = useRouter();
  const [sourceTab, setSourceTab] = useState<"own" | "central" | "district">("own");
  const [filter, setFilter] = useState<BlockKind | "ALL">("ALL");
  const [editing, setEditing] = useState<ManagedBlock | null>(null);
  const [creatingKind, setCreatingKind] = useState<BlockKind | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  const filtered = filter === "ALL" ? blocks : blocks.filter((b) => b.kind === filter);
  const adoptedCentralIds = new Set(blocks.map((b) => b.sourceCentralId).filter(Boolean));
  const adoptedDistrictIds = new Set(blocks.map((b) => b.sourceBlockId).filter(Boolean));

  const handleAdoptCentral = (id: string) => {
    setNotice(null);
    startTransition(async () => {
      const res = await adoptCentralBlockAction(schoolCode, id);
      setNotice(res.ok ?? res.error ?? null);
      if (res.ok) setSourceTab("own");
      router.refresh();
    });
  };

  const handleAdoptDistrict = (id: string) => {
    setNotice(null);
    startTransition(async () => {
      const res = await adoptDistrictBlockAction(schoolCode, id);
      setNotice(res.ok ?? res.error ?? null);
      if (res.ok) setSourceTab("own");
      router.refresh();
    });
  };

  const openNew = (kind: BlockKind) => {
    setEditing(null);
    setCreatingKind(kind);
  };

  const openEdit = (b: ManagedBlock) => {
    setCreatingKind(null);
    setEditing(b);
  };

  const closeEditor = () => {
    setEditing(null);
    setCreatingKind(null);
    router.refresh();
  };

  const handleToggle = (id: string, enabled: boolean) => {
    startTransition(async () => {
      await toggleContentBlockAction(schoolCode, id, enabled);
      router.refresh();
    });
  };

  const handleDelete = (id: string, name: string) => {
    if (!window.confirm(`ต้องการลบบล็อก “${name}” ใช่หรือไม่?`)) return;
    startTransition(async () => {
      await deleteContentBlockAction(schoolCode, id);
      router.refresh();
    });
  };

  const handleDelegation = (membershipId: string, grant: boolean) => {
    startTransition(async () => {
      await toggleBlockDelegationAction(schoolCode, membershipId, grant);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Quick create buttons for all 4 luxury block types */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {BLOCK_KIND_KEYS.map((k) => {
          const theme = KIND_CARD_THEME[k];
          return (
            <button
              key={k}
              type="button"
              onClick={() => openNew(k)}
              className={`group relative flex flex-col items-start gap-2.5 overflow-hidden rounded-2xl border p-4 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${theme.card}`}
            >
              <span
                aria-hidden
                className={`pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full blur-2xl transition-opacity duration-300 group-hover:opacity-90 ${theme.orb}`}
              />
              <div className="relative flex w-full items-center justify-between">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 ${theme.icon}`}>
                  <AppIcon name={KIND_ICON[k]} className="h-5 w-5" />
                </span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold backdrop-blur-sm transition-colors ${theme.pill}`}>
                  + สร้างใหม่
                </span>
              </div>
              <div className="relative">
                <div className="font-bold text-zinc-900 dark:text-zinc-50">{BLOCK_KINDS[k].short}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300/85">{BLOCK_KINDS[k].hint}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Editor Drawer / Panel */}
      {(editing || creatingKind) && (
        <BlockEditor
          key={editing ? editing.id : `new-${creatingKind}`}
          schoolCode={schoolCode}
          isDistrict={isDistrict}
          initial={
            editing ?? {
              id: "",
              kind: creatingKind!,
              name: "",
              style: defaultStyleFor(creatingKind!),
              enabled: true,
              shareWithChildren: false,
              config: defaultConfigFor(creatingKind!),
            }
          }
          onClose={closeEditor}
        />
      )}

      {/* Top Source Switcher: Own vs Platform Central Hub vs Parent District Hub */}
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setSourceTab("own")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            sourceTab === "own"
              ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
              : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
          }`}
        >
          บล็อกของเว็บไซต์นี้ ({blocks.length})
        </button>
        <button
          type="button"
          onClick={() => setSourceTab("central")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            sourceTab === "central"
              ? "bg-indigo-700 text-white"
              : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
          }`}
        >
          <AppIcon name="globe" className="h-4 w-4" />
          คลังกลางแพลตฟอร์ม ({centralBlocks.length})
        </button>
        {parentDistrictName && (
          <button
            type="button"
            onClick={() => setSourceTab("district")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              sourceTab === "district"
                ? "bg-emerald-700 text-white"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
            }`}
          >
            <AppIcon name="map" className="h-4 w-4" />
            บล็อกจากเขตพื้นที่ต้นสังกัด ({districtBlocks.length})
          </button>
        )}
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          ✓ {notice}
        </div>
      )}

      {sourceTab === "central" && (
        <CatalogGrid
          items={centralBlocks}
          schoolCode={schoolCode}
          adoptedIds={adoptedCentralIds}
          busy={busy}
          emptyText="ยังไม่มีบล็อกตกแต่งจากคลังกลางแพลตฟอร์มในขณะนี้"
          onAdopt={handleAdoptCentral}
        />
      )}

      {sourceTab === "district" && (
        <CatalogGrid
          items={districtBlocks}
          schoolCode={schoolCode}
          adoptedIds={adoptedDistrictIds}
          busy={busy}
          emptyText={`ยังไม่มีบล็อกที่ ${parentDistrictName ?? "เขตพื้นที่ต้นสังกัด"} แชร์ให้โรงเรียนในสังกัด`}
          onAdopt={handleAdoptDistrict}
        />
      )}

      {sourceTab === "own" && (
        <>
          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === "ALL"
                  ? "bg-blue-700 text-white"
                  : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
              }`}
            >
              ทั้งหมด ({blocks.length})
            </button>
            {BLOCK_KIND_KEYS.map((k) => {
              const count = blocks.filter((b) => b.kind === k).length;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    filter === k
                      ? "bg-blue-700 text-white"
                      : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {BLOCK_KINDS[k].short} ({count})
                </button>
              );
            })}
          </div>

          {/* Block List */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
              ยังไม่มีบล็อกตกแต่งในหมวดนี้ — กดการ์ดด้านบนเพื่อสร้างใหม่ หรือดึงจากคลังกลางมาใช้งานได้ทันที
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filtered.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${KIND_CARD_THEME[b.kind].listIcon}`}>
                      <AppIcon name={KIND_ICON[b.kind]} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-bold text-zinc-900 dark:text-zinc-50">{b.name}</span>
                        {b.shareWithChildren && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            แชร์ให้โรงเรียนในสังกัด
                          </span>
                        )}
                        {b.sourceLabel && (
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            จาก: {b.sourceLabel}
                          </span>
                        )}
                        {!b.enabled && (
                          <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                            ซ่อนอยู่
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
                      onClick={() => openEdit(b)}
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggle(b.id, !b.enabled)}
                      className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      {b.enabled ? "ซ่อน" : "แสดง"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelete(b.id, b.name)}
                      className="rounded-lg px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      ลบ
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Teacher Delegation Panel (SCHOOL_ADMIN only) */}
      {isAdmin && teachers.length > 0 && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="font-bold text-zinc-900 dark:text-zinc-50">มอบสิทธิ์จัดการบล็อกตกแต่งให้ครู</h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            ครูที่ได้รับสิทธิ์จะสามารถสร้างและแก้ไขบล็อกตกแต่งในหน้านี้ได้โดยไม่ต้องเป็นแอดมินโรงเรียน
          </p>
          <div className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
            {teachers.map((t) => (
              <div key={t.membershipId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="font-medium text-zinc-900 dark:text-zinc-100">{t.name}</div>
                  <div className="text-xs text-zinc-500">{t.email}</div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDelegation(t.membershipId, !t.delegated)}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                    t.delegated
                      ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-300"
                      : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {t.delegated ? "✓ มีสิทธิ์แล้ว" : "+ มอบสิทธิ์"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CatalogGrid({
  items,
  schoolCode,
  adoptedIds,
  busy,
  emptyText,
  onAdopt,
}: {
  items: CatalogBlockItem[];
  schoolCode: string;
  adoptedIds: Set<string | undefined>;
  busy: boolean;
  emptyText: string;
  onAdopt: (id: string) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
        {emptyText}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {items.map((item) => {
        const already = adoptedIds.has(item.id);
        return (
          <div key={item.id} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
              <div className="flex min-w-0 items-center gap-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${KIND_CARD_THEME[item.kind].listIcon}`}>
                  <AppIcon name={KIND_ICON[item.kind]} className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-zinc-900 dark:text-zinc-50">{item.name}</span>
                    {item.category && (
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {item.category}
                      </span>
                    )}
                    {already && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        ✓ ดึงมาใช้งานแล้ว
                      </span>
                    )}
                  </div>
                  {item.description && <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.description}</p>}
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => onAdopt(item.id)}
                className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {already ? "+ ดึงสำเนาเพิ่ม" : "+ ดึงไปใช้งาน"}
              </button>
            </div>
            <div className="bg-zinc-50/70 p-4 dark:bg-zinc-950/40">
              <ContentBlockRenderer block={item} schoolSeg={schoolCode} preview />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   Block Editor with Live Preview
   ========================================================================== */

function BlockEditor({
  schoolCode,
  isDistrict,
  initial,
  onClose,
}: {
  schoolCode: string;
  isDistrict: boolean;
  initial: ManagedBlock;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState<BlockActionState, FormData>(saveContentBlockAction, {});
  const [name, setName] = useState(initial.name);
  const [style, setStyle] = useState(initial.style);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [shareWithChildren, setShareWithChildren] = useState(Boolean(initial.shareWithChildren));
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

  const previewBlock: ContentBlockView = {
    id: initial.id || "preview",
    kind,
    name: name || "ตัวอย่างบล็อก",
    style,
    config,
  };

  return (
    <div className="rounded-3xl border-2 border-blue-200 bg-white p-5 shadow-lg sm:p-6 dark:border-blue-900 dark:bg-zinc-900">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
            <AppIcon name={KIND_ICON[kind]} className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-bold text-zinc-900 dark:text-zinc-50">
              {initial.id ? `แก้ไข${BLOCK_KINDS[kind].label}` : `สร้าง${BLOCK_KINDS[kind].label}ใหม่`}
            </h2>
            <p className="text-xs text-zinc-500">ปรับแต่งด้านซ้าย แล้วดูตัวอย่างจริงแบบเรียลไทม์ด้านล่าง</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-3 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          ปิดหน้าต่าง ✕
        </button>
      </div>

      <form onSubmit={submitWithoutReset(action)} className="space-y-5">
        <input type="hidden" name="schoolCode" value={schoolCode} />
        <input type="hidden" name="id" value={initial.id} />
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="style" value={style} />
        <input type="hidden" name="enabled" value={enabled ? "on" : "off"} />
        <input type="hidden" name="shareWithChildren" value={shareWithChildren ? "on" : "off"} />
        <input type="hidden" name="config" value={JSON.stringify(config)} />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium">
            ชื่อบล็อก (ใช้เรียกในหน้าตั้งค่า)
            <input
              name="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`เช่น ${BLOCK_KINDS[kind].short}หน้าแรก`}
              className={inputCls}
            />
          </label>
          <div className="flex flex-col justify-end gap-2 pb-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
              เปิดใช้งานบล็อกนี้บนเว็บไซต์
            </label>
            {isDistrict && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                <input type="checkbox" checked={shareWithChildren} onChange={(e) => setShareWithChildren(e.target.checked)} />
                แชร์ให้โรงเรียนในสังกัดเขตพื้นที่กดดึงไปใช้งานได้
              </label>
            )}
          </div>
        </div>

        {/* Style / Effect Picker */}
        <div className="space-y-2">
          <div className="text-sm font-medium">เลือกรูปแบบการแสดงผล</div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(styleOptions).map(([k, meta]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStyle(k)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  style === k
                    ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:border-blue-500 dark:bg-blue-950/40"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/60"
                }`}
              >
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{meta.label}</div>
                <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{meta.hint}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Kind-specific editor fields */}
        {kind === "IMAGE_LINKS" && (
          <ImageLinksEditor
            schoolCode={schoolCode}
            cfg={config as ImageLinksConfig}
            onChange={(next) => setConfig(next)}
          />
        )}
        {kind === "PROMO_BUTTONS" && (
          <PromoButtonsEditor cfg={config as PromoButtonsConfig} onChange={(next) => setConfig(next)} />
        )}
        {kind === "ANIMATED_TEXT" && (
          <AnimatedTextEditor cfg={config as AnimatedTextConfig} onChange={(next) => setConfig(next)} />
        )}
        {kind === "YOUTUBE_GRID" && (
          <YouTubeGridEditor cfg={config as YouTubeGridConfig} onChange={(next) => setConfig(next)} />
        )}

        {/* Live Preview Box */}
        <div className="space-y-2 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 sm:p-6 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
            <span>ตัวอย่างการแสดงผลจริง (Live Preview)</span>
            <span>คลิกลิงก์ถูกปิดไว้ในโหมดตัวอย่าง</span>
          </div>
          <div className="pt-2">
            <ContentBlockRenderer block={previewBlock} schoolSeg={schoolCode} preview />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {pending ? "กำลังบันทึก…" : "บันทึกบล็อกตกแต่ง"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            ยกเลิก
          </button>
          {state.error && <span className="text-sm font-medium text-red-600 dark:text-red-400">{state.error}</span>}
          {state.ok && <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">✓ {state.ok}</span>}
        </div>
      </form>
    </div>
  );
}

/* ---------- 1. Image Links Sub-editor ---------- */

function ImageLinksEditor({
  schoolCode,
  cfg,
  onChange,
}: {
  schoolCode: string;
  cfg: ImageLinksConfig;
  onChange: (next: ImageLinksConfig) => void;
}) {
  const items = Array.isArray(cfg.items) ? cfg.items : [];
  const updateItem = (idx: number, patch: Partial<ImageLinkEntry>) => {
    onChange({ ...cfg, items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) });
  };
  const addItem = () => {
    onChange({
      ...cfg,
      items: [
        ...items,
        {
          id: `img-${Date.now()}`,
          imageKey: "",
          imageUrl: "",
          title: "หัวข้อภาพลิงก์ใหม่",
          subtitle: "",
          badge: "",
          url: "/",
          openNewTab: false,
        },
      ],
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          หัวข้อเซกชัน (ไม่บังคับ)
          <input value={cfg.heading ?? ""} onChange={(e) => onChange({ ...cfg, heading: e.target.value })} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          คำอธิบายย่อย (ไม่บังคับ)
          <input value={cfg.subheading ?? ""} onChange={(e) => onChange({ ...cfg, subheading: e.target.value })} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          จำนวนคอลัมน์ (แบบกริด)
          <select value={cfg.cols || 3} onChange={(e) => onChange({ ...cfg, cols: Number(e.target.value) as 2 | 3 | 4 })} className={inputCls}>
            <option value={2}>2 คอลัมน์</option>
            <option value={3}>3 คอลัมน์</option>
            <option value={4}>4 คอลัมน์</option>
          </select>
        </label>
      </div>

      <div className="space-y-3">
        {items.map((it, idx) => (
          <div key={it.id} className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-500">ภาพลิงก์ #{idx + 1}</span>
              <button
                type="button"
                onClick={() => onChange({ ...cfg, items: items.filter((_, i) => i !== idx) })}
                className="text-xs text-red-600 hover:underline dark:text-red-400"
              >
                ลบรายการนี้
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <ImageField
                  name={`blockImg_${it.id}`}
                  label="รูปภาพ"
                  uploadUrl={`/${schoolCode}/manage/upload`}
                  preset="blockImage"
                  initial={it.imageKey ? { key: it.imageKey, url: it.imageUrl || it.imageKey } : null}
                  onChange={(v) => updateItem(idx, { imageKey: v?.key ?? "", imageUrl: v?.url ?? "" })}
                  previewClassName="h-28 w-48 object-cover"
                />
              </div>
              <label className="flex flex-col gap-1 text-xs font-medium">
                ชื่อหัวข้อบนภาพ *
                <input value={it.title} onChange={(e) => updateItem(idx, { title: e.target.value })} className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                ป้ายกำกับมุมซ้ายบน (เช่น แนะนำ / ใหม่)
                <input value={it.badge ?? ""} onChange={(e) => updateItem(idx, { badge: e.target.value })} className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                คำอธิบายสั้น ๆ
                <input value={it.subtitle ?? ""} onChange={(e) => updateItem(idx, { subtitle: e.target.value })} className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                ลิงก์ปลายทาง (/news, /orders หรือ https://...) *
                <input value={it.url} onChange={(e) => updateItem(idx, { url: e.target.value })} className={inputCls} />
              </label>
              <label className="inline-flex items-center gap-2 text-xs sm:col-span-2">
                <input type="checkbox" checked={Boolean(it.openNewTab)} onChange={(e) => updateItem(idx, { openNewTab: e.target.checked })} />
                เปิดในแท็บใหม่
              </label>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={addItem}
          className="rounded-xl border border-dashed border-zinc-400 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          + เพิ่มภาพลิงก์
        </button>
      </div>
    </div>
  );
}

/* ---------- 2. Promo Buttons Sub-editor ---------- */

function PromoButtonsEditor({
  cfg,
  onChange,
}: {
  cfg: PromoButtonsConfig;
  onChange: (next: PromoButtonsConfig) => void;
}) {
  const items = Array.isArray(cfg.items) ? cfg.items : [];
  const updateItem = (idx: number, patch: Partial<PromoButtonEntry>) => {
    onChange({ ...cfg, items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) });
  };
  const addItem = () => {
    onChange({
      ...cfg,
      items: [
        ...items,
        {
          id: `btn-${Date.now()}`,
          title: "ปุ่มโฆษณาใหม่",
          subtitle: "รายละเอียดสั้น ๆ",
          badge: "",
          url: "/",
          iconName: "sparkles",
          color: "#2563eb",
          openNewTab: false,
        },
      ],
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          หัวข้อเซกชัน (ไม่บังคับ)
          <input value={cfg.heading ?? ""} onChange={(e) => onChange({ ...cfg, heading: e.target.value })} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          คำอธิบายย่อย (ไม่บังคับ)
          <input value={cfg.subheading ?? ""} onChange={(e) => onChange({ ...cfg, subheading: e.target.value })} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          จำนวนคอลัมน์
          <select value={cfg.cols || 3} onChange={(e) => onChange({ ...cfg, cols: Number(e.target.value) as 1 | 2 | 3 | 4 })} className={inputCls}>
            <option value={1}>1 คอลัมน์ (เต็มแถว)</option>
            <option value={2}>2 คอลัมน์</option>
            <option value={3}>3 คอลัมน์</option>
            <option value={4}>4 คอลัมน์</option>
          </select>
        </label>
      </div>

      <div className="space-y-3">
        {items.map((it, idx) => (
          <div key={it.id} className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-500">ปุ่มที่ #{idx + 1}</span>
              <button
                type="button"
                onClick={() => onChange({ ...cfg, items: items.filter((_, i) => i !== idx) })}
                className="text-xs text-red-600 hover:underline dark:text-red-400"
              >
                ลบปุ่มนี้
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-medium">
                ข้อความปุ่ม *
                <input value={it.title} onChange={(e) => updateItem(idx, { title: e.target.value })} className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                คำอธิบายใต้ปุ่ม
                <input value={it.subtitle ?? ""} onChange={(e) => updateItem(idx, { subtitle: e.target.value })} className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                ป้ายกำกับเล็ก (Badge)
                <input value={it.badge ?? ""} onChange={(e) => updateItem(idx, { badge: e.target.value })} className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                ลิงก์ปลายทาง (/... หรือ https://...) *
                <input value={it.url} onChange={(e) => updateItem(idx, { url: e.target.value })} className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                ไอคอน
                <select value={it.iconName} onChange={(e) => updateItem(idx, { iconName: e.target.value as IconName })} className={inputCls}>
                  {PROMO_ICONS.map((ic) => (
                    <option key={ic.key} value={ic.key}>
                      {ic.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                สีปุ่ม
                <div className="flex items-center gap-2">
                  <input type="color" value={it.color || "#2563eb"} onChange={(e) => updateItem(idx, { color: e.target.value })} className="h-9 w-12 cursor-pointer rounded border border-zinc-300" />
                  <code className="text-xs">{it.color}</code>
                </div>
              </label>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={addItem}
          className="rounded-xl border border-dashed border-zinc-400 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          + เพิ่มปุ่มโฆษณา
        </button>
      </div>
    </div>
  );
}

/* ---------- 3. Animated Text Sub-editor ---------- */

function AnimatedTextEditor({
  cfg,
  onChange,
}: {
  cfg: AnimatedTextConfig;
  onChange: (next: AnimatedTextConfig) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="flex flex-col gap-1 text-sm sm:col-span-2 lg:col-span-3">
        ข้อความแอนิเมตหลัก *
        <input value={cfg.text} onChange={(e) => onChange({ ...cfg, text: e.target.value })} className={inputCls} />
      </label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        คำบรรยายรอง (ไม่บังคับ)
        <input value={cfg.subtext ?? ""} onChange={(e) => onChange({ ...cfg, subtext: e.target.value })} className={inputCls} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ป้ายหัวข้อด้านบน (Badge)
        <input value={cfg.badge ?? ""} onChange={(e) => onChange({ ...cfg, badge: e.target.value })} className={inputCls} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ฟอนต์เฉพาะ (ไม่อิงฟอนต์หลักเว็บ)
        <select value={cfg.font} onChange={(e) => onChange({ ...cfg, font: e.target.value as AnimatedTextFont })} className={inputCls}>
          {Object.entries(ANIMATED_TEXT_FONTS).map(([k, f]) => (
            <option key={k} value={k}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ขนาดตัวอักษร (ย่อขยายอัตโนมัติตามจอ)
        <select value={cfg.size} onChange={(e) => onChange({ ...cfg, size: e.target.value as AnimatedTextSize })} className={inputCls}>
          {Object.entries(ANIMATED_TEXT_SIZES).map(([k, s]) => (
            <option key={k} value={k}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        การจัดวาง
        <select value={cfg.align} onChange={(e) => onChange({ ...cfg, align: e.target.value as "left" | "center" | "right" })} className={inputCls}>
          <option value="center">จัดกลาง</option>
          <option value="left">ชิดซ้าย</option>
          <option value="right">ชิดขวา</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        สีเริ่มต้น (Gradient From)
        <div className="flex items-center gap-2">
          <input type="color" value={cfg.colorFrom} onChange={(e) => onChange({ ...cfg, colorFrom: e.target.value })} className="h-9 w-12 cursor-pointer rounded border border-zinc-300" />
          <code className="text-xs">{cfg.colorFrom}</code>
        </div>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        สีปลายทาง (Gradient To)
        <div className="flex items-center gap-2">
          <input type="color" value={cfg.colorTo} onChange={(e) => onChange({ ...cfg, colorTo: e.target.value })} className="h-9 w-12 cursor-pointer rounded border border-zinc-300" />
          <code className="text-xs">{cfg.colorTo}</code>
        </div>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ลิงก์เมื่อคลิกข้อความ (ไม่บังคับ)
        <input value={cfg.url ?? ""} onChange={(e) => onChange({ ...cfg, url: e.target.value })} placeholder="/about หรือ https://..." className={inputCls} />
      </label>
    </div>
  );
}

/* ---------- 4. YouTube Grid Sub-editor ---------- */

function YouTubeGridEditor({
  cfg,
  onChange,
}: {
  cfg: YouTubeGridConfig;
  onChange: (next: YouTubeGridConfig) => void;
}) {
  const items = Array.isArray(cfg.items) ? cfg.items : [];
  const updateItem = (idx: number, patch: Partial<YouTubeVideoEntry>) => {
    onChange({ ...cfg, items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) });
  };
  const addItem = () => {
    onChange({
      ...cfg,
      items: [...items, { id: `yt-${Date.now()}`, videoId: "", url: "", title: "", subtitle: "" }],
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm">
          หัวข้อเซกชัน
          <input value={cfg.heading ?? ""} onChange={(e) => onChange({ ...cfg, heading: e.target.value })} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          คำอธิบายย่อย
          <input value={cfg.subheading ?? ""} onChange={(e) => onChange({ ...cfg, subheading: e.target.value })} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          คอลัมน์ (แบบกริด)
          <select value={cfg.cols || 3} onChange={(e) => onChange({ ...cfg, cols: Number(e.target.value) as 1 | 2 | 3 | 4 })} className={inputCls}>
            <option value={1}>1 คอลัมน์</option>
            <option value={2}>2 คอลัมน์</option>
            <option value={3}>3 คอลัมน์</option>
            <option value={4}>4 คอลัมน์</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          แถว (แบบกริด)
          <select value={cfg.rows || 1} onChange={(e) => onChange({ ...cfg, rows: Number(e.target.value) as 1 | 2 | 3 })} className={inputCls}>
            <option value={1}>1 แถว</option>
            <option value={2}>2 แถว</option>
            <option value={3}>3 แถว</option>
          </select>
        </label>
      </div>

      <div className="space-y-3">
        {items.map((it, idx) => (
          <div key={it.id} className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-500">
                วิดีโอ #{idx + 1} {it.videoId ? `· ID: ${it.videoId}` : "· กรุณาวางลิงก์ YouTube"}
              </span>
              <button
                type="button"
                onClick={() => onChange({ ...cfg, items: items.filter((_, i) => i !== idx) })}
                className="text-xs text-red-600 hover:underline dark:text-red-400"
              >
                ลบวิดีโอนี้
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-medium">
                ลิงก์ YouTube (watch / youtu.be / shorts) *
                <input
                  value={it.url}
                  onChange={(e) => {
                    const url = e.target.value;
                    updateItem(idx, { url, videoId: extractYouTubeId(url) ?? "" });
                  }}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                ชื่อคลิปวิดีโอ *
                <input value={it.title} onChange={(e) => updateItem(idx, { title: e.target.value })} className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium">
                คำอธิบายสั้น ๆ
                <input value={it.subtitle ?? ""} onChange={(e) => updateItem(idx, { subtitle: e.target.value })} className={inputCls} />
              </label>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={addItem}
          className="rounded-xl border border-dashed border-zinc-400 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          + เพิ่มวิดีโอ YouTube
        </button>
      </div>
    </div>
  );
}
