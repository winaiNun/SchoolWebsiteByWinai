"use client";

import { useActionState, useState } from "react";
import {
  grantSchoolEntitlement,
  revokeSchoolEntitlement,
  saveSchoolSubscription,
  toggleAcademicEntitlement,
  type EntitlementState,
} from "../entitlement-actions";
import { ENTITLEMENT_KIND_LABEL, SUBSCRIPTION_STATUS_LABEL } from "@/core/entitlements/meta";
import { ACADEMIC_ENTITLEMENT_META, ACADEMIC_FEATURE_KEYS } from "@/core/academic/meta";
import { MODULE_KEYS, MODULES } from "@/core/site/modules";
import { submitWithoutReset } from "@/lib/form-submit";
import { btn } from "@/components/backoffice/styles";

const input = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export function SchoolEntitlementsSection({
  schoolId,
  plans,
  subscription,
  entitlements,
  paidItems,
  paidCollections,
}: {
  schoolId: string;
  plans: { id: string; code: string; name: string; rank: number }[];
  subscription: {
    planId: string;
    status: string;
    startsAt: string;
    endsAt: string;
    note: string;
  } | null;
  entitlements: {
    id: string;
    kind: string;
    targetId: string;
    targetLabel: string;
    endsAt: string | null;
    note: string | null;
  }[];
  paidItems: { id: string; title: string }[];
  paidCollections: { id: string; title: string }[];
}) {
  const [subState, subAction, subPending] = useActionState<EntitlementState, FormData>(saveSchoolSubscription, {});
  const [entState, entAction, entPending] = useActionState<EntitlementState, FormData>(grantSchoolEntitlement, {});
  const [kind, setKind] = useState<"MODULE" | "MEDIA_ITEM" | "MEDIA_COLLECTION">("MEDIA_ITEM");

  const defaultPlanId = subscription?.planId ?? plans.find((p) => p.code === "free")?.id ?? plans[0]?.id ?? "";
  const activeModuleSet = new Set(entitlements.filter((e) => e.kind === "MODULE").map((e) => e.targetId));
  const hasAcademicBundle = activeModuleSet.has("academic");

  return (
    <div className="space-y-6">
      {/* เปิดสิทธิ์ระบบฝ่ายบริหารวิชาการ (1 คลิก แบบเหมาชุดหรือแยกงาน) */}
      <section className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 dark:border-blue-900/60 dark:bg-blue-950/20">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-blue-950 dark:text-blue-200">
              สิทธิ์ใช้งานระบบฝ่ายบริหารวิชาการ (Academic Division)
            </h2>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              ปิดเป็นค่าเริ่มต้นสำหรับทุกโรงเรียน — แอดมินใหญ่สามารถเปิดแบบเหมาชุด (ปลดล็อกทุกงาน) หรือเปิดแยกทีละงานย่อยได้ทันที
            </p>
          </div>
          <form action={toggleAcademicEntitlement}>
            <input type="hidden" name="schoolId" value={schoolId} />
            <input type="hidden" name="featureKey" value="academic" />
            <input type="hidden" name="enable" value={hasAcademicBundle ? "false" : "true"} />
            <button className={btn(hasAcademicBundle ? "danger" : "primary", "sm")}>
              {hasAcademicBundle ? "ปิดสิทธิ์เหมาชุดวิชาการ" : "เปิดสิทธิ์วิชาการครบชุด (1 คลิก)"}
            </button>
          </form>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ACADEMIC_FEATURE_KEYS.filter((k) => k !== "academic").map((key) => {
            const meta = ACADEMIC_ENTITLEMENT_META[key];
            const directOn = activeModuleSet.has(key);
            const effectiveOn = hasAcademicBundle || directOn;
            return (
              <div
                key={key}
                className="flex flex-col justify-between gap-2 rounded-xl border border-zinc-200 bg-white p-3.5 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{meta.shortLabel}</span>
                    <span
                      className={
                        effectiveOn
                          ? "rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : "rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                      }
                    >
                      {hasAcademicBundle ? "เปิด (เหมาชุด)" : directOn ? "เปิดใช้งาน" : "ปิดอยู่"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{meta.description}</p>
                </div>
                {!hasAcademicBundle && (
                  <form action={toggleAcademicEntitlement} className="pt-1">
                    <input type="hidden" name="schoolId" value={schoolId} />
                    <input type="hidden" name="featureKey" value={key} />
                    <input type="hidden" name="enable" value={directOn ? "false" : "true"} />
                    <button
                      className={
                        directOn
                          ? "text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                          : "text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                      }
                    >
                      {directOn ? "ปิดสิทธิ์งานนี้" : "+ เปิดสิทธิ์เฉพาะงานนี้"}
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* แพ็กเกจหลัก */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-semibold">แพ็กเกจและวันหมดอายุ</h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          กำหนดแพ็กเกจหลังประสานงานกับโรงเรียนเรียบร้อยแล้ว (หลังหมดอายุระบบให้ช่วงผ่อนผัน 15 วันอัตโนมัติ)
        </p>
        <form onSubmit={submitWithoutReset(subAction)} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="schoolId" value={schoolId} />
          <label className="flex flex-col gap-1 text-sm">
            <span>แพ็กเกจ</span>
            <select name="planId" defaultValue={defaultPlanId} className={input}>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Rank {p.rank})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>สถานะแพ็กเกจ</span>
            <select name="status" defaultValue={subscription?.status ?? "ACTIVE"} className={input}>
              {(Object.keys(SUBSCRIPTION_STATUS_LABEL) as Array<keyof typeof SUBSCRIPTION_STATUS_LABEL>).map((k) => (
                <option key={k} value={k}>
                  {SUBSCRIPTION_STATUS_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>วันเริ่มต้น</span>
            <input type="date" name="startsAt" defaultValue={subscription?.startsAt ?? ""} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>วันหมดอายุ (เว้นว่าง = ไม่กำหนดวันหมดอายุ)</span>
            <input type="date" name="endsAt" defaultValue={subscription?.endsAt ?? ""} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span>หมายเหตุภายใน (เห็นเฉพาะแอดมินใหญ่)</span>
            <input
              name="note"
              defaultValue={subscription?.note ?? ""}
              placeholder="เช่น ต่ออายุปีการศึกษา 2569 / โรงเรียนนำร่อง"
              className={input}
            />
          </label>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button disabled={subPending} className={btn("primary", "sm")}>
              {subPending ? "กำลังบันทึก…" : "บันทึกแพ็กเกจ"}
            </button>
            {subState.error && <p className="text-sm text-red-600 dark:text-red-400">{subState.error}</p>}
            {subState.ok && <p className="text-sm text-green-700 dark:text-green-400">{subState.ok}</p>}
          </div>
        </form>
      </section>

      {/* เปิดสิทธิ์พิเศษรายรายการ */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-semibold">สิทธิ์พิเศษเฉพาะรายการ (สื่อพรีเมียม / โมดูล)</h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          ใช้ปลดล็อกสื่อพรีเมียม ชุดสื่อ หรือระบบย่อยเฉพาะโรงเรียนนี้
        </p>

        <form action={entAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="schoolId" value={schoolId} />
          <label className="flex flex-col gap-1 text-sm">
            <span>ประเภทสิทธิ์</span>
            <select
              name="kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as "MODULE" | "MEDIA_ITEM" | "MEDIA_COLLECTION")}
              className={input}
            >
              {(Object.keys(ENTITLEMENT_KIND_LABEL) as Array<keyof typeof ENTITLEMENT_KIND_LABEL>).map((k) => (
                <option key={k} value={k}>
                  {ENTITLEMENT_KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>รายการที่ต้องการปลดล็อก</span>
            <select name="targetId" required className={input}>
              <option value="">— เลือกรายการ —</option>
              {kind === "MODULE" &&
                MODULE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {MODULES[k].label}
                  </option>
                ))}
              {kind === "MEDIA_ITEM" &&
                paidItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title}
                  </option>
                ))}
              {kind === "MEDIA_COLLECTION" &&
                paidCollections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>วันหมดอายุสิทธิ์ (เว้นว่าง = ถาวร)</span>
            <input type="date" name="endsAt" className={input} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>หมายเหตุ</span>
            <input name="note" placeholder="เช่น เปิดสิทธิ์ชุดสื่อวิทย์-คณิต" className={input} />
          </label>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button disabled={entPending} className={btn("primary", "sm")}>
              {entPending ? "กำลังเปิดสิทธิ์…" : "เปิดสิทธิ์"}
            </button>
            {entState.error && <p className="text-sm text-red-600 dark:text-red-400">{entState.error}</p>}
            {entState.ok && <p className="text-sm text-green-700 dark:text-green-400">{entState.ok}</p>}
          </div>
        </form>

        {entitlements.length > 0 && (
          <div className="mt-5 divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {entitlements.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <div>
                  <span className="mr-2 rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {ENTITLEMENT_KIND_LABEL[e.kind as keyof typeof ENTITLEMENT_KIND_LABEL] ?? e.kind}
                  </span>
                  <span className="font-medium">{e.targetLabel}</span>
                  {e.endsAt && <span className="ml-2 text-xs text-zinc-500">หมดอายุ {e.endsAt}</span>}
                  {e.note && <p className="mt-0.5 text-xs text-zinc-500">{e.note}</p>}
                </div>
                <form action={revokeSchoolEntitlement}>
                  <input type="hidden" name="id" value={e.id} />
                  <input type="hidden" name="schoolId" value={schoolId} />
                  <button className="text-xs font-medium text-red-600 hover:underline dark:text-red-400">
                    ยกเลิกสิทธิ์
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
