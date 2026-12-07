"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitWithoutReset } from "@/lib/form-submit";
import { confirmDialog } from "@/components/confirm-dialog";
import { ImageField } from "@/components/media/image-field";
import { AppIcon, type IconName } from "@/components/icons/registry";
import {
  ESERVICE_CATEGORIES,
  ESERVICE_COLORS,
  ESERVICE_HOME_MODES,
  ESERVICE_ICON_CHOICES,
  ESERVICE_STYLES,
  type EServiceHomeMode,
  type EServiceStyle,
} from "@/core/e-services/meta";
import {
  deleteSchoolEServiceAction,
  pickCentralEServiceAction,
  pickDistrictEServiceAction,
  reorderSchoolEServicesAction,
  saveEServiceHomeModeAction,
  saveEServiceStyleAction,
  saveSchoolEServiceAction,
  toggleEServiceDelegationAction,
  toggleSchoolEServiceAction,
  type SchoolEServiceState,
} from "./actions";

export type SchoolEServiceRow = {
  id: string;
  centralServiceId: string | null;
  title: string;
  description: string | null;
  category: string;
  iconType: "ICON" | "IMAGE";
  iconName: IconName;
  iconColor: string;
  iconKey: string | null;
  iconUrl: string | null;
  url: string;
  accessMode: "PUBLIC" | "AUTH_REQUIRED";
  openNewTab: boolean;
  showOnHome: boolean;
  showInPopup: boolean;
  enabled: boolean;
  shareWithChildren?: boolean;
  sourceLabel?: string;
};

export type CentralPickOption = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  iconType: "ICON" | "IMAGE";
  iconName: IconName;
  iconColor: string;
  iconUrl: string | null;
  url: string;
  accessMode: "PUBLIC" | "AUTH_REQUIRED";
  picked: boolean;
};

export type EServiceTeacherRow = {
  id: string;
  name: string;
  username: string;
  delegated: boolean;
};

const field = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const card = "rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900";

const PAGE_SIZE = 10;
const CATALOG_PAGE_SIZE = 12;

