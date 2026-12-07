"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { submitWithoutReset } from "@/lib/form-submit";
import { confirmDialog } from "@/components/confirm-dialog";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import {
  formatOrderDate,
  ORDER_CATEGORIES,
  ORDER_NUMERAL_MODES,
  shouldUseThaiNumerals,
  toArabicDigits,
  toThaiDigits,
  type OrderNumeralMode,
} from "@/core/orders/meta";
import {
  adoptDistrictOrderAction,
  deleteOrderAction,
  saveOrderAction,
  saveOrdersDefaultNumeralAction,
  toggleOrderDelegationAction,
  toggleOrderPublishedAction,
  type OrderFormState,
} from "./actions";

export type ManageOrderRow = {
  id: string;
  orderNumber: string;
  orderYear: number;
  orderDate: string; // YYYY-MM-DD
  title: string;
  category: string;
  driveUrl: string | null;
  fileKey: string | null;
  fileUrl: string | null;
  fileName: string | null;
  note: string | null;
  numeralMode: OrderNumeralMode;
  published: boolean;
  viewCount: number;
  shareWithChildren?: boolean;
  sourceLabel?: string;
};

export type DistrictOrderRow = {
  id: string;
  orderNumber: string;
  orderYear: number;
  orderDate: string;
  title: string;
  category: string;
  docUrl: string | null;
  docKind: "pdf" | "drive";
  note: string | null;
  adopted: boolean;
};

export type TeacherMemberRow = {
  id: string;
  name: string;
  username: string;
  position: string | null;
  delegatedOrders: boolean;
};

export type StaffWithoutAccountRow = {
  id: string;
  name: string;
  position: string | null;
};

const field = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const card = "rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900";

