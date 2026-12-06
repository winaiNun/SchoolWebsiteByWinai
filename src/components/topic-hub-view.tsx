"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { DriveEntry } from "@/core/media/gdrive";
import type { PublicTopicItem, PublicTopicSection } from "@/core/topic-hub/public";
import { TOPIC_IMAGE_ASPECTS, TOPIC_IMAGE_LAYOUTS, TOPIC_ITEM_MODES } from "@/core/topic-hub/meta";
import { AppIcon, type IconName } from "@/components/icons/registry";

export type HubViewTexts = {
  empty: string;
  openLink: string;
  viewCards: string;
  viewRows: string;
  openDrive: string;
  driveLoading: string;
  driveEmpty: string;
  driveSearch: string;
  driveNoResult: string;
};

function iconForMime(mime: string, isFolder: boolean): IconName {
  if (isFolder) return "folder";
  if (mime.startsWith("image/")) return "gallery";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "music";
  if (mime.includes("pdf") || mime.includes("document") || mime.includes("word")) return "document";
  if (mime.includes("spreadsheet") || mime.includes("excel")) return "stats";
  if (mime.includes("presentation") || mime.includes("powerpoint")) return "film";
  return "files";
}

function formatBytes(n: number | null) {
  if (!n || n <= 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function driveOpenUrl(ref: string) {
  const [id, rk] = ref.split(":", 2);
  return rk
    ? `https://drive.google.com/drive/folders/${id}?resourcekey=${encodeURIComponent(rk)}`
    : `https://drive.google.com/drive/folders/${id}`;
}

/** Interactive Google Drive folder viewer with instant search, subfolder drill-down, breadcrumbs, thumbnails, and Card/Row toggle. */
function DriveFolderBrowser({
  driveApiUrl,
  item,
  defaultView,
  texts,
}: {
  driveApiUrl: string;
  item: PublicTopicItem;
  defaultView: "CARDS" | "ROWS";
  texts: HubViewTexts;
}) {
  const rootRef = item.driveFolderId!;
  const [crumbs, setCrumbs] = useState<{ ref: string; name: string }[]>([{ ref: rootRef, name: item.title }]);
  const [view, setView] = useState<"CARDS" | "ROWS">(defaultView);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"name_asc" | "name_desc" | "date_desc" | "size_desc">("name_asc");
  const [folderState, setFolderState] = useState<
    Record<string, { entries: DriveEntry[]; error: string | null }>
  >(() => (item.driveEntries.length > 0 ? { [rootRef]: { entries: item.driveEntries, error: null } } : {}));

  const current = crumbs[crumbs.length - 1];
  const currentState = folderState[current.ref];
  const loading = !currentState;
  const entries = useMemo(() => currentState?.entries ?? [], [currentState]);
  const error = currentState?.error ?? null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? entries.filter((e) => e.name.toLowerCase().includes(q)) : [...entries];
    // Always keep folders before files, then sort by chosen order (natural Thai + numeric)
    list.sort((a, b) => {
      if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
      if (sortBy === "name_desc") return b.name.localeCompare(a.name, "th", { numeric: true });
      if (sortBy === "date_desc") return (b.modifiedTime ?? "").localeCompare(a.modifiedTime ?? "");
      if (sortBy === "size_desc") return (b.size ?? 0) - (a.size ?? 0);
      return a.name.localeCompare(b.name, "th", { numeric: true });
    });
    return list;
  }, [entries, search, sortBy]);

  useEffect(() => {
    if (folderState[current.ref]) return;
    let cancelled = false;
    fetch(`${driveApiUrl}?folderId=${encodeURIComponent(current.ref)}`)
      .then(async (r) => {
        const data = (await r.json().catch(() => ({}))) as { entries?: DriveEntry[]; error?: string };
        if (!r.ok) throw new Error(data.error || "โหลดโฟลเดอร์ไม่สำเร็จ");
        return data.entries ?? [];
      })
      .then((list) => {
        if (!cancelled) {
          setFolderState((prev) => ({ ...prev, [current.ref]: { entries: list, error: null } }));
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setFolderState((prev) => ({
            ...prev,
            [current.ref]: { entries: [], error: err instanceof Error ? err.message : "โหลดโฟลเดอร์ไม่สำเร็จ" },
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [current.ref, driveApiUrl, folderState]);

  const enterFolder = (folder: DriveEntry) => {
    const nextRef = folder.resourceKey ? `${folder.id}:${folder.resourceKey}` : folder.id;
    setSearch("");
    setCrumbs((prev) => [...prev, { ref: nextRef, name: folder.name }]);
  };

  return (
    <div className="card overflow-hidden border border-black/10 shadow-sm dark:border-white/10">
      {/* Header bar: breadcrumbs + instant search + Card/Row toggle + Open in Drive */}
      <div className="flex flex-col gap-2.5 border-b border-black/10 bg-zinc-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-zinc-900/60">
        <nav aria-label="ตำแหน่งโฟลเดอร์" className="flex min-w-0 flex-wrap items-center gap-1 text-sm font-medium">
          <AppIcon name="folder" className="h-4 w-4 shrink-0 text-amber-500" />
          {crumbs.map((c, idx) => (
            <span key={`${c.ref}-${idx}`} className="inline-flex items-center gap-1">
              {idx > 0 && <span className="opacity-40">/</span>}
              {idx === crumbs.length - 1 ? (
                <span className="font-semibold">{c.name}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCrumbs((prev) => prev.slice(0, idx + 1));
                  }}
                  className="text-blue-700 hover:underline dark:text-blue-400"
                >
                  {c.name}
                </button>
              )}
            </span>
          ))}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 sm:w-52 sm:flex-none">
            <AppIcon
              name="search"
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={texts.driveSearch}
              aria-label={texts.driveSearch}
              className="w-full rounded-lg border border-black/15 bg-white py-1 pl-8 pr-2.5 text-xs outline-none focus:border-[var(--brand)] dark:border-white/20 dark:bg-zinc-950"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "name_asc" | "name_desc" | "date_desc" | "size_desc")}
            aria-label="เรียงลำดับไฟล์"
            className="rounded-lg border border-black/15 bg-white px-2 py-1 text-xs outline-none focus:border-[var(--brand)] dark:border-white/20 dark:bg-zinc-950"
          >
            <option value="name_asc">เรียงชื่อ ก–ฮ (1–10)</option>
            <option value="name_desc">เรียงชื่อ ฮ–ก</option>
            <option value="date_desc">อัปเดตล่าสุด</option>
            <option value="size_desc">ขนาดใหญ่ → เล็ก</option>
          </select>

          <div className="inline-flex overflow-hidden rounded-lg border border-black/15 bg-white text-xs dark:border-white/20 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => setView("CARDS")}
              aria-pressed={view === "CARDS"}
              className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
                view === "CARDS" ? "bg-[var(--brand)] text-[var(--brand-fg)]" : "hover:bg-black/5 dark:hover:bg-white/10"
              }`}
            >
              <AppIcon name="grid" className="h-3.5 w-3.5" />
              {texts.viewCards}
            </button>
            <button
              type="button"
              onClick={() => setView("ROWS")}
              aria-pressed={view === "ROWS"}
              className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
                view === "ROWS" ? "bg-[var(--brand)] text-[var(--brand-fg)]" : "hover:bg-black/5 dark:hover:bg-white/10"
              }`}
            >
              <AppIcon name="checklist" className="h-3.5 w-3.5" />
              {texts.viewRows}
            </button>
          </div>
          <a
            href={driveOpenUrl(current.ref)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-black/15 bg-white px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:bg-zinc-950 dark:hover:bg-white/10"
          >
            {texts.openDrive}
            <AppIcon name="external" className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {item.description && (
        <p className="border-b border-black/5 px-4 py-2 text-xs opacity-75 dark:border-white/10">{item.description}</p>
      )}

      {/* Folder contents */}
      <div className="p-4">
        {loading ? (
          <p className="py-6 text-center text-sm opacity-70">{texts.driveLoading}</p>
        ) : error ? (
          <div className="space-y-2 py-4 text-center text-sm">
            <p className="text-amber-700 dark:text-amber-400">{error}</p>
            <a
              href={driveOpenUrl(current.ref)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--brand-fg)]"
            >
              {texts.openDrive} <AppIcon name="external" className="h-3.5 w-3.5" />
            </a>
          </div>
        ) : entries.length === 0 ? (
          <p className="py-6 text-center text-sm opacity-70">{texts.driveEmpty}</p>
        ) : filtered.length === 0 ? (
          <p className="py-6 text-center text-sm opacity-70">{texts.driveNoResult}</p>
        ) : view === "CARDS" ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((e) =>
              e.isFolder ? (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => enterFolder(e)}
                  className="flex flex-col items-start gap-2 rounded-xl border border-black/10 p-3 text-left transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm dark:border-white/15 dark:hover:bg-white/[0.04]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
                    <AppIcon name="folder" className="h-5 w-5" />
                  </span>
                  <span className="line-clamp-2 text-sm font-semibold leading-snug">{e.name}</span>
                </button>
              ) : (
                <a
                  key={e.id}
                  href={e.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col overflow-hidden rounded-xl border border-black/10 transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm dark:border-white/15"
                >
                  {e.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- public Google Drive thumbnail
                    <img
                      src={e.thumbnailUrl}
                      alt={e.name}
                      loading="lazy"
                      className="aspect-video w-full bg-zinc-100 object-cover dark:bg-zinc-800"
                    />
                  ) : (
                    <div className="flex aspect-video items-center justify-center bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                      <AppIcon name={iconForMime(e.mimeType, false)} className="h-8 w-8" />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col gap-1 p-2.5">
                    <span className="line-clamp-2 text-xs font-semibold leading-snug group-hover:text-[var(--brand-text,var(--brand))]">
                      {e.name}
                    </span>
                    {e.size ? <span className="mt-auto text-[11px] opacity-60">{formatBytes(e.size)}</span> : null}
                  </div>
                </a>
              ),
            )}
          </div>
        ) : (
          <div className="divide-y divide-black/5 rounded-xl border border-black/10 dark:divide-white/10 dark:border-white/15">
            {filtered.map((e) =>
              e.isFolder ? (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => enterFolder(e)}
                  className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm transition hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                >
                  <AppIcon name="folder" className="h-5 w-5 shrink-0 text-amber-500" />
                  <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span>
                  <AppIcon name="chevron" className="h-4 w-4 shrink-0 opacity-50" />
                </button>
              ) : (
                <a
                  key={e.id}
                  href={e.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 px-3.5 py-2.5 text-sm transition hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                >
                  <AppIcon name={iconForMime(e.mimeType, false)} className="h-5 w-5 shrink-0 opacity-70" />
                  <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span>
                  {e.size ? <span className="hidden text-xs opacity-55 sm:inline">{formatBytes(e.size)}</span> : null}
                  <AppIcon name="external" className="h-4 w-4 shrink-0 opacity-55" />
                </a>
              ),
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Link-list section with user-togglable Card / Row view. */
function LinkListSection({
  items,
  defaultView,
  texts,
}: {
  items: PublicTopicItem[];
  defaultView: "CARDS" | "ROWS";
  texts: HubViewTexts;
}) {
  const [view, setView] = useState<"CARDS" | "ROWS">(defaultView);
  if (items.length === 0) return <p className="text-sm opacity-65">{texts.empty}</p>;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <div className="inline-flex overflow-hidden rounded-lg border border-black/15 text-xs dark:border-white/20">
          <button
            type="button"
            onClick={() => setView("CARDS")}
            aria-pressed={view === "CARDS"}
            className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
              view === "CARDS" ? "bg-[var(--brand)] text-[var(--brand-fg)]" : "hover:bg-black/5 dark:hover:bg-white/10"
            }`}
          >
            <AppIcon name="grid" className="h-3.5 w-3.5" />
            {texts.viewCards}
          </button>
          <button
            type="button"
            onClick={() => setView("ROWS")}
            aria-pressed={view === "ROWS"}
            className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
              view === "ROWS" ? "bg-[var(--brand)] text-[var(--brand-fg)]" : "hover:bg-black/5 dark:hover:bg-white/10"
            }`}
          >
            <AppIcon name="checklist" className="h-3.5 w-3.5" />
            {texts.viewRows}
          </button>
        </div>
      </div>

      {view === "CARDS" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => {
            const isInternal = Boolean(it.url?.startsWith("/"));
            const inner = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold leading-snug">{it.title}</h4>
                  <AppIcon name={isInternal ? "next" : "external"} className="mt-0.5 h-4 w-4 shrink-0 opacity-60" />
                </div>
                {it.description && <p className="mt-1 line-clamp-2 text-xs opacity-75">{it.description}</p>}
                {it.authorName && <p className="mt-auto pt-2 text-[11px] opacity-60">{it.authorName}</p>}
              </>
            );
            const cls = "card flex flex-col p-4 transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm";
            return isInternal && it.url ? (
              <Link key={it.id} href={it.url} className={cls}>
                {inner}
              </Link>
            ) : (
              <a
                key={it.id}
                href={it.url ?? "#"}
                target={it.openNewTab ? "_blank" : undefined}
                rel={it.openNewTab ? "noopener noreferrer" : undefined}
                className={cls}
              >
                {inner}
              </a>
            );
          })}
        </div>
      ) : (
        <div className="card divide-y divide-black/5 overflow-hidden dark:divide-white/10">
          {items.map((it) => {
            const isInternal = Boolean(it.url?.startsWith("/"));
            const body = (
              <>
                <AppIcon name="link" className="h-4 w-4 shrink-0 opacity-60" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-snug">{it.title}</p>
                  {it.description && <p className="truncate text-xs opacity-70">{it.description}</p>}
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--brand)] px-3 py-1 text-xs font-semibold text-[var(--brand-fg)]">
                  {texts.openLink}
                  <AppIcon name={isInternal ? "next" : "external"} className="h-3 w-3" />
                </span>
              </>
            );
            const cls = "flex items-center gap-3 px-4 py-3 transition hover:bg-black/[0.02] dark:hover:bg-white/[0.03]";
            return isInternal && it.url ? (
              <Link key={it.id} href={it.url} className={cls}>
                {body}
              </Link>
            ) : (
              <a
                key={it.id}
                href={it.url ?? "#"}
                target={it.openNewTab ? "_blank" : undefined}
                rel={it.openNewTab ? "noopener noreferrer" : undefined}
                className={cls}
              >
                {body}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Recursive renderer for TopicSection + subsections with polished visual hierarchy. */
export function TopicSectionBlock({
  section,
  driveApiUrl,
  texts,
  index,
  depth = 0,
}: {
  section: PublicTopicSection;
  driveApiUrl: string;
  texts: HubViewTexts;
  index?: number;
  depth?: number;
}) {
  const layoutCls = TOPIC_IMAGE_LAYOUTS[section.imageLayout].gridClass;
  const aspectCls = TOPIC_IMAGE_ASPECTS[section.imageAspect].css;
  const modeInfo = TOPIC_ITEM_MODES[section.itemMode];

  return (
    <section
      id={`sec-${section.id}`}
      className={
        depth === 0
          ? "scroll-mt-24 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-900/70"
          : "scroll-mt-24 space-y-3 rounded-xl border border-black/10 bg-zinc-50/70 p-4 dark:border-white/10 dark:bg-zinc-950/60"
      }
    >
      {depth === 0 ? (
        <div className="flex flex-wrap items-center gap-3.5 border-b border-black/5 bg-gradient-to-r from-[var(--brand)]/[0.09] via-[var(--brand)]/[0.03] to-transparent px-5 py-4 dark:border-white/10 dark:from-[var(--brand)]/20">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--brand)] text-sm font-bold text-[var(--brand-fg)] shadow-sm">
            {index ? String(index).padStart(2, "0") : <AppIcon name={modeInfo.icon} className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold leading-snug sm:text-xl">{section.title}</h2>
            {section.description && <p className="mt-0.5 text-xs opacity-75 sm:text-sm">{section.description}</p>}
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-medium text-zinc-700 ring-1 ring-black/10 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-white/15">
            <AppIcon name={modeInfo.icon} className="h-3.5 w-3.5 text-[var(--brand-text,var(--brand))]" />
            {modeInfo.label}
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--brand)]/15 text-[var(--brand-text,var(--brand))]">
            <AppIcon name={modeInfo.icon} className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold leading-snug">{section.title}</h3>
            {section.description && <p className="text-xs opacity-75">{section.description}</p>}
          </div>
        </div>
      )}

      <div className={depth === 0 ? "space-y-5 p-5" : "space-y-4"}>
        {section.items.length > 0 && (
          <>
            {section.itemMode === "LINK_LIST" && (
              <LinkListSection items={section.items} defaultView={section.defaultView} texts={texts} />
            )}

            {section.itemMode === "IMAGE_LINK" && (
              <div className={`grid gap-4 ${layoutCls}`}>
                {section.items.map((it) => {
                  const isInternal = Boolean(it.url?.startsWith("/"));
                  const cardInner = (
                    <>
                      {it.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element -- resized banner/card media
                        <img src={it.imageUrl} alt={it.title} className={`${aspectCls} w-full object-cover`} />
                      )}
                      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{it.title}</p>
                          {it.description && <p className="truncate text-xs opacity-70">{it.description}</p>}
                        </div>
                        {it.url && <AppIcon name={isInternal ? "next" : "external"} className="h-4 w-4 shrink-0 opacity-60" />}
                      </div>
                    </>
                  );
                  const cls = "card overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md";
                  if (!it.url) return <div key={it.id} className={cls}>{cardInner}</div>;
                  return isInternal ? (
                    <Link key={it.id} href={it.url} className={cls}>
                      {cardInner}
                    </Link>
                  ) : (
                    <a
                      key={it.id}
                      href={it.url}
                      target={it.openNewTab ? "_blank" : undefined}
                      rel={it.openNewTab ? "noopener noreferrer" : undefined}
                      className={cls}
                    >
                      {cardInner}
                    </a>
                  );
                })}
              </div>
            )}

            {section.itemMode === "GDRIVE_FOLDER" && (
              <div className="space-y-4">
                {section.items.map((it) =>
                  it.driveFolderId ? (
                    <DriveFolderBrowser
                      key={it.id}
                      driveApiUrl={driveApiUrl}
                      item={it}
                      defaultView={section.defaultView}
                      texts={texts}
                    />
                  ) : null,
                )}
              </div>
            )}
          </>
        )}

        {section.items.length === 0 && section.children.length === 0 && (
          <p className="text-sm opacity-60">{texts.empty}</p>
        )}

        {section.children.length > 0 && (
          <div className="space-y-4">
            {section.children.map((child) => (
              <TopicSectionBlock
                key={child.id}
                section={child}
                driveApiUrl={driveApiUrl}
                texts={texts}
                depth={depth + 1}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
