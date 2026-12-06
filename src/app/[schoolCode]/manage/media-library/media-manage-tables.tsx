"use client";

import { Fragment, useMemo, useState } from "react";
import { ACCESS_TIERS, MEDIA_KINDS, type AccessTierKey, type MediaKindKey } from "@/core/media-library/meta";
import { AppIcon } from "@/components/icons/registry";
import { SchoolMediaForm } from "./school-media-form";
import {
  deleteSchoolMediaItem,
  toggleCentralMediaPick,
  toggleCentralMediaPin,
  toggleSchoolMediaPin,
  toggleSchoolMediaPublished,
} from "./actions";

const fmt = new Intl.NumberFormat("th-TH");

export type SchoolMediaRow = {
  id: string;
  title: string;
  summary: string | null;
  kind: MediaKindKey;
  subjectGroup: string | null;
  gradeLevels: string[];
  tags: string[];
  externalUrl: string | null;
  coverKey: string | null;
  coverUrl: string | null;
  published: boolean;
  pinned: boolean;
  viewCount: number;
  likeCount: number;
  authorName: string | null;
};

export type CentralMediaRow = {
  id: string;
  title: string;
  summary: string | null;
  kind: MediaKindKey;
  subjectGroup: string | null;
  gradeLevels: string[];
  accessTier: AccessTierKey;
  previewUrl: string | null;
  coverUrl: string | null;
  viewCount: number;
  likeCount: number;
  allowed: boolean;
  pickId: string | null;
  picked: boolean;
  pinned: boolean;
};

const iconBtnBase =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-blue-600";
const iconBtnNeutral = `${iconBtnBase} border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800`;
const iconBtnActiveBlue = `${iconBtnBase} border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300`;
const iconBtnActiveAmber = `${iconBtnBase} border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300`;
const iconBtnDanger = `${iconBtnBase} border-zinc-200 bg-white text-red-600 hover:border-red-300 hover:bg-red-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-red-400 dark:hover:border-red-900 dark:hover:bg-red-950/60`;

const mobileBtnBase =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors";
const mobileBtnNeutral = `${mobileBtnBase} border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800`;
const mobileBtnBlue = `${mobileBtnBase} border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300`;
const mobileBtnAmber = `${mobileBtnBase} border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300`;
const mobileBtnDanger = `${mobileBtnBase} border-rose-200 bg-white text-red-600 hover:bg-rose-50 dark:border-rose-900 dark:bg-zinc-900 dark:text-red-400`;

