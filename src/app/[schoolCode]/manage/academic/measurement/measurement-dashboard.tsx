"use client";

import { useActionState, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { submitWithoutReset } from "@/lib/form-submit";
import type { GradingWindowState } from "@/core/academic/grading-window";
import type { AcademicDocConfig } from "@/core/academic/doc-config";
import { SUBJECT_GROUP_KEYS, SUBJECT_GROUPS, type SubjectGroupKey } from "@/core/academic/meta";
import { deleteGradingOverride, saveAcademicDocConfig, saveGlobalGradingWindow, saveGradingOverride, type MeasurementState } from "./actions";

export type TeacherGroupStats = {
  offeringCount: number;
  studentSlots: number;
  collectFilled: number;
  midtermFilled: number;
  finalFilled: number;
  remedialPending: number;
  /** activity subjects (ผ/มผ, no scores): counted as filled once a result is decided */
  activitySlots: number;
  activityDecided: number;
};

export type TeacherProgressRow = TeacherGroupStats & {
  staffId: string;
  teacherName: string;
  lastUpdatedAt: string | null;
  hasOverride: boolean;
  /** same numbers split by กลุ่มสาระ of the subjects taught (SUBJECT_GROUPS key) */
  byGroup: Record<string, TeacherGroupStats>;
};

export type ActiveOverrideItem = {
  id: string;
  targetLabel: string;
  targetKind: "TEACHER" | "OFFERING";
  collectOpen: boolean | null;
  midtermOpen: boolean | null;
  finalOpen: boolean | null;
  remedialOpen: boolean | null;
  expiresAt: string | null;
  note: string | null;
};

const inp =
  "rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-blue-600 dark:border-zinc-700 dark:bg-zinc-900";

const triLabel = (v: boolean | null) => (v === true ? "🔓 เปิดพิเศษ" : v === false ? "🔒 บังคับล็อก" : "ตามนโยบายรวม");

export function MeasurementDashboard({
  schoolCode,
  basePath,
  years,
  selectedYearId,
  selectedTerm,
  globalWindow,
  resultsPublished,
  docConfig,
  overrides,
  teacherProgress,
  allTeachers,
}: {
  schoolCode: string;
  basePath: string;
  years: { id: string; year: number; isCurrent: boolean }[];
  selectedYearId: string;
  selectedTerm: number;
  globalWindow: GradingWindowState;
  resultsPublished: boolean;
  docConfig: AcademicDocConfig;
  overrides: ActiveOverrideItem[];
  teacherProgress: TeacherProgressRow[];
  allTeachers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [globalState, globalAction, savingGlobal] = useActionState<MeasurementState, FormData>(
    saveGlobalGradingWindow.bind(null, schoolCode),
    {},
  );
  const [docState, docAction, savingDoc] = useActionState<MeasurementState, FormData>(
    saveAcademicDocConfig.bind(null, schoolCode),
    {},
  );
  const [ovState, ovAction, savingOv] = useActionState<MeasurementState, FormData>(
    saveGradingOverride.bind(null, schoolCode),
    {},
  );
  const [delState, delAction, deletingOv] = useActionState<MeasurementState, FormData>(
    deleteGradingOverride.bind(null, schoolCode),
    {},
  );

  // Override form target
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "zero_collect" | "zero_midterm" | "partial" | "done">("all");
  const [searchQ, setSearchQ] = useState("");
  const [groupFilter, setGroupFilter] = useState<"all" | SubjectGroupKey>("all");

  // กลุ่มสาระ filter: rows (and every number on the dashboard) count only that group's subjects
  const groupCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of teacherProgress) for (const g of Object.keys(t.byGroup)) m.set(g, (m.get(g) ?? 0) + 1);
    return m;
  }, [teacherProgress]);
  const viewRows = useMemo(
    () =>
      groupFilter === "all"
        ? teacherProgress
        : teacherProgress.flatMap((t) => (t.byGroup[groupFilter] ? [{ ...t, ...t.byGroup[groupFilter] }] : [])),
    [teacherProgress, groupFilter],
  );

  const navigate = (next: { year?: string; term?: number }) => {
    const p = new URLSearchParams();
    p.set("year", next.year ?? selectedYearId);
    p.set("term", String(next.term ?? selectedTerm));
    router.push(`${basePath}/academic/measurement?${p.toString()}`);
  };

  const summary = useMemo(() => {
    let zeroCollect = 0;
    let partialCollect = 0;
    let doneCollect = 0;
    let remedialTotal = 0;
    for (const t of viewRows) {
      remedialTotal += t.remedialPending;
      if (t.studentSlots === 0 || t.collectFilled === 0) zeroCollect++;
      else if (t.collectFilled >= t.studentSlots) doneCollect++;
      else partialCollect++;
    }
    return { totalTeachers: viewRows.length, zeroCollect, partialCollect, doneCollect, remedialTotal };
  }, [viewRows]);

  const filteredTeachers = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return viewRows.filter((t) => {
      if (q && !t.teacherName.toLowerCase().includes(q)) return false;
      if (filterMode === "zero_collect") return t.collectFilled === 0;
      if (filterMode === "zero_midterm") return t.midtermFilled === 0;
      if (filterMode === "partial") return t.collectFilled > 0 && t.collectFilled < t.studentSlots;
      if (filterMode === "done") return t.studentSlots > 0 && t.collectFilled >= t.studentSlots;
      return true;
    });
  }, [viewRows, filterMode, searchQ]);

  return (
    <div className="space-y-6">
      {/* Year & Term selector */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          ปีการศึกษา
          <select value={selectedYearId} onChange={(e) => navigate({ year: e.target.value })} className={inp}>
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                ปี {y.year} {y.isCurrent ? "(ปัจจุบัน)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          ภาคเรียน
          <select value={selectedTerm} onChange={(e) => navigate({ term: Number(e.target.value) })} className={inp}>
            <option value={1}>ภาคเรียนที่ 1</option>
            <option value={2}>ภาคเรียนที่ 2</option>
            <option value={0}>ตลอดปีการศึกษา (ประถม)</option>
          </select>
        </label>
      </div>

      {/* 1. Global School-Wide Open/Close Switches */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-bold">1. สวิตช์เปิด–ปิดการกรอกคะแนนทั้งโรงเรียน</h2>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          บังคับใช้ทันทีทั้งในหน้า ปพ.5 และตอนนำเข้าไฟล์ Excel (หากต้องการเปิดหรือล็อกเฉพาะครูบางคนโดยไม่กระทบทั้งโรงเรียน ให้ใช้ส่วนที่ 2 ด้านล่าง)
        </p>

        <form onSubmit={submitWithoutReset(globalAction)} className="mt-4 space-y-4">
          <input type="hidden" name="yearId" value={selectedYearId} />
          <input type="hidden" name="termNumber" value={selectedTerm} />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                { name: "collectOpen", title: "คะแนนเก็บรายหน่วย", desc: "เปิดให้ครูทยอยกรอกระหว่างภาค", checked: globalWindow.collectOpen },
                { name: "midtermOpen", title: "คะแนนกลางภาค", desc: "เปิดเฉพาะช่วงหลังสอบกลางภาค", checked: globalWindow.midtermOpen },
                { name: "finalOpen", title: "คะแนนปลายภาค", desc: "เปิดเฉพาะช่วงสอบปลายภาค", checked: globalWindow.finalOpen },
                { name: "remedialOpen", title: "สอบแก้ตัว (0 / ร / มส)", desc: "เปิดให้บันทึกคะแนนสอบซ่อม/ส่งงาน", checked: globalWindow.remedialOpen },
                { name: "resultsPublished", title: "📢 ประกาศผลให้ผู้เรียนดู", desc: "เปิดให้นักเรียนดูเกรด & พิมพ์ ปพ.6", checked: resultsPublished },
              ] as const
            ).map((item) => (
              <label
                key={item.name}
                className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zinc-200 p-3 transition has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50/50 dark:border-zinc-800 dark:has-[:checked]:bg-emerald-950/30"
              >
                <input type="checkbox" name={item.name} defaultChecked={item.checked} className="mt-0.5 h-4 w-4 accent-emerald-600" />
                <span>
                  <span className="block text-sm font-semibold">{item.title}</span>
                  <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">{item.desc}</span>
                </span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              disabled={savingGlobal}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {savingGlobal ? "กำลังบันทึก…" : "บันทึกสถานะเปิด–ปิดทั้งโรงเรียน"}
            </button>
            {globalState.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {globalState.ok}</span>}
            {globalState.error && <span className="text-xs font-semibold text-red-600 dark:text-red-400">{globalState.error}</span>}
          </div>
        </form>
      </section>

      {/* 2. Per-Teacher / Individual Override (Better than SGS!) */}
      <section id="override-panel" className="rounded-2xl border border-indigo-200 bg-white p-5 dark:border-indigo-900/60 dark:bg-zinc-900">
        <h2 className="text-base font-bold">2. เปิด–ปิดสิทธิ์เฉพาะบุคคล (ไม่กระทบครูท่านอื่น)</h2>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          แก้ปัญหาแบบ SGS ที่ต้องเปิดทั้งโรงเรียน — เลือกเปิดพิเศษเฉพาะครูที่ขอแก้ไขล่าช้า (ตั้งหมดอายุอัตโนมัติได้) หรือสั่งล็อกเฉพาะครูที่ส่ง ปพ.5 ครบแล้วได้ทันที
        </p>

        <form onSubmit={submitWithoutReset(ovAction)} className="mt-4 space-y-3 rounded-xl bg-indigo-50/50 p-4 dark:bg-indigo-950/20">
          <input type="hidden" name="yearId" value={selectedYearId} />
          <input type="hidden" name="termNumber" value={selectedTerm} />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs font-medium">
              เลือกครูผู้สอน
              <select
                name="staffId"
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                required
                className={inp}
              >
                <option value="">— เลือกครูผู้สอน —</option>
                {allTeachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              หมดอายุอัตโนมัติ
              <select name="durationHours" defaultValue="24" className={inp}>
                <option value="24">24 ชั่วโมง (แนะนำ)</option>
                <option value="72">3 วัน</option>
                <option value="168">7 วัน</option>
                <option value="0">ไม่จำกัดเวลา (จนกว่าจะยกเลิกเอง)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              หมายเหตุ / เหตุผล
              <input name="note" placeholder="เช่น ขอแก้คะแนนกลางภาค ม.2/1" className={inp} />
            </label>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                { name: "collectOpen", label: "คะแนนเก็บ" },
                { name: "midtermOpen", label: "กลางภาค" },
                { name: "finalOpen", label: "ปลายภาค" },
                { name: "remedialOpen", label: "สอบแก้ตัว" },
              ] as const
            ).map((f) => (
              <label key={f.name} className="flex flex-col gap-1 text-xs font-medium">
                {f.label}
                <select name={f.name} defaultValue="inherit" className={inp}>
                  <option value="inherit">ตามนโยบายรวม</option>
                  <option value="open">🔓 บังคับเปิดเฉพาะคนนี้</option>
                  <option value="lock">🔒 บังคับล็อกเฉพาะคนนี้</option>
                </select>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              disabled={savingOv}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingOv ? "กำลังบันทึก…" : "บันทึกสิทธิ์เฉพาะบุคคล"}
            </button>
            {ovState.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {ovState.ok}</span>}
            {ovState.error && <span className="text-xs font-semibold text-red-600 dark:text-red-400">{ovState.error}</span>}
          </div>
        </form>

        {/* Active Overrides list */}
        {overrides.length > 0 && (
          <div className="mt-4 space-y-2">
            <h3 className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">สิทธิ์เฉพาะบุคคลที่เปิดใช้งานอยู่ ({overrides.length})</h3>
            {overrides.map((ov) => (
              <div
                key={ov.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-800"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold">{ov.targetLabel}</div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                    <span>เก็บ: {triLabel(ov.collectOpen)}</span>
                    <span>· กลางภาค: {triLabel(ov.midtermOpen)}</span>
                    <span>· ปลายภาค: {triLabel(ov.finalOpen)}</span>
                    <span>· แก้ตัว: {triLabel(ov.remedialOpen)}</span>
                  </div>
                  {(ov.expiresAt || ov.note) && (
                    <div className="text-[11px] text-zinc-500">
                      {ov.expiresAt && `หมดอายุ: ${new Date(ov.expiresAt).toLocaleString("th-TH")}`}
                      {ov.note && ` · หมายเหตุ: ${ov.note}`}
                    </div>
                  )}
                </div>
                <form onSubmit={submitWithoutReset(delAction)}>
                  <input type="hidden" name="id" value={ov.id} />
                  <button
                    disabled={deletingOv}
                    className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    ยกเลิกสิทธิ์พิเศษ
                  </button>
                </form>
              </div>
            ))}
            {delState.ok && <p className="text-xs text-emerald-700 dark:text-emerald-400">✓ {delState.ok}</p>}
          </div>
        )}
      </section>

      {/* 3. School-wide Teacher Grading Progress Dashboard (Anti-procrastination tracker!) */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">3. ติดตามความคืบหน้าการกรอกคะแนนของครูทั้งโรงเรียน</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              ตรวจสอบได้ทันทีว่าครูท่านใดยังไม่ทยอยกรอกคะแนนเก็บระหว่างภาค / กลางภาค (ป้องกันการดองคะแนนไปใส่ปลายภาคทีเดียว) · วิชากิจกรรมนับจากการตัดสินผล ผ / มผ
            </p>
          </div>
        </div>

        {/* กลุ่มสาระ filter */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="mr-1 font-semibold text-zinc-600 dark:text-zinc-400">กลุ่มสาระ:</span>
          <button
            type="button"
            onClick={() => setGroupFilter("all")}
            className={`rounded-full border px-2.5 py-1 font-semibold transition ${
              groupFilter === "all"
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
            }`}
          >
            ทุกกลุ่มสาระ ({teacherProgress.length})
          </button>
          {SUBJECT_GROUP_KEYS.filter((g) => groupCounts.has(g)).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              title={SUBJECT_GROUPS[g].label}
              className={`rounded-full border px-2.5 py-1 font-semibold transition ${
                groupFilter === g
                  ? "border-zinc-900 ring-2 ring-zinc-900/20 dark:border-white " + SUBJECT_GROUPS[g].badge
                  : "border-transparent opacity-80 hover:opacity-100 " + SUBJECT_GROUPS[g].badge
              }`}
            >
              {SUBJECT_GROUPS[g].short} ({groupCounts.get(g)})
            </button>
          ))}
        </div>
        {groupFilter !== "all" && (
          <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            แสดงเฉพาะ <b>{SUBJECT_GROUPS[groupFilter].label}</b> — ตัวเลขทุกช่องนับเฉพาะวิชาในกลุ่มสาระนี้ (ครูที่สอนหลายกลุ่มสาระจะเห็นเฉพาะส่วนของกลุ่มนี้)
          </p>
        )}

        {/* Summary KPI Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <div className="text-xs text-zinc-500">{groupFilter === "all" ? "ครูผู้สอนทั้งหมด" : `ครูผู้สอน ${SUBJECT_GROUPS[groupFilter].short}`}</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums">{summary.totalTeachers} คน</div>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50/60 p-3 dark:border-red-900/50 dark:bg-red-950/20">
            <div className="text-xs text-red-700 dark:text-red-300">ยังไม่เริ่มกรอกเก็บ (0%)</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums text-red-700 dark:text-red-300">{summary.zeroCollect} คน</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900/50 dark:bg-amber-950/20">
            <div className="text-xs text-amber-800 dark:text-amber-300">กำลังทยอยกรอก</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums text-amber-800 dark:text-amber-300">{summary.partialCollect} คน</div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
            <div className="text-xs text-emerald-800 dark:text-emerald-300">กรอกเก็บครบ 100%</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums text-emerald-800 dark:text-emerald-300">{summary.doneCollect} คน</div>
          </div>
          <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-3 dark:border-purple-900/50 dark:bg-purple-950/20">
            <div className="text-xs text-purple-800 dark:text-purple-300">ติด 0 / ร / มส (รอแก้ตัว)</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums text-purple-800 dark:text-purple-300">{summary.remedialTotal} รายการ</div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ["all", "ทั้งหมด"],
                ["zero_collect", "🔴 ยังไม่กรอกเก็บ (0%)"],
                ["zero_midterm", "🔴 ยังไม่กรอกกลางภาค"],
                ["partial", "🟡 กรอกบางส่วน"],
                ["done", "🟢 เก็บครบแล้ว"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilterMode(k)}
                className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                  filterMode === k
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="ค้นหาชื่อครูผู้สอน…"
            className={`${inp} w-full sm:w-56`}
          />
        </div>

        {/* Progress Table */}
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
              <tr>
                <th className="sticky left-0 z-20 min-w-[150px] border-r border-zinc-200 bg-zinc-50 px-3 py-2 shadow-[2px_0_6px_-3px_rgba(0,0,0,0.12)] sm:min-w-[200px] dark:border-zinc-700 dark:bg-zinc-800">
                  ครูผู้สอน
                </th>
                <th className="w-20 px-2 py-2 text-center">วิชา/ห้อง</th>
                <th className="w-36 px-2 py-2">คะแนนเก็บ</th>
                <th className="w-32 px-2 py-2">กลางภาค</th>
                <th className="w-32 px-2 py-2">ปลายภาค</th>
                <th className="w-20 px-2 py-2 text-center">0/ร/มส</th>
                <th className="w-40 px-2 py-2 text-right">จัดการสิทธิ์เฉพาะคน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {filteredTeachers.map((t) => {
                const pct = (n: number) => (t.studentSlots > 0 ? Math.round((n / t.studentSlots) * 100) : 0);
                const cPct = pct(t.collectFilled);
                const mPct = pct(t.midtermFilled);
                const fPct = pct(t.finalFilled);
                return (
                  <tr key={t.staffId} className="group hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                    <td className="sticky left-0 z-10 min-w-[150px] max-w-[170px] border-r border-zinc-200 bg-white px-3 py-2 font-medium shadow-[2px_0_6px_-3px_rgba(0,0,0,0.12)] group-hover:bg-zinc-50 sm:min-w-[200px] sm:max-w-none dark:border-zinc-700 dark:bg-zinc-900 dark:group-hover:bg-zinc-800">
                      {t.teacherName}
                      {groupFilter === "all" && (
                        <span className="ml-1.5 inline-flex flex-wrap gap-1 align-middle">
                          {SUBJECT_GROUP_KEYS.filter((g) => t.byGroup[g]).map((g) => (
                            <span key={g} className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${SUBJECT_GROUPS[g].badge}`}>
                              {SUBJECT_GROUPS[g].short}
                            </span>
                          ))}
                        </span>
                      )}
                      {t.hasOverride && (
                        <span className="ml-1.5 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                          มีสิทธิ์พิเศษ
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-xs text-zinc-600 dark:text-zinc-400">
                      {t.offeringCount} ({t.studentSlots})
                      {t.activitySlots > 0 && (
                        <span
                          className="mt-0.5 block whitespace-nowrap text-[10px] text-teal-700 dark:text-teal-400"
                          title="วิชากิจกรรมไม่มีคะแนน — นับว่ากรอกแล้วเมื่อตัดสินผล ผ / มผ"
                        >
                          กิจกรรม ผ/มผ {t.activityDecided}/{t.activitySlots}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <ProgressBar pct={cPct} />
                    </td>
                    <td className="px-2 py-2">
                      <ProgressBar pct={mPct} />
                    </td>
                    <td className="px-2 py-2">
                      <ProgressBar pct={fPct} />
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-xs">
                      {t.remedialPending > 0 ? (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
                          {t.remedialPending}
                        </span>
                      ) : (
                        <span className="text-zinc-400">0</span>
                      )}
                    </td>
                    <td className="space-x-1 whitespace-nowrap px-2 py-2 text-right">
                      <Link
                        href={`${basePath}/academic/gradebook/print?teacher=${t.staffId}&year=${selectedYearId}&term=${selectedTerm}`}
                        target="_blank"
                        title="พิมพ์ ปพ.5 ทุกวิชาของครูคนนี้ในภาคเรียนนี้"
                        className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                      >
                        🖨 ปพ.5
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStaffId(t.staffId);
                          document.getElementById("override-panel")?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200"
                      >
                        เปิด/ล็อกเฉพาะคนนี้
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredTeachers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-xs text-zinc-500">
                    ไม่พบรายการที่ตรงเงื่อนไข
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-3 text-right">
          <Link href={`${basePath}/academic/gradebook`} className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400">
            ไปหน้าบันทึกคะแนน ปพ.5 →
          </Link>
        </div>
      </section>

      {/* 4. Official ปพ.1 / ปพ.5 / ปพ.6 / ปพ.7 Signatories & School Document Metadata */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-bold">4. ตั้งค่าผู้ลงนามและข้อมูลหัวเอกสาร ปพ.1 / ปพ.5 / ปพ.6 / ปพ.7</h2>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          กำหนดชื่อและตำแหน่งของผู้ลงนามทางการ (ผู้อำนวยการ, หัวหน้าฝ่ายวิชาการ, นายทะเบียน, หัวหน้างานวัดผล, ผู้ตรวจทาน, ผู้จัดทำ) เพื่อนำไปพิมพ์บนเอกสาร ปพ. ทุกฉบับอัตโนมัติ
        </p>

        <form onSubmit={submitWithoutReset(docAction)} className="mt-4 space-y-4">
          <datalist id="staff-names-list">
            {allTeachers.map((t) => (
              <option key={t.id} value={t.name} />
            ))}
          </datalist>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs font-medium">
              ชื่อโรงเรียนภาษาอังกฤษ (สำหรับ ปพ.1 / ใบรับรอง)
              <input name="schoolNameEn" defaultValue={docConfig.schoolNameEn} placeholder="e.g. Demo Wittaya School" className={inp} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              สังกัดเขตพื้นที่การศึกษา
              <input name="affiliationLabel" defaultValue={docConfig.affiliationLabel} placeholder="เช่น สพม.กรุงเทพมหานคร เขต 1" className={inp} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              รหัสสถานศึกษา 10 หลัก (สพฐ.)
              <input name="obecSchoolCode" defaultValue={docConfig.obecSchoolCode} placeholder="เช่น 1010100001" className={`${inp} font-mono`} />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                { nameKey: "directorName", titleKey: "directorTitle", label: "ผู้อำนวยการสถานศึกษา (ปพ.1 / ปพ.5 / ปพ.6 / ปพ.7)" },
                { nameKey: "academicHeadName", titleKey: "academicHeadTitle", label: "รอง ผอ. / หัวหน้าฝ่ายบริหารวิชาการ (ปพ.5 / ปพ.6)" },
                { nameKey: "registrarName", titleKey: "registrarTitle", label: "นายทะเบียน (ลงนาม ปพ.1 / ปพ.7)" },
                { nameKey: "measurementHeadName", titleKey: "measurementHeadTitle", label: "หัวหน้างานวัดผลและประเมินผล (ปพ.5 / ปพ.6)" },
                { nameKey: "checkerName", titleKey: "checkerTitle", label: "ผู้ตรวจทาน (ลงนาม ปพ.1 / ปพ.5)" },
              ] as const
            ).map((s) => (
              <div key={s.nameKey} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="mb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">{s.label}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    name={s.nameKey}
                    list="staff-names-list"
                    defaultValue={docConfig[s.nameKey]}
                    placeholder="ชื่อ–นามสกุล (เลือกหรือพิมพ์เอง)"
                    className={inp}
                  />
                  <input
                    name={s.titleKey}
                    defaultValue={docConfig[s.titleKey]}
                    placeholder="ตำแหน่ง (รองรับ รักษาราชการแทน)"
                    className={inp}
                  />
                </div>
              </div>
            ))}

            <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="mb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">ผู้จัดทำ / ผู้เขียนเอกสาร & เลขหนังสือ ปพ.7</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  name="writerName"
                  list="staff-names-list"
                  defaultValue={docConfig.writerName}
                  placeholder="ชื่อผู้จัดทำ/ผู้เขียน (ปพ.1)"
                  className={inp}
                />
                <input
                  name="docNumberPrefix"
                  defaultValue={docConfig.docNumberPrefix}
                  placeholder="เลขที่หนังสือ เช่น ศธ 04xxx.xx/"
                  className={inp}
                />
              </div>
            </div>
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium">
            หมายเหตุท้ายสมุดพก ปพ.6 ถึงผู้ปกครอง
            <input name="pp6FooterNote" defaultValue={docConfig.pp6FooterNote} className={`${inp} w-full`} />
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              disabled={savingDoc}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {savingDoc ? "กำลังบันทึก…" : "บันทึกผู้ลงนาม & ข้อมูลเอกสาร ปพ."}
            </button>
            {docState.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {docState.ok}</span>}
            {docState.error && <span className="text-xs font-semibold text-red-600 dark:text-red-400">{docState.error}</span>}
          </div>
        </form>
      </section>
    </div>
  );
}

function ProgressBar({ pct }: { pct: number }) {
  const color =
    pct === 0 ? "bg-red-500" : pct < 100 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`w-9 text-right text-xs font-semibold tabular-nums ${pct === 0 ? "text-red-600 dark:text-red-400" : ""}`}>
        {pct}%
      </span>
    </div>
  );
}