export function OrdersManager({
  schoolCode,
  orders,
  districtOrders = [],
  parentDistrictName = null,
  isDistrict = false,
  schoolDefaultThai,
  isAdmin,
  teachers,
  staffWithoutAccount,
}: {
  schoolCode: string;
  orders: ManageOrderRow[];
  districtOrders?: DistrictOrderRow[];
  parentDistrictName?: string | null;
  isDistrict?: boolean;
  schoolDefaultThai: boolean;
  isAdmin: boolean;
  teachers: TeacherMemberRow[];
  staffWithoutAccount: StaffWithoutAccountRow[];
}) {
  const router = useRouter();
  const [sourceTab, setSourceTab] = useState<"mine" | "district">("mine");
  const [editing, setEditing] = useState<ManageOrderRow | "new" | null>(null);
  const [defaultThai, setDefaultThai] = useState(schoolDefaultThai);
  const [q, setQ] = useState("");
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const [catFilter, setCatFilter] = useState<string>("ALL");
  const [pending, start] = useTransition();

  const years = useMemo(() => [...new Set(orders.map((o) => o.orderYear))].sort((a, b) => b - a), [orders]);
  const categories = useMemo(() => [...new Set([...ORDER_CATEGORIES, ...orders.map((o) => o.category)])], [orders]);

  const filtered = useMemo(() => {
    const term = toArabicDigits(q.trim()).toLowerCase();
    return orders.filter((o) => {
      if (yearFilter !== "ALL" && String(o.orderYear) !== yearFilter) return false;
      if (catFilter !== "ALL" && o.category !== catFilter) return false;
      if (!term) return true;
      return (
        toArabicDigits(o.orderNumber).toLowerCase().includes(term) ||
        o.title.toLowerCase().includes(term) ||
        (o.note ?? "").toLowerCase().includes(term)
      );
    });
  }, [orders, q, yearFilter, catFilter]);

  return (
    <div className="flex flex-col gap-5">
      {/* Top bar: Default Thai numeral setting + Add button */}
      <div className={`${card} flex flex-wrap items-center justify-between gap-4`}>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={defaultThai}
            disabled={pending}
            onChange={(e) => {
              const next = e.target.checked;
              setDefaultThai(next);
              start(async () => {
                await saveOrdersDefaultNumeralAction(schoolCode, next);
                router.refresh();
              });
            }}
          />
          <span>
            <strong className="font-semibold">แสดงเป็นเลขไทย (๑๒๓) เป็นค่าเริ่มต้นทั้งหน้าเว็บ</strong>
            <span className="block text-xs text-zinc-500 dark:text-zinc-400">
              คำสั่งที่ตั้ง “ตามค่าเริ่มต้นของโรงเรียน” จะแสดงเลขที่และวันที่เป็น {defaultThai ? "๑๒๕/๒๕๖๙ · ๖ ธ.ค. ๒๕๖๙" : "125/2569 · 6 ธ.ค. 2569"} (ปรับแยกทีละคำสั่งได้)
            </span>
          </span>
        </label>

        {editing !== "new" && (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            + เพิ่มคำสั่งใหม่
          </button>
        )}
      </div>

      {/* Add / Edit Form */}
      {editing && (
        <OrderForm
          key={editing === "new" ? "new" : editing.id}
          schoolCode={schoolCode}
          isDistrict={isDistrict}
          order={editing === "new" ? undefined : editing}
          schoolDefaultThai={defaultThai}
          onDone={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      {/* Source Tabs when school belongs to an Education Area */}
      {parentDistrictName && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSourceTab("mine")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              sourceTab === "mine"
                ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            คำสั่งของโรงเรียน ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setSourceTab("district")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              sourceTab === "district"
                ? "bg-emerald-700 text-white"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
            }`}
          >
            คำสั่งจากเขตพื้นที่ต้นสังกัด ({districtOrders.length})
          </button>
        </div>
      )}

      {/* District Shared Orders Tab */}
      {sourceTab === "district" && parentDistrictName && (
        <section className={`${card} border-emerald-200 bg-emerald-50/25 dark:border-emerald-900/60 dark:bg-emerald-950/15`}>
          <p className="mb-3 text-xs text-zinc-600 dark:text-zinc-400">
            คำสั่งและหนังสือราชการที่ <b>{parentDistrictName}</b> ส่งแจ้งโรงเรียนในสังกัด — เปิดดูไฟล์ได้ทันที หรือกด “+ คัดลอกเข้าคำสั่งโรงเรียน” เพื่อเผยแพร่ต่อบนเว็บโรงเรียน
          </p>
          {districtOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">ยังไม่มีคำสั่งที่ {parentDistrictName} แชร์ให้โรงเรียนในสังกัด</p>
          ) : (
            <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
              {districtOrders.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        ที่ {defaultThai ? toThaiDigits(d.orderNumber) : d.orderNumber}
                      </span>
                      <span className="text-xs text-zinc-500">{formatOrderDate(d.orderDate, defaultThai)}</span>
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {d.category}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100">{d.title}</p>
                    {d.note && <p className="text-xs text-zinc-500 dark:text-zinc-400">{d.note}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {d.docUrl && (
                      <a
                        href={d.docUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                      >
                        {d.docKind === "pdf" ? "เปิด PDF ↗" : "เปิด Drive ↗"}
                      </a>
                    )}
                    {d.adopted ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        ✓ คัดลอกแล้ว
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          start(async () => {
                            await adoptDistrictOrderAction(schoolCode, d.id);
                            setSourceTab("mine");
                            router.refresh();
                          })
                        }
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        + คัดลอกเข้าคำสั่งโรงเรียน
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Filter + Table */}
      <section className={`${card} ${sourceTab === "district" ? "hidden" : ""}`}>
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ค้นหาเลขที่คำสั่ง (อารบิก/ไทย), ชื่อคำสั่ง, หมายเหตุ…"
            className={`${field} min-w-60 flex-1`}
          />
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className={`${field} w-auto`}>
            <option value="ALL">ทุกปี พ.ศ.</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                พ.ศ. {y}
              </option>
            ))}
          </select>
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={`${field} w-auto`}>
            <option value="ALL">ทุกกลุ่มงาน</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            {orders.length === 0 ? "ยังไม่มีคำสั่งโรงเรียน — กด “+ เพิ่มคำสั่งใหม่” ด้านบน" : "ไม่พบคำสั่งที่ตรงกับเงื่อนไข"}
          </p>
        ) : (
          <div className={`overflow-x-auto ${pending ? "opacity-60" : ""}`}>
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <tr>
                  <th className="py-2.5 pr-3">เลขที่คำสั่ง</th>
                  <th className="py-2.5 pr-3">ลงวันที่</th>
                  <th className="py-2.5 pr-3">เรื่อง / หมายเหตุ</th>
                  <th className="py-2.5 pr-3">ไฟล์</th>
                  <th className="py-2.5 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {filtered.map((o) => {
                  const useThai = shouldUseThaiNumerals(o.numeralMode, defaultThai);
                  const docHref = o.fileUrl || o.driveUrl || "#";
                  return (
                    <tr key={o.id} className="align-top">
                      <td className="whitespace-nowrap py-3 pr-3 font-semibold">
                        <span>{useThai ? toThaiDigits(o.orderNumber) : o.orderNumber}</span>
                        <span className="mt-0.5 block text-[11px] font-normal text-zinc-500">{o.category}</span>
                      </td>
                      <td className="whitespace-nowrap py-3 pr-3 text-xs text-zinc-600 dark:text-zinc-300">
                        {formatOrderDate(o.orderDate, useThai)}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">{o.title}</p>
                        {o.note && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">หมายเหตุ: {o.note}</p>}
                        {!o.published && (
                          <span className="mt-1 inline-block rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            ซ่อนอยู่
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-3">
                        <a
                          href={docHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                        >
                          {o.fileKey ? "PDF ↗" : "Drive ↗"}
                        </a>
                      </td>
                      <td className="whitespace-nowrap py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <label className="inline-flex items-center gap-1 px-1.5 text-xs">
                            <input
                              type="checkbox"
                              checked={o.published}
                              disabled={pending}
                              onChange={(e) =>
                                start(async () => {
                                  await toggleOrderPublishedAction(schoolCode, o.id, e.target.checked);
                                  router.refresh();
                                })
                              }
                            />
                            เผยแพร่
                          </label>
                          <button
                            type="button"
                            onClick={() => setEditing(o)}
                            className="rounded-md border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                          >
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            disabled={pending}
                            onClick={async () => {
                              if (!(await confirmDialog({ title: "ลบคำสั่งนี้?", message: "ไฟล์ PDF ที่อัปโหลด (ถ้ามี) จะถูกลบด้วย", confirmText: "ลบคำสั่ง" }))) return;
                              start(async () => {
                                await deleteOrderAction(schoolCode, o.id);
                                router.refresh();
                              });
                            }}
                            className="rounded-md px-2 py-1 text-xs text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                          >
                            ลบ
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Delegated permissions section (SCHOOL_ADMIN only) */}
      {isAdmin && (
        <section className={card}>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">มอบหมายสิทธิ์ให้ครู / บุคลากรจัดการคำสั่งแทนแอดมิน</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                ครูที่ผูกบัญชีแล้วและได้รับมอบหมายจะเห็นเมนู “คำสั่งโรงเรียน” ในหลังบ้าน และเพิ่ม/แก้ไข/อัปโหลดไฟล์คำสั่งได้ทันที
              </p>
            </div>
            <Link
              href={`/${schoolCode}/manage/users`}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              + เพิ่ม/จัดการบัญชีผู้ใช้
            </Link>
          </div>

          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                ผูกบัญชีล็อกอินแล้ว ({teachers.length} คน)
              </p>
              {teachers.length === 0 ? (
                <p className="rounded-xl bg-zinc-50 px-3.5 py-3 text-sm text-zinc-500 dark:bg-zinc-950">
                  ยังไม่มีบัญชีครู/บุคลากรที่ผูกบัญชีล็อกอิน — ไปที่เมนู{" "}
                  <Link href={`/${schoolCode}/manage/users`} className="text-blue-700 underline dark:text-blue-400">
                    ผู้ใช้
                  </Link>{" "}
                  เพื่อสร้างบัญชีให้ครู
                </p>
              ) : (
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {teachers.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                      <div>
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          <span>{t.name}</span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            ผูกบัญชีแล้ว
                          </span>
                        </p>
                        <p className="text-xs text-zinc-500">
                          @{t.username}
                          {t.position ? ` · ${t.position}` : ""}
                        </p>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50 has-[:checked]:text-emerald-800 dark:border-zinc-700 dark:has-[:checked]:bg-emerald-950/40 dark:has-[:checked]:text-emerald-300">
                        <input
                          type="checkbox"
                          defaultChecked={t.delegatedOrders}
                          disabled={pending}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            start(async () => {
                              await toggleOrderDelegationAction(schoolCode, t.id, checked);
                              router.refresh();
                            });
                          }}
                        />
                        {t.delegatedOrders ? "ได้รับสิทธิ์จัดการคำสั่งแล้ว" : "มอบหมายสิทธิ์"}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {staffWithoutAccount.length > 0 && (
              <details className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 text-sm dark:border-amber-900/60 dark:bg-amber-950/20">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 font-medium text-amber-900 dark:text-amber-200">
                  <span>บุคลากรในทำเนียบที่ยังไม่มีบัญชีล็อกอิน ({staffWithoutAccount.length} คน)</span>
                  <span className="text-xs font-normal opacity-80">คลิกเพื่อดูรายชื่อ</span>
                </summary>
                <p className="mt-1.5 text-xs text-amber-800/80 dark:text-amber-300/80">
                  บุคลากรกลุ่มนี้มีชื่ออยู่ในทำเนียบแล้ว แต่ยังไม่มีบัญชีเข้าหลังบ้าน — สร้างบัญชีให้ที่เมนู{" "}
                  <Link href={`/${schoolCode}/manage/users`} className="font-semibold underline">
                    ผู้ใช้
                  </Link>{" "}
                  หรือให้ครูลงทะเบียนเองที่ /{schoolCode}/register ก่อนมอบหมายสิทธิ์
                </p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {staffWithoutAccount.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/70 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <span className="min-w-0 truncate">
                        <strong className="block truncate font-medium text-zinc-900 dark:text-zinc-100">{s.name}</strong>
                        {s.position && <span className="block truncate text-zinc-500">{s.position}</span>}
                      </span>
                      <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        ยังไม่มีบัญชี
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function OrderForm({
  schoolCode,
  isDistrict = false,
  order,
  schoolDefaultThai,
  onDone,
}: {
  schoolCode: string;
  isDistrict?: boolean;
  order?: ManageOrderRow;
  schoolDefaultThai: boolean;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState<OrderFormState, FormData>(saveOrderAction, {});
  const [orderNumber, setOrderNumber] = useState(order?.orderNumber ?? "");
  const [orderDate, setOrderDate] = useState(order?.orderDate ?? new Date().toISOString().slice(0, 10));
  const [numeralMode, setNumeralMode] = useState<OrderNumeralMode>(order?.numeralMode ?? "INHERIT");
  const isPresetCat = order ? (ORDER_CATEGORIES as readonly string[]).includes(order.category) : true;
  const [category, setCategory] = useState(order ? (isPresetCat ? order.category : "__custom__") : ORDER_CATEGORIES[0]);
  const [sourceType, setSourceType] = useState<"drive" | "pdf">(order?.fileKey ? "pdf" : "drive");
  const [uploaded, setUploaded] = useState<{ key: string; url: string; fileName: string } | null>(
    order?.fileKey && order.fileUrl ? { key: order.fileKey, url: order.fileUrl, fileName: order.fileName || "order.pdf" } : null,
  );
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  useEffect(() => {
    if (state.ok) onDone();
  }, [state.ok, onDone]);

  const previewThai = shouldUseThaiNumerals(numeralMode, schoolDefaultThai);
  const previewNum = orderNumber.trim()
    ? previewThai
      ? toThaiDigits(toArabicDigits(orderNumber.trim()))
      : toArabicDigits(orderNumber.trim())
    : previewThai
      ? "๑๒๕/๒๕๖๙"
      : "125/2569";

  const handlePdfUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setUploadErr(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/${schoolCode}/manage/orders/upload`, { method: "POST", body: fd });
      const json = (await res.json()) as { key?: string; url?: string; fileName?: string; error?: string };
      if (!res.ok || !json.key || !json.url) {
        setUploadErr(json.error || "อัปโหลดไม่สำเร็จ");
      } else {
        setUploaded({ key: json.key, url: json.url, fileName: json.fileName || file.name });
      }
    } catch {
      setUploadErr("เชื่อมต่ออัปโหลดไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  };

  return (
    <form onSubmit={submitWithoutReset(action)} className={`${card} flex flex-col gap-4 border-blue-200 dark:border-blue-900`}>
      <input type="hidden" name="schoolCode" value={schoolCode} />
      {order && <input type="hidden" name="orderId" value={order.id} />}
      <input type="hidden" name="sourceType" value={sourceType} />
      <input type="hidden" name="fileKey" value={uploaded?.key ?? ""} />
      <input type="hidden" name="fileName" value={uploaded?.fileName ?? ""} />

      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{order ? "แก้ไขคำสั่งโรงเรียน" : "เพิ่มคำสั่งโรงเรียนใหม่"}</h2>
        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-200">
          ตัวอย่างบนเว็บ: {previewNum} · {formatOrderDate(orderDate, previewThai)}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          เลขที่คำสั่ง *
          <input
            name="orderNumber"
            required
            maxLength={40}
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="เช่น 125/2569"
            className={field}
          />
        </label>
        <div className="flex flex-col gap-1 text-sm">
          <span>วันที่คำสั่ง *</span>
          <ThaiDatePicker name="orderDate" value={orderDate} onChange={(v) => v && setOrderDate(v)} />
        </div>
        <label className="flex flex-col gap-1 text-sm">
          รูปแบบตัวเลขบนหน้าเว็บ
          <select
            name="numeralMode"
            value={numeralMode}
            onChange={(e) => setNumeralMode(e.target.value as OrderNumeralMode)}
            className={field}
          >
            {(Object.keys(ORDER_NUMERAL_MODES) as OrderNumeralMode[]).map((m) => (
              <option key={m} value={m}>
                {ORDER_NUMERAL_MODES[m].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          ชื่อคำสั่ง *
          <input name="title" required maxLength={250} defaultValue={order?.title ?? ""} placeholder="เช่น แต่งตั้งคณะกรรมการดำเนินงาน…" className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          กลุ่มงาน / หมวดคำสั่ง
          <select name="category" value={category} onChange={(e) => setCategory(e.target.value)} className={field}>
            {ORDER_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__custom__">กำหนดชื่อหมวดเอง…</option>
          </select>
        </label>
      </div>

      {category === "__custom__" && (
        <label className="flex flex-col gap-1 text-sm">
          ระบุชื่อหมวดคำสั่งเอง
          <input name="customCategory" defaultValue={!isPresetCat ? order?.category : ""} maxLength={80} placeholder="เช่น งานประกันคุณภาพภายใน" className={field} />
        </label>
      )}

      {/* Document source: either Google Drive link OR PDF upload */}
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
        <p className="mb-2 text-sm font-medium">ไฟล์คำสั่ง (เลือกอย่างใดอย่างหนึ่ง · เปิดหน้าใหม่เต็มไฟล์เหมือนกัน)</p>
        <div className="mb-3 flex flex-wrap gap-2 text-sm">
          {(
            [
              ["drive", "วางลิงก์ Google Drive / URL"],
              ["pdf", "อัปโหลดไฟล์ PDF โดยตรง"],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSourceType(k)}
              className={`rounded-lg border px-3 py-1.5 font-medium ${
                sourceType === k
                  ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                  : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {sourceType === "drive" ? (
          <label className="flex flex-col gap-1 text-sm">
            ลิงก์คำสั่งจาก Google Drive *
            <input
              name="driveUrl"
              type="url"
              defaultValue={order?.driveUrl ?? ""}
              placeholder="https://drive.google.com/file/d/..."
              className={field}
            />
          </label>
        ) : (
          <div className="flex flex-col gap-2 text-sm">
            <input
              type="file"
              accept="application/pdf,.pdf"
              disabled={uploading}
              onChange={(e) => handlePdfUpload(e.target.files?.[0])}
              className="text-sm"
            />
            {uploading && <p className="text-xs text-blue-600">กำลังอัปโหลดไฟล์ PDF…</p>}
            {uploadErr && <p className="text-xs text-red-600">{uploadErr}</p>}
            {uploaded && (
              <p className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                <span>✓ อัปโหลดแล้ว: {uploaded.fileName}</span>
                <a href={uploaded.url} target="_blank" rel="noopener noreferrer" className="underline">
                  เปิดดู ↗
                </a>
              </p>
            )}
          </div>
        )}
      </div>

      <label className="flex flex-col gap-1 text-sm">
        หมายเหตุ (ไม่บังคับ)
        <input name="note" maxLength={500} defaultValue={order?.note ?? ""} placeholder="เช่น ยกเลิกคำสั่งเดิมเลขที่… หรือ แจ้งผู้เกี่ยวข้องทราบ" className={field} />
      </label>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="published" defaultChecked={order?.published ?? true} /> เผยแพร่บนหน้าค้นหาคำสั่งสาธารณะ
      </label>

      {isDistrict && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <input type="checkbox" name="shareWithChildren" defaultChecked={Boolean(order?.shareWithChildren)} />
          ส่งแจ้ง / แชร์คำสั่งนี้ให้โรงเรียนในสังกัดเขตพื้นที่มองเห็นและนำไปใช้ได้
        </label>
      )}

      {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <button disabled={pending || uploading} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : order ? "บันทึกการแก้ไข" : "บันทึกคำสั่ง"}
        </button>
        <button type="button" onClick={onDone} className="rounded-lg px-4 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
          ยกเลิก
        </button>
      </div>
    </form>
  );
}