function Pager({
  page,
  totalPages,
  from,
  to,
  total,
  onPage,
}: {
  page: number;
  totalPages: number;
  from: number;
  to: number;
  total: number;
  onPage: (p: number) => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
      <span>
        แสดง {fmt.format(from)}–{fmt.format(to)} จาก {fmt.format(total)} รายการ
      </span>
      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
            className="rounded-lg border border-zinc-300 px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            ก่อนหน้า
          </button>
          <span className="px-2 font-medium text-zinc-700 dark:text-zinc-200">
            หน้า {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPage(page + 1)}
            className="rounded-lg border border-zinc-300 px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            ถัดไป
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Responsive row manager for school's approved media items:
 * - Desktop (md+): compact 1-line table with uniform icon action buttons & tooltips
 * - Mobile (<md): 2-row list (Row 1 = info, Row 2 = easy-to-tap action toolbar) with zero horizontal scroll
 */
export function SchoolMediaTable({
  schoolCode,
  isAdmin,
  items,
}: {
  schoolCode: string;
  isAdmin: boolean;
  items: SchoolMediaRow[];
}) {
  const [query, setQuery] = useState("");
  const [pageSize, setPageSize] = useState(8);
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) =>
      [
        it.title,
        it.summary ?? "",
        it.subjectGroup ?? "",
        it.gradeLevels.join(" "),
        it.tags.join(" "),
        it.authorName ?? "",
        MEDIA_KINDS[it.kind].label,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [items, query]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[200px] flex-1 max-w-md">
          <AppIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="ค้นหาชื่อสื่อ กลุ่มสาระ ระดับชั้น หรือผู้ส่ง…"
            className="w-full rounded-lg border border-zinc-300 bg-white py-1.5 pl-9 pr-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          />
        </div>
        <label className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          <span>หน้าละ</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
          >
            {[5, 8, 15, 25].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">
          ไม่พบรายการสื่อ
        </p>
      ) : (
        <>
          {/* Mobile (< md): 2-row list — Row 1: media info, Row 2: easy-to-tap toolbar */}
          <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 md:hidden dark:divide-zinc-800 dark:border-zinc-800">
            {rows.map((it) => {
              const kind = MEDIA_KINDS[it.kind];
              const isEditing = editingId === it.id;
              return (
                <div key={it.id} className="space-y-2.5 bg-white p-3 dark:bg-zinc-900">
                  {/* แถว 1: รูป + ข้อมูลสื่อ */}
                  <div className="flex items-start gap-3">
                    {it.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- school media
                      <img src={it.coverUrl} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                        <AppIcon name={kind.icon} className="h-5 w-5" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug">{it.title}</p>
                      <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {it.authorName ? `โดย ${it.authorName}` : "แอดมินโรงเรียน"}
                        {it.subjectGroup ? ` · ${it.subjectGroup}` : ""}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            it.published
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {it.published ? "เผยแพร่" : "ซ่อนอยู่"}
                        </span>
                        {it.pinned && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                            ปักหมุด
                          </span>
                        )}
                        <span className="text-zinc-500 dark:text-zinc-400">
                          วิว {fmt.format(it.viewCount)} · ไลค์ {fmt.format(it.likeCount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* แถว 2: เครื่องมือจัดการ (แตะง่ายบนมือถือ) */}
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-zinc-100 pt-2 dark:border-zinc-800">
                    {it.externalUrl && (
                      <a href={it.externalUrl} target="_blank" rel="noopener noreferrer" className={mobileBtnNeutral}>
                        <AppIcon name="external" className="h-4 w-4" /> เปิด
                      </a>
                    )}
                    {isAdmin && (
                      <>
                        <form action={toggleSchoolMediaPin.bind(null, schoolCode)}>
                          <input type="hidden" name="id" value={it.id} />
                          <input type="hidden" name="pinned" value={String(!it.pinned)} />
                          <button className={it.pinned ? mobileBtnBlue : mobileBtnNeutral}>
                            <AppIcon name="star" className="h-4 w-4" /> {it.pinned ? "ปักหมุดอยู่" : "ปักหมุด"}
                          </button>
                        </form>
                        <form action={toggleSchoolMediaPublished.bind(null, schoolCode)}>
                          <input type="hidden" name="id" value={it.id} />
                          <input type="hidden" name="published" value={String(!it.published)} />
                          <button className={it.published ? mobileBtnNeutral : mobileBtnAmber}>
                            <AppIcon name={it.published ? "eyeOff" : "eye"} className="h-4 w-4" />
                            {it.published ? "ซ่อน" : "เผยแพร่"}
                          </button>
                        </form>
                        <button
                          type="button"
                          onClick={() => setEditingId(isEditing ? null : it.id)}
                          className={isEditing ? mobileBtnBlue : mobileBtnNeutral}
                        >
                          <AppIcon name={isEditing ? "close" : "edit"} className="h-4 w-4" />
                          {isEditing ? "ปิด" : "แก้"}
                        </button>
                        <form action={deleteSchoolMediaItem.bind(null, schoolCode)} className="ml-auto">
                          <input type="hidden" name="id" value={it.id} />
                          <button className={mobileBtnDanger} aria-label="ลบสื่อ">
                            <AppIcon name="delete" className="h-4 w-4" />
                          </button>
                        </form>
                      </>
                    )}
                  </div>

                  {isAdmin && isEditing && (
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                      <SchoolMediaForm
                        schoolCode={schoolCode}
                        isAdmin
                        initial={{
                          id: it.id,
                          title: it.title,
                          summary: it.summary,
                          authorName: it.authorName,
                          kind: it.kind,
                          subjectGroup: it.subjectGroup,
                          gradeLevels: it.gradeLevels,
                          tags: it.tags,
                          externalUrl: it.externalUrl,
                          cover: it.coverKey && it.coverUrl ? { key: it.coverKey, url: it.coverUrl } : null,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop (md+): compact 1-line table with uniform icon buttons */}
          <div className="hidden overflow-x-auto rounded-xl border border-zinc-200 md:block dark:border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">สื่อการเรียนรู้</th>
                  <th className="px-3 py-2.5 font-semibold">ชนิด / กลุ่มสาระ</th>
                  <th className="px-3 py-2.5 text-right font-semibold">วิว / ไลค์</th>
                  <th className="px-3 py-2.5 font-semibold">สถานะ</th>
                  <th className="px-3 py-2.5 text-right font-semibold">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {rows.map((it) => {
                  const kind = MEDIA_KINDS[it.kind];
                  const isEditing = editingId === it.id;
                  return (
                    <Fragment key={it.id}>
                      <tr className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-3">
                            {it.coverUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element -- school media
                              <img src={it.coverUrl} alt="" className="h-10 w-16 shrink-0 rounded-md object-cover" />
                            ) : (
                              <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                                <AppIcon name={kind.icon} className="h-5 w-5" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="line-clamp-1 font-medium">{it.title}</p>
                              <p className="line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                                {it.authorName ? `โดย ${it.authorName}` : "แอดมินโรงเรียน"}
                                {it.gradeLevels.length > 0 ? ` · ${it.gradeLevels.join(", ")}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            <AppIcon name={kind.icon} className="h-3 w-3" />
                            {kind.label}
                          </span>
                          {it.subjectGroup && <p className="mt-1 text-zinc-500 dark:text-zinc-400">{it.subjectGroup}</p>}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                          <div>วิว {fmt.format(it.viewCount)}</div>
                          <div>ไลค์ {fmt.format(it.likeCount)}</div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`rounded-full px-2 py-0.5 font-medium ${
                                it.published
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                  : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                              }`}
                            >
                              {it.published ? "เผยแพร่" : "ซ่อนอยู่"}
                            </span>
                            {it.pinned && (
                              <span className="rounded-full bg-blue-100 px-2 py-0.5 font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                ปักหมุด
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {it.externalUrl && (
                              <a
                                href={it.externalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="เปิดดูสื่อ"
                                aria-label="เปิดดูสื่อ"
                                className={iconBtnNeutral}
                              >
                                <AppIcon name="external" className="h-4 w-4" />
                              </a>
                            )}
                            {isAdmin && (
                              <>
                                <form action={toggleSchoolMediaPin.bind(null, schoolCode)}>
                                  <input type="hidden" name="id" value={it.id} />
                                  <input type="hidden" name="pinned" value={String(!it.pinned)} />
                                  <button
                                    title={it.pinned ? "เลิกปักหมุด" : "ปักหมุดบนสุด"}
                                    aria-label={it.pinned ? "เลิกปักหมุด" : "ปักหมุดบนสุด"}
                                    className={it.pinned ? iconBtnActiveBlue : iconBtnNeutral}
                                  >
                                    <AppIcon name="star" className="h-4 w-4" />
                                  </button>
                                </form>
                                <form action={toggleSchoolMediaPublished.bind(null, schoolCode)}>
                                  <input type="hidden" name="id" value={it.id} />
                                  <input type="hidden" name="published" value={String(!it.published)} />
                                  <button
                                    title={it.published ? "ซ่อนสื่อนี้" : "เผยแพร่สื่อนี้"}
                                    aria-label={it.published ? "ซ่อนสื่อนี้" : "เผยแพร่สื่อนี้"}
                                    className={it.published ? iconBtnNeutral : iconBtnActiveAmber}
                                  >
                                    <AppIcon name={it.published ? "eyeOff" : "eye"} className="h-4 w-4" />
                                  </button>
                                </form>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(isEditing ? null : it.id)}
                                  title={isEditing ? "ปิดฟอร์มแก้ไข" : "แก้ไขสื่อ"}
                                  aria-label={isEditing ? "ปิดฟอร์มแก้ไข" : "แก้ไขสื่อ"}
                                  className={isEditing ? iconBtnActiveBlue : iconBtnNeutral}
                                >
                                  <AppIcon name={isEditing ? "close" : "edit"} className="h-4 w-4" />
                                </button>
                                <form action={deleteSchoolMediaItem.bind(null, schoolCode)}>
                                  <input type="hidden" name="id" value={it.id} />
                                  <button title="ลบสื่อ" aria-label="ลบสื่อ" className={iconBtnDanger}>
                                    <AppIcon name="delete" className="h-4 w-4" />
                                  </button>
                                </form>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isAdmin && isEditing && (
                        <tr className="bg-zinc-50/80 dark:bg-zinc-950/80">
                          <td colSpan={5} className="p-4">
                            <SchoolMediaForm
                              schoolCode={schoolCode}
                              isAdmin
                              initial={{
                                id: it.id,
                                title: it.title,
                                summary: it.summary,
                                authorName: it.authorName,
                                kind: it.kind,
                                subjectGroup: it.subjectGroup,
                                gradeLevels: it.gradeLevels,
                                tags: it.tags,
                                externalUrl: it.externalUrl,
                                cover: it.coverKey && it.coverUrl ? { key: it.coverKey, url: it.coverUrl } : null,
                              }}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Pager
        page={safePage}
        totalPages={totalPages}
        from={total === 0 ? 0 : start + 1}
        to={Math.min(total, start + pageSize)}
        total={total}
        onPage={setPage}
      />
    </div>
  );
}

/**
 * Responsive row manager for picking & pinning central media items:
 * - Desktop (md+): compact 1-line table with icon action buttons
 * - Mobile (<md): 2-row list with full-width action toolbar on row 2
 */
export function CentralMediaTable({
  schoolCode,
  items,
}: {
  schoolCode: string;
  items: CentralMediaRow[];
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "picked" | "FREE" | "PAID">("all");
  const [pageSize, setPageSize] = useState(8);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (filter === "picked" && !it.picked) return false;
      if (filter === "FREE" && it.accessTier !== "FREE") return false;
      if (filter === "PAID" && it.accessTier === "FREE") return false;
      if (!q) return true;
      return [it.title, it.summary ?? "", it.subjectGroup ?? "", it.gradeLevels.join(" "), MEDIA_KINDS[it.kind].label]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [items, query, filter]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[200px] flex-1 max-w-md">
          <AppIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="ค้นหาสื่อส่วนกลาง…"
            className="w-full rounded-lg border border-zinc-300 bg-white py-1.5 pl-9 pr-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              ["all", "ทั้งหมด"],
              ["picked", "กำลังแสดง"],
              ["FREE", "ฟรี"],
              ["PAID", "พรีเมียม"],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setFilter(k);
                setPage(1);
              }}
              className={`rounded-full border px-2.5 py-1 font-medium transition-colors ${
                filter === k
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              {lbl}
            </button>
          ))}
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            aria-label="จำนวนรายการต่อหน้า"
            className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
          >
            {[5, 8, 15, 25].map((n) => (
              <option key={n} value={n}>
                หน้าละ {n}
              </option>
            ))}
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">
          ไม่พบสื่อส่วนกลางที่ตรงเงื่อนไข
        </p>
      ) : (
        <>
          {/* Mobile (< md): 2-row list */}
          <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 md:hidden dark:divide-zinc-800 dark:border-zinc-800">
            {rows.map((it) => {
              const kind = MEDIA_KINDS[it.kind];
              const tier = ACCESS_TIERS[it.accessTier];
              return (
                <div
                  key={it.id}
                  className={`space-y-2.5 p-3 ${it.picked ? "bg-blue-50/40 dark:bg-blue-950/20" : "bg-white dark:bg-zinc-900"}`}
                >
                  <div className="flex items-start gap-3">
                    {it.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- platform media
                      <img src={it.coverUrl} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                        <AppIcon name={kind.icon} className="h-5 w-5" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug">{it.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className={`rounded-full px-2 py-0.5 font-medium ${tier.tone}`}>{tier.label}</span>
                        <span className="text-zinc-500 dark:text-zinc-400">
                          วิว {fmt.format(it.viewCount)} · ไลค์ {fmt.format(it.likeCount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* แถว 2: ปุ่มจัดการบนมือถือ */}
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-zinc-100 pt-2 dark:border-zinc-800">
                    {it.allowed ? (
                      <>
                        <form action={toggleCentralMediaPick.bind(null, schoolCode)}>
                          <input type="hidden" name="centralMediaId" value={it.id} />
                          <input type="hidden" name="enable" value={String(!it.picked)} />
                          <button className={it.picked ? mobileBtnBlue : mobileBtnNeutral}>
                            <AppIcon name={it.picked ? "check" : "add"} className="h-4 w-4" />
                            {it.picked ? "กำลังแสดง (นำออก)" : "เพิ่มลงเว็บ"}
                          </button>
                        </form>
                        {it.pickId && (
                          <form action={toggleCentralMediaPin.bind(null, schoolCode)}>
                            <input type="hidden" name="pickId" value={it.pickId} />
                            <input type="hidden" name="pinned" value={String(!it.pinned)} />
                            <button className={it.pinned ? mobileBtnBlue : mobileBtnNeutral}>
                              <AppIcon name="star" className="h-4 w-4" /> {it.pinned ? "ปักหมุดอยู่" : "ปักหมุด"}
                            </button>
                          </form>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="inline-flex h-9 items-center gap-1 rounded-lg bg-amber-100 px-2.5 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                          <AppIcon name="lock" className="h-3.5 w-3.5" /> ติดต่อผู้ดูแลเปิดสิทธิ์
                        </span>
                        {it.previewUrl && (
                          <a href={it.previewUrl} target="_blank" rel="noopener noreferrer" className={mobileBtnNeutral}>
                            <AppIcon name="external" className="h-4 w-4" /> ตัวอย่าง
                          </a>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop (md+): compact 1-line table with icon action buttons */}
          <div className="hidden overflow-x-auto rounded-xl border border-zinc-200 md:block dark:border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">สื่อส่วนกลาง</th>
                  <th className="px-3 py-2.5 font-semibold">สิทธิ์ / ชนิด</th>
                  <th className="px-3 py-2.5 text-right font-semibold">วิว / ไลค์</th>
                  <th className="px-3 py-2.5 text-right font-semibold">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {rows.map((it) => {
                  const kind = MEDIA_KINDS[it.kind];
                  const tier = ACCESS_TIERS[it.accessTier];
                  return (
                    <tr
                      key={it.id}
                      className={
                        it.picked
                          ? "bg-blue-50/40 hover:bg-blue-50/70 dark:bg-blue-950/20 dark:hover:bg-blue-950/35"
                          : "hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40"
                      }
                    >
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-3">
                          {it.coverUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- platform media
                            <img src={it.coverUrl} alt="" className="h-10 w-16 shrink-0 rounded-md object-cover" />
                          ) : (
                            <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                              <AppIcon name={kind.icon} className="h-5 w-5" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="line-clamp-1 font-medium">{it.title}</p>
                            <p className="line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                              {[it.subjectGroup, it.gradeLevels.join(", ")].filter(Boolean).join(" · ") || "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`rounded-full px-2 py-0.5 font-medium ${tier.tone}`}>{tier.label}</span>
                          <span className="text-zinc-500 dark:text-zinc-400">{kind.label}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                        <div>วิว {fmt.format(it.viewCount)}</div>
                        <div>ไลค์ {fmt.format(it.likeCount)}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        {it.allowed ? (
                          <div className="inline-flex items-center gap-1">
                            <form action={toggleCentralMediaPick.bind(null, schoolCode)}>
                              <input type="hidden" name="centralMediaId" value={it.id} />
                              <input type="hidden" name="enable" value={String(!it.picked)} />
                              <button
                                title={it.picked ? "นำออกจากเว็บโรงเรียน" : "เพิ่มลงเว็บโรงเรียน"}
                                aria-label={it.picked ? "นำออกจากเว็บโรงเรียน" : "เพิ่มลงเว็บโรงเรียน"}
                                className={it.picked ? iconBtnActiveBlue : iconBtnNeutral}
                              >
                                <AppIcon name={it.picked ? "check" : "add"} className="h-4 w-4" />
                              </button>
                            </form>
                            {it.pickId && (
                              <form action={toggleCentralMediaPin.bind(null, schoolCode)}>
                                <input type="hidden" name="pickId" value={it.pickId} />
                                <input type="hidden" name="pinned" value={String(!it.pinned)} />
                                <button
                                  title={it.pinned ? "เลิกปักหมุด" : "ปักหมุดบนสุด"}
                                  aria-label={it.pinned ? "เลิกปักหมุด" : "ปักหมุดบนสุด"}
                                  className={it.pinned ? iconBtnActiveBlue : iconBtnNeutral}
                                >
                                  <AppIcon name="star" className="h-4 w-4" />
                                </button>
                              </form>
                            )}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <span
                              title="ติดต่อผู้ดูแลแพลตฟอร์มเพื่อเปิดสิทธิ์"
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-100 px-2 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-300"
                            >
                              <AppIcon name="lock" className="h-3.5 w-3.5" /> ล็อก
                            </span>
                            {it.previewUrl && (
                              <a
                                href={it.previewUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="ดูตัวอย่างสื่อ"
                                aria-label="ดูตัวอย่างสื่อ"
                                className={iconBtnNeutral}
                              >
                                <AppIcon name="external" className="h-4 w-4" />
                              </a>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Pager
        page={safePage}
        totalPages={totalPages}
        from={total === 0 ? 0 : start + 1}
        to={Math.min(total, start + pageSize)}
        total={total}
        onPage={setPage}
      />
    </div>
  );
}
