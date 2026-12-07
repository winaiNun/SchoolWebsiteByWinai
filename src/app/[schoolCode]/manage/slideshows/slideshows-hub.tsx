"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/icons/registry";
import { EmptyState } from "@/components/backoffice/ui";
import { adoptCentralSlideshowAction, adoptDistrictSlideshowAction } from "./actions";

export type OwnSlideshowCard = {
  id: string;
  name: string;
  coverUrl: string | null;
  aspectLabel: string;
  effectLabel: string;
  intervalLabel: string;
  slideCount: number;
  liveCount: number;
  pages: string[];
  shareWithChildren: boolean;
  sourceLabel?: string;
  sourceCentralId?: string;
  sourceSlideshowId?: string;
};

export type CatalogSlideshowCard = {
  id: string;
  name: string;
  category: string;
  description?: string;
  coverUrl: string | null;
  aspectLabel: string;
  effectLabel: string;
  slideCount: number;
};

export function SlideshowsHub({
  schoolCode,
  ownShows,
  centralShows,
  districtShows,
  parentDistrictName,
}: {
  schoolCode: string;
  ownShows: OwnSlideshowCard[];
  centralShows: CatalogSlideshowCard[];
  districtShows: CatalogSlideshowCard[];
  parentDistrictName: string | null;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"own" | "central" | "district">("own");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  const adoptedCentralIds = new Set(ownShows.map((s) => s.sourceCentralId).filter(Boolean));
  const adoptedDistrictIds = new Set(ownShows.map((s) => s.sourceSlideshowId).filter(Boolean));

  const adoptCentral = (id: string) => {
    setNotice(null);
    startTransition(async () => {
      const res = await adoptCentralSlideshowAction(schoolCode, id);
      setNotice(res.ok ?? res.error ?? null);
      if (res.ok) setTab("own");
      router.refresh();
    });
  };

  const adoptDistrict = (id: string) => {
    setNotice(null);
    startTransition(async () => {
      const res = await adoptDistrictSlideshowAction(schoolCode, id);
      setNotice(res.ok ?? res.error ?? null);
      if (res.ok) setTab("own");
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setTab("own")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            tab === "own"
              ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
              : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
          }`}
        >
          ชุดสไลด์ของเว็บไซต์นี้ ({ownShows.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("central")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            tab === "central"
              ? "bg-indigo-700 text-white"
              : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
          }`}
        >
          <AppIcon name="globe" className="h-4 w-4" />
          คลังกลางแพลตฟอร์ม ({centralShows.length})
        </button>
        {parentDistrictName && (
          <button
            type="button"
            onClick={() => setTab("district")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              tab === "district"
                ? "bg-emerald-700 text-white"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
            }`}
          >
            <AppIcon name="map" className="h-4 w-4" />
            สไลด์จากเขตพื้นที่ต้นสังกัด ({districtShows.length})
          </button>
        )}
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          ✓ {notice}
        </div>
      )}

      {tab === "own" &&
        (ownShows.length === 0 ? (
          <EmptyState icon="film" title="ยังไม่มีชุดสไลด์" description="ตั้งชื่อแล้วกด “สร้างชุดสไลด์” ด้านบน หรือดึงจากคลังกลางมาใช้งานได้ทันที" />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ownShows.map((sh) => (
              <li key={sh.id}>
                <Link
                  href={`/${schoolCode}/manage/slideshows/${sh.id}`}
                  className="group flex h-full flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-blue-700"
                >
                  <div className="relative h-28 bg-zinc-100 dark:bg-zinc-800">
                    {sh.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- our media
                      <img src={sh.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                    ) : (
                      <AppIcon name="film" className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 opacity-30" />
                    )}
                    <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white backdrop-blur-sm">
                      {sh.aspectLabel}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-semibold group-hover:text-blue-700 dark:group-hover:text-blue-400">{sh.name}</p>
                      {sh.shareWithChildren && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          แชร์ให้โรงเรียนในสังกัด
                        </span>
                      )}
                      {sh.sourceLabel && (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          จาก: {sh.sourceLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {sh.slideCount} สไลด์ · แสดงอยู่ {sh.liveCount} · {sh.effectLabel} · {sh.intervalLabel}
                    </p>
                    <p className="mt-auto pt-1.5 text-[11px]">
                      {sh.pages.length ? (
                        <span className="text-emerald-700 dark:text-emerald-400">แสดงที่: {sh.pages.join(", ")}</span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400">ยังไม่ได้วางในหน้าใด</span>
                      )}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ))}

      {tab === "central" && (
        <CatalogSlideshowGrid
          items={centralShows}
          adoptedIds={adoptedCentralIds}
          busy={busy}
          emptyText="ยังไม่มีชุดสไลด์จากคลังกลางแพลตฟอร์มในขณะนี้"
          onAdopt={adoptCentral}
        />
      )}

      {tab === "district" && (
        <CatalogSlideshowGrid
          items={districtShows}
          adoptedIds={adoptedDistrictIds}
          busy={busy}
          emptyText={`ยังไม่มีชุดสไลด์ที่ ${parentDistrictName ?? "เขตพื้นที่ต้นสังกัด"} แชร์ให้โรงเรียนในสังกัด`}
          onAdopt={adoptDistrict}
        />
      )}
    </div>
  );
}

function CatalogSlideshowGrid({
  items,
  adoptedIds,
  busy,
  emptyText,
  onAdopt,
}: {
  items: CatalogSlideshowCard[];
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
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((sh) => {
        const already = adoptedIds.has(sh.id);
        return (
          <div key={sh.id} className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="relative h-28 bg-zinc-100 dark:bg-zinc-800">
              {sh.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={sh.coverUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <AppIcon name="film" className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 opacity-30" />
              )}
              <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white backdrop-blur-sm">
                {sh.category}
              </span>
              <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white backdrop-blur-sm">
                {sh.aspectLabel}
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate text-sm font-semibold">{sh.name}</p>
                {already && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    ✓ ดึงแล้ว
                  </span>
                )}
              </div>
              {sh.description && <p className="line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">{sh.description}</p>}
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {sh.slideCount} สไลด์ · {sh.effectLabel}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => onAdopt(sh.id)}
                className="mt-auto rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {already ? "+ ดึงสำเนาเพิ่ม" : "+ ดึงไปใช้งาน"}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