export function SchoolEServiceManager({
  schoolCode,
  items,
  centralItems,
  districtItems,
  parentDistrictName,
  isDistrict,
  iconStyle: initialStyle,
  homeMode: initialHomeMode,
  isAdmin,
  teachers,
}: {
  schoolCode: string;
  items: SchoolEServiceRow[];
  centralItems: CentralPickOption[];
  districtItems: CentralPickOption[];
  parentDistrictName: string | null;
  isDistrict: boolean;
  iconStyle: EServiceStyle;
  homeMode: EServiceHomeMode;
  isAdmin: boolean;
  teachers: EServiceTeacherRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"mine" | "central" | "district">("mine");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [style, setStyle] = useState<EServiceStyle>(initialStyle);
  const [homeMode, setHomeMode] = useState<EServiceHomeMode>(initialHomeMode);
  const [editing, setEditing] = useState<SchoolEServiceRow | "new" | null>(null);
  const [pending, start] = useTransition();

  const q = query.trim().toLowerCase();
  const filteredMine = q
    ? items.filter((it) => it.title.toLowerCase().includes(q) || it.category.toLowerCase().includes(q) || it.url.toLowerCase().includes(q))
    : items;
  const mineTotalPages = Math.max(1, Math.ceil(filteredMine.length / PAGE_SIZE));
  const safeMinePage = Math.min(page, mineTotalPages);
  const pagedMine = filteredMine.slice((safeMinePage - 1) * PAGE_SIZE, safeMinePage * PAGE_SIZE);

  const filteredCentral = q
    ? centralItems.filter((c) => c.title.toLowerCase().includes(q) || c.category.toLowerCase().includes(q))
    : centralItems;
  const centralTotalPages = Math.max(1, Math.ceil(filteredCentral.length / CATALOG_PAGE_SIZE));
  const safeCentralPage = Math.min(page, centralTotalPages);
  const pagedCentral = filteredCentral.slice((safeCentralPage - 1) * CATALOG_PAGE_SIZE, safeCentralPage * CATALOG_PAGE_SIZE);

  const filteredDistrict = q
    ? districtItems.filter((d) => d.title.toLowerCase().includes(q) || d.category.toLowerCase().includes(q))
    : districtItems;
  const districtTotalPages = Math.max(1, Math.ceil(filteredDistrict.length / CATALOG_PAGE_SIZE));
  const safeDistrictPage = Math.min(page, districtTotalPages);
  const pagedDistrict = filteredDistrict.slice((safeDistrictPage - 1) * CATALOG_PAGE_SIZE, safeDistrictPage * CATALOG_PAGE_SIZE);

  const switchTab = (next: "mine" | "central" | "district") => {
    setTab(next);
    setPage(1);
  };

  const move = (i: number, delta: -1 | 1) => {
    const ids = items.map((x) => x.id);
    [ids[i], ids[i + delta]] = [ids[i + delta], ids[i]];
    start(async () => {
      await reorderSchoolEServicesAction(schoolCode, ids);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Visual Style Selector (4 styles) */}
      <section className={card}>
        <p className="mb-2.5 text-sm font-semibold">สไตล์ไอคอน E-Service (ใช้ทั้งหน้าแรกและป๊อปอัป)</p>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(ESERVICE_STYLES) as EServiceStyle[]).map((st) => {
            const active = style === st;
            return (
              <button
                key={st}
                type="button"
                disabled={pending}
                onClick={() => {
                  setStyle(st);
                  start(async () => {
                    await saveEServiceStyleAction(schoolCode, st);
                    router.refresh();
                  });
                }}
                className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                  active
                    ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-600 dark:bg-blue-950/40"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                }`}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[26%]"
                  style={
                    st === "glass"
                      ? {
                          color: "#2563eb",
                          background: "linear-gradient(145deg, rgba(37,99,235,0.22), rgba(255,255,255,0.45))",
                          border: "1px solid rgba(37,99,235,0.3)",
                          boxShadow: "0 6px 14px -4px rgba(37,99,235,0.35), inset 0 1px 1px rgba(255,255,255,0.8)",
                        }
                      : st === "soft"
                        ? { color: "#2563eb", backgroundColor: "rgba(37,99,235,0.14)" }
                        : st === "outline"
                          ? { color: "#2563eb", border: "1.75px solid rgba(37,99,235,0.55)" }
                          : { color: "#fff", background: "linear-gradient(145deg, #2563eb, #1d4ed8)" }
                  }
                >
                  <AppIcon name="modules" className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">{ESERVICE_STYLES[st].label}</span>
                  <span className="block truncate text-[11px] text-zinc-500">{ESERVICE_STYLES[st].hint}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <p className="mb-2 text-sm font-semibold">รูปแบบการแสดงบนหน้าแรก</p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(Object.keys(ESERVICE_HOME_MODES) as EServiceHomeMode[]).map((m) => {
              const active = homeMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setHomeMode(m);
                    start(async () => {
                      await saveEServiceHomeModeAction(schoolCode, m);
                      router.refresh();
                    });
                  }}
                  className={`flex flex-col rounded-xl border px-3.5 py-2.5 text-left transition ${
                    active
                      ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-600 dark:bg-blue-950/40"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                  }`}
                >
                  <span className="text-xs font-semibold">{ESERVICE_HOME_MODES[m].label}</span>
                  <span className="mt-0.5 text-[11px] text-zinc-500">{ESERVICE_HOME_MODES[m].hint}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
      {/* Tabs + Add button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-zinc-100 p-1 text-sm dark:bg-zinc-800">
          <button
            type="button"
            onClick={() => switchTab("mine")}
            className={`rounded-lg px-3.5 py-1.5 font-medium transition ${
              tab === "mine" ? "bg-white shadow-sm dark:bg-zinc-700" : "opacity-70 hover:opacity-100"
            }`}
          >
            บริการของเว็บไซต์นี้ ({items.length})
          </button>
          <button
            type="button"
            onClick={() => switchTab("central")}
            className={`rounded-lg px-3.5 py-1.5 font-medium transition ${
              tab === "central" ? "bg-white shadow-sm dark:bg-zinc-700" : "opacity-70 hover:opacity-100"
            }`}
          >
            เลือกจากส่วนกลาง ({centralItems.length})
          </button>
          {parentDistrictName && (
            <button
              type="button"
              onClick={() => switchTab("district")}
              className={`rounded-lg px-3.5 py-1.5 font-medium transition ${
                tab === "district"
                  ? "bg-emerald-700 text-white shadow-sm"
                  : "text-emerald-700 opacity-85 hover:opacity-100 dark:text-emerald-300"
              }`}
            >
              จากเขตพื้นที่ต้นสังกัด ({districtItems.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="ค้นหาชื่อบริการ / หมวด…"
            className="w-48 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm sm:w-56 dark:border-zinc-700 dark:bg-zinc-900"
          />
          {tab === "mine" && editing !== "new" && (
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              + เพิ่มบริการใหม่
            </button>
          )}
        </div>
      </div>

      {tab === "mine" && editing && (
        <SchoolEServiceForm
          key={editing === "new" ? "new" : editing.id}
          schoolCode={schoolCode}
          isDistrict={isDistrict}
          item={editing === "new" ? undefined : editing}
          onDone={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      {tab === "mine" ? (
        <section className={`${card} ${pending ? "opacity-60" : ""}`}>
          {filteredMine.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              {q ? "ไม่พบบริการที่ตรงกับคำค้นหา" : "ยังไม่มีบริการ E-Service — กด “+ เพิ่มบริการใหม่” หรือสลับไปแท็บ “เลือกจากส่วนกลาง”"}
            </p>
          ) : (
            <>
              <ol className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {pagedMine.map((it) => {
                  const realIndex = items.findIndex((x) => x.id === it.id);
                  return (
                    <li key={it.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                      <span className="w-6 text-center text-xs text-zinc-400">{realIndex + 1}</span>
                      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[24%] shadow-sm">
                        {it.iconType === "IMAGE" && it.iconUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- app icon
                          <img src={it.iconUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span
                            className="flex h-full w-full items-center justify-center text-white"
                            style={{ backgroundColor: it.iconColor }}
                          >
                            <AppIcon name={it.iconName} className="h-5 w-5" />
                          </span>
                        )}
                        {it.accessMode === "AUTH_REQUIRED" && (
                          <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-amber-400 px-0.5 text-[9px]">🔒</span>
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate font-semibold">{it.title}</p>
                          {it.sourceLabel && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              จาก: {it.sourceLabel}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-zinc-500">
                          {it.category} · {it.url}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={it.showOnHome}
                            disabled={pending}
                            onChange={(e) =>
                              start(async () => {
                                await toggleSchoolEServiceAction(schoolCode, it.id, "showOnHome", e.target.checked);
                                router.refresh();
                              })
                            }
                          />
                          หน้าแรก
                        </label>
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={it.showInPopup}
                            disabled={pending}
                            onChange={(e) =>
                              start(async () => {
                                await toggleSchoolEServiceAction(schoolCode, it.id, "showInPopup", e.target.checked);
                                router.refresh();
                              })
                            }
                          />
                          ป๊อปอัป
                        </label>
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={it.enabled}
                            disabled={pending}
                            onChange={(e) =>
                              start(async () => {
                                await toggleSchoolEServiceAction(schoolCode, it.id, "enabled", e.target.checked);
                                router.refresh();
                              })
                            }
                          />
                          เปิด
                        </label>
                        {isDistrict && (
                          <label className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <input
                              type="checkbox"
                              checked={Boolean(it.shareWithChildren)}
                              disabled={pending}
                              onChange={(e) =>
                                start(async () => {
                                  await toggleSchoolEServiceAction(schoolCode, it.id, "shareWithChildren", e.target.checked);
                                  router.refresh();
                                })
                              }
                            />
                            แชร์ให้โรงเรียน
                          </label>
                        )}
                        <button
                          type="button"
                          disabled={realIndex <= 0 || pending}
                          onClick={() => move(realIndex, -1)}
                          className="rounded px-1.5 py-1 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                          aria-label="เลื่อนขึ้น"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={realIndex >= items.length - 1 || pending}
                          onClick={() => move(realIndex, 1)}
                          className="rounded px-1.5 py-1 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                          aria-label="เลื่อนลง"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(it)}
                          className="rounded-md border border-zinc-300 px-2.5 py-1 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                        >
                          แก้ไข
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={async () => {
                            if (!(await confirmDialog({ title: `ลบ “${it.title}”?`, message: "ลบออกจากรายการ E-Service ของโรงเรียน", confirmText: "ลบ" }))) return;
                            start(async () => {
                              await deleteSchoolEServiceAction(schoolCode, it.id);
                              router.refresh();
                            });
                          }}
                          className="rounded-md px-2 py-1 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                        >
                          ลบ
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <PaginationBar
                page={safeMinePage}
                totalPages={mineTotalPages}
                totalItems={filteredMine.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </>
          )}
        </section>
      ) : tab === "central" ? (
        <section className={`${card} ${pending ? "opacity-60" : ""}`}>
          <p className="mb-4 text-xs text-zinc-500">
            คลิก “+ นำมาใช้” เพื่อดึงบริการมาตรฐานจากส่วนกลางลงเว็บไซต์โรงเรียน (หลังดึงแล้วสามารถปรับชื่อ ไอคอน หรือจัดลำดับได้อิสระ)
          </p>
          <CatalogEServiceGrid
            items={pagedCentral}
            pending={pending}
            emptyText="ไม่พบบริการส่วนกลางที่ตรงกับคำค้นหา"
            onPick={(id) =>
              start(async () => {
                await pickCentralEServiceAction(schoolCode, id);
                router.refresh();
              })
            }
          />
          <PaginationBar
            page={safeCentralPage}
            totalPages={centralTotalPages}
            totalItems={filteredCentral.length}
            pageSize={CATALOG_PAGE_SIZE}
            onPageChange={setPage}
          />
        </section>
      ) : (
        <section className={`${card} ${pending ? "opacity-60" : ""}`}>
          <p className="mb-4 text-xs text-zinc-500">
            บริการ E-Service ที่ <b>{parentDistrictName}</b> แชร์ให้โรงเรียนในสังกัด — คลิก “+ นำมาใช้” เพื่อเพิ่มลงเว็บไซต์โรงเรียนทันที
          </p>
          <CatalogEServiceGrid
            items={pagedDistrict}
            pending={pending}
            emptyText={`ยังไม่มีบริการที่ ${parentDistrictName ?? "เขตพื้นที่ต้นสังกัด"} แชร์ให้โรงเรียนในสังกัด`}
            onPick={(id) =>
              start(async () => {
                await pickDistrictEServiceAction(schoolCode, id);
                router.refresh();
              })
            }
          />
          <PaginationBar
            page={safeDistrictPage}
            totalPages={districtTotalPages}
            totalItems={filteredDistrict.length}
            pageSize={CATALOG_PAGE_SIZE}
            onPageChange={setPage}
          />
        </section>
      )}

      {/* Delegated permissions (SCHOOL_ADMIN only) */}
      {isAdmin && (
        <section className={card}>
          <h2 className="font-semibold">มอบหมายสิทธิ์ให้ครู / บุคลากรจัดการ E-Service แทนแอดมิน</h2>
          <p className="mb-3 text-xs text-zinc-500">
            ครูที่ได้รับมอบหมายจะเห็นเมนู “บริการ E-Service” และสามารถเพิ่ม/แก้ไข/จัดเรียงไอคอนบริการได้ทันที
          </p>
          {teachers.length === 0 ? (
            <p className="text-sm text-zinc-500">ยังไม่มีบัญชีครูที่ผูกบัญชีแล้ว (เพิ่มได้ที่เมนู ผู้ใช้)</p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {teachers.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                  <span>
                    <strong className="font-medium">{t.name}</strong>{" "}
                    <span className="text-xs text-zinc-500">@{t.username}</span>
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3 py-1 text-xs font-medium has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50 has-[:checked]:text-emerald-800 dark:border-zinc-700 dark:has-[:checked]:bg-emerald-950/40 dark:has-[:checked]:text-emerald-300">
                    <input
                      type="checkbox"
                      defaultChecked={t.delegated}
                      disabled={pending}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        start(async () => {
                          await toggleEServiceDelegationAction(schoolCode, t.id, checked);
                          router.refresh();
                        });
                      }}
                    />
                    {t.delegated ? "ได้รับสิทธิ์จัดการ E-Service แล้ว" : "มอบหมายสิทธิ์"}
                  </label>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function SchoolEServiceForm({
  schoolCode,
  isDistrict,
  item,
  onDone,
}: {
  schoolCode: string;
  isDistrict: boolean;
  item?: SchoolEServiceRow;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState<SchoolEServiceState, FormData>(saveSchoolEServiceAction, {});
  const [iconType, setIconType] = useState<"ICON" | "IMAGE">(item?.iconType ?? "ICON");
  const [iconName, setIconName] = useState<IconName>(item?.iconName ?? "globe");
  const [iconColor, setIconColor] = useState(item?.iconColor ?? "#2563eb");
  const [uploaded, setUploaded] = useState<{ key: string; url: string } | null>(
    item?.iconKey && item.iconUrl ? { key: item.iconKey, url: item.iconUrl } : null,
  );

  useEffect(() => {
    if (state.ok) onDone();
  }, [state.ok, onDone]);

  return (
    <form onSubmit={submitWithoutReset(action)} className={`${card} flex flex-col gap-4 border-blue-200 dark:border-blue-900`}>
      <input type="hidden" name="schoolCode" value={schoolCode} />
      {item && <input type="hidden" name="id" value={item.id} />}
      <input type="hidden" name="iconType" value={iconType} />
      <input type="hidden" name="iconName" value={iconName} />
      <input type="hidden" name="iconColor" value={iconColor} />
      <input type="hidden" name="iconKey" value={uploaded?.key ?? ""} />

      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[24%] shadow-md">
          {iconType === "IMAGE" && uploaded ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview
            <img src={uploaded.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <span
              className="flex h-full w-full items-center justify-center text-white"
              style={{ background: `linear-gradient(145deg, ${iconColor}, color-mix(in srgb, ${iconColor} 72%, black))` }}
            >
              <AppIcon name={iconName} className="h-7 w-7" />
            </span>
          )}
        </span>
        <div>
          <h2 className="font-semibold">{item ? "แก้ไขบริการ E-Service" : "เพิ่มบริการ E-Service ใหม่"}</h2>
          <p className="text-xs text-zinc-500">ตัวอย่างไอคอนสไตล์แอปมือถือที่จะแสดงบนหน้าแรกและป๊อปอัป</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          ชื่อบริการ (สั้นกระชับ) *
          <input name="title" required maxLength={80} defaultValue={item?.title ?? ""} placeholder="เช่น ระบบแจ้งซ่อม, คำสั่งโรงเรียน" className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          หมวดหมู่
          <select name="category" defaultValue={item?.category ?? ESERVICE_CATEGORIES[0]} className={field}>
            {ESERVICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          ลิงก์ปลายทาง (ภายในเช่น /orders, /manage/news หรือภายนอก https://...) *
          <input name="url" required maxLength={600} defaultValue={item?.url ?? ""} placeholder="/orders หรือ https://..." className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          คำอธิบายสั้น ๆ (ไม่บังคับ)
          <input name="description" maxLength={200} defaultValue={item?.description ?? ""} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          สิทธิ์การเข้าถึง
          <select name="accessMode" defaultValue={item?.accessMode ?? "PUBLIC"} className={field}>
            <option value="PUBLIC">สาธารณะ (เข้าได้ทันที)</option>
            <option value="AUTH_REQUIRED">ต้องเข้าสู่ระบบ (พาไปหน้าล็อกอินก่อน)</option>
          </select>
        </label>
        <div className="flex flex-wrap items-end gap-4 pb-2 text-sm">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" name="showOnHome" defaultChecked={item?.showOnHome ?? true} /> หน้าแรก
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" name="showInPopup" defaultChecked={item?.showInPopup ?? true} /> ป๊อปอัป
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" name="openNewTab" defaultChecked={item?.openNewTab ?? false} /> แท็บใหม่
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" name="enabled" defaultChecked={item?.enabled ?? true} /> เปิดใช้
          </label>
        </div>
      </div>

      {/* Icon selector: Built-in OR Upload */}
      <div className="space-y-3 rounded-xl bg-zinc-50 p-3.5 dark:bg-zinc-950">
        <div className="flex gap-2 text-sm">
          <button
            type="button"
            onClick={() => setIconType("ICON")}
            className={`rounded-lg border px-3 py-1.5 font-medium ${iconType === "ICON" ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" : "border-zinc-300 dark:border-zinc-700"}`}
          >
            ใช้ไอคอนในระบบ
          </button>
          <button
            type="button"
            onClick={() => setIconType("IMAGE")}
            className={`rounded-lg border px-3 py-1.5 font-medium ${iconType === "IMAGE" ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" : "border-zinc-300 dark:border-zinc-700"}`}
          >
            อัปโหลดรูปไอคอน (1:1)
          </button>
        </div>

        {iconType === "ICON" ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {ESERVICE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setIconColor(c.hex)}
                  className={`h-7 w-7 rounded-full ring-offset-2 ${iconColor === c.hex ? "ring-2 ring-blue-600" : ""}`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {ESERVICE_ICON_CHOICES.map((ic) => (
                <button
                  key={ic.name}
                  type="button"
                  onClick={() => setIconName(ic.name)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${iconName === ic.name ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" : "border-zinc-200 dark:border-zinc-800"}`}
                >
                  <AppIcon name={ic.name} className="h-4 w-4" />
                  {ic.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ImageField
            name=""
            label="อัปโหลดภาพไอคอน (1:1 PNG/WebP/JPG)"
            uploadUrl={`/${schoolCode}/manage/upload`}
            preset="eServiceIcon"
            initial={uploaded}
            value={uploaded}
            onChange={setUploaded}
            previewClassName="h-20 w-20 rounded-2xl object-cover"
          />
        )}
      </div>

      {isDistrict && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <input type="checkbox" name="shareWithChildren" defaultChecked={Boolean(item?.shareWithChildren)} />
          แชร์บริการนี้ให้โรงเรียนในสังกัดเขตพื้นที่กดนำไปใช้งานได้
        </label>
      )}

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <div className="flex gap-2">
        <button disabled={pending} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : "บันทึกบริการ"}
        </button>
        <button type="button" onClick={onDone} className="rounded-lg px-4 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
          ยกเลิก
        </button>
      </div>
    </form>
  );
}

function CatalogEServiceGrid({
  items,
  pending,
  emptyText,
  onPick,
}: {
  items: CentralPickOption[];
  pending: boolean;
  emptyText: string;
  onPick: (id: string) => void;
}) {
  if (items.length === 0) {
    return <p className="py-10 text-center text-sm text-zinc-500">{emptyText}</p>;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((c) => (
        <div key={c.id} className="flex items-start gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[24%] shadow-sm">
            {c.iconType === "IMAGE" && c.iconUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- catalog icon
              <img src={c.iconUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-white" style={{ backgroundColor: c.iconColor }}>
                <AppIcon name={c.iconName} className="h-6 w-6" />
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{c.title}</p>
            <p className="truncate text-xs text-zinc-500">
              {c.category} · {c.accessMode === "AUTH_REQUIRED" ? "🔒 ต้องล็อกอิน" : "สาธารณะ"}
            </p>
            {c.description && <p className="mt-0.5 line-clamp-1 text-xs text-zinc-400">{c.description}</p>}
            <div className="mt-2">
              {c.picked ? (
                <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  ✓ นำมาใช้แล้ว
                </span>
              ) : (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onPick(c.id)}
                  className="rounded-lg bg-blue-700 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  + นำมาใช้
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (p: number) => void;
}) {
  if (totalItems <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalItems);
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-zinc-800">
      <span>
        แสดง {from}–{to} จาก {totalItems} รายการ (หน้า {page} / {totalPages})
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-zinc-300 px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          ← ก่อนหน้า
        </button>
        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`min-w-7 rounded-lg px-2 py-1 font-semibold ${
              p === page
                ? "bg-blue-700 text-white"
                : "border border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-zinc-300 px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          ถัดไป →
        </button>
      </div>
    </div>
  );
}
