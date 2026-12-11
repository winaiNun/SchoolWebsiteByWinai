"use client";

import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { validateScoringConfig, type ScoreUnit, type ScoringConfig } from "@/core/academic/scoring";
import {
  confirmGradebookExcel,
  copyScoringUnitsToSameSubject,
  previewGradebookExcel,
  requestRatioChange,
  reviewRatioRequest,
  saveScoringStructure,
  type ExcelPreviewState,
  type GradebookState,
} from "./actions";

export type PendingRatioRequest = {
  id: string;
  offeringLabel: string;
  collectMax: number;
  midtermMax: number;
  finalMax: number;
  reason: string | null;
  status: string;
};

const inp =
  "rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-blue-600 dark:border-zinc-700 dark:bg-zinc-900";

export function ScoringAndExcelPanel({
  schoolCode,
  offeringId,
  canEditRatio,
  initialConfig,
  pendingRatioRequests,
}: {
  schoolCode: string;
  offeringId: string;
  canEditRatio: boolean;
  initialConfig: ScoringConfig;
  pendingRatioRequests: PendingRatioRequest[];
}) {
  const [openSection, setOpenSection] = useState<"none" | "units" | "excel" | "ratio">("none");

  // Unit & ratio editor state
  const [collectMax, setCollectMax] = useState(initialConfig.collectMax);
  const [midtermMax, setMidtermMax] = useState(initialConfig.midtermMax);
  const [finalMax, setFinalMax] = useState(initialConfig.finalMax);
  const [units, setUnits] = useState<ScoreUnit[]>(initialConfig.units);

  // Request ratio change state (for teachers)
  const [reqCollect, setReqCollect] = useState(initialConfig.collectMax);
  const [reqMid, setReqMid] = useState(initialConfig.midtermMax);
  const [reqFinal, setReqFinal] = useState(initialConfig.finalMax);
  const [reqReason, setReqReason] = useState("");

  const [unitState, unitAction, savingUnits] = useActionState<GradebookState, FormData>(
    saveScoringStructure.bind(null, schoolCode),
    {},
  );
  const [copyState, copyAction, copyingUnits] = useActionState<GradebookState, FormData>(
    copyScoringUnitsToSameSubject.bind(null, schoolCode),
    {},
  );
  const [reqState, reqAction, requestingRatio] = useActionState<GradebookState, FormData>(
    requestRatioChange.bind(null, schoolCode),
    {},
  );
  const [reviewState, reviewAction, reviewing] = useActionState<GradebookState, FormData>(
    reviewRatioRequest.bind(null, schoolCode),
    {},
  );
  const [previewState, previewAction, previewing] = useActionState<ExcelPreviewState, FormData>(
    previewGradebookExcel.bind(null, schoolCode),
    {},
  );
  const [confirmState, confirmAction, confirming] = useActionState<GradebookState, FormData>(
    confirmGradebookExcel.bind(null, schoolCode),
    {},
  );

  const unitSum = Math.round(units.reduce((acc, u) => acc + (Number(u.maxScore) || 0), 0) * 100) / 100;
  const effectiveCollectMax = canEditRatio ? collectMax : initialConfig.collectMax;
  const effectiveMidtermMax = canEditRatio ? midtermMax : initialConfig.midtermMax;
  const effectiveFinalMax = canEditRatio ? finalMax : initialConfig.finalMax;
  const draftConfig: ScoringConfig = {
    collectMax: effectiveCollectMax,
    midtermMax: effectiveMidtermMax,
    finalMax: effectiveFinalMax,
    units,
  };
  const cfgCheck = validateScoringConfig(draftConfig);

  const addUnit = () => {
    const nextIdx = units.length + 1;
    const remain = Math.max(5, Math.round((effectiveCollectMax - unitSum) * 100) / 100);
    setUnits([...units, { id: `u${Date.now().toString(36).slice(-4)}`, name: `หน่วยที่ ${nextIdx}`, maxScore: remain > 0 ? remain : 10 }]);
  };

  const updateUnit = (idx: number, patch: Partial<ScoreUnit>) => {
    setUnits(units.map((u, i) => (i === idx ? { ...u, ...patch } : u)));
  };

  const removeUnit = (idx: number) => {
    setUnits(units.filter((_, i) => i !== idx));
  };

  const report = previewState.report;

  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/40">
      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-blue-100 px-2.5 py-1 font-semibold text-blue-900 dark:bg-blue-950 dark:text-blue-200">
            สัดส่วน {initialConfig.collectMax}:{initialConfig.midtermMax}:{initialConfig.finalMax}
          </span>
          <span className="text-zinc-600 dark:text-zinc-400">
            เก็บระหว่างภาค {initialConfig.units.length} หน่วย ({initialConfig.units.map((u) => `${u.name}:${u.maxScore}`).join(" · ")})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOpenSection(openSection === "units" ? "none" : "units")}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              openSection === "units"
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            }`}
          >
            ⚙️ กำหนดคะแนนหน่วย ({initialConfig.units.length})
          </button>
          <button
            type="button"
            onClick={() => setOpenSection(openSection === "ratio" ? "none" : "ratio")}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              openSection === "ratio"
                ? "border-amber-600 bg-amber-600 text-white"
                : "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            }`}
          >
            🔒 กลาง/ปลายภาค {pendingRatioRequests.length > 0 && `(${pendingRatioRequests.length})`}
          </button>
          <a
            href={`/${schoolCode}/manage/academic/gradebook/template?offeringId=${offeringId}`}
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            ⬇ ส่งออก Excel Template
          </a>
          <button
            type="button"
            onClick={() => setOpenSection(openSection === "excel" ? "none" : "excel")}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              openSection === "excel"
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
            }`}
          >
            ⬆ นำเข้าคะแนนจาก Excel
          </button>
        </div>
      </div>

      {/* Panel 1: Per-Unit Scoring Structure Editor */}
      {openSection === "units" && (
        <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">กำหนดคะแนนเก็บรายหน่วย (กี่หน่วยก็ได้)</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                ครูผู้สอนกำหนดชื่อหน่วยและคะแนนเต็มได้อิสระ โดยผลรวมทุกหน่วยต้องเท่ากับ <b>{effectiveCollectMax} คะแนน</b>
              </p>
            </div>
            <button
              type="button"
              onClick={addUnit}
              className="rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-200"
            >
              + เพิ่มหน่วยการเรียนรู้
            </button>
          </div>

          {canEditRatio && (
            <div className="grid gap-2 rounded-lg border border-amber-200 bg-amber-50/50 p-3 sm:grid-cols-3 dark:border-amber-900/50 dark:bg-amber-950/20">
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium">เก็บระหว่างภาค (เต็ม)</span>
                <input type="number" min={0} max={100} value={collectMax} onChange={(e) => setCollectMax(Number(e.target.value))} className={inp} />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium">กลางภาค (เต็ม)</span>
                <input type="number" min={0} max={100} value={midtermMax} onChange={(e) => setMidtermMax(Number(e.target.value))} className={inp} />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium">ปลายภาค (เต็ม)</span>
                <input type="number" min={0} max={100} value={finalMax} onChange={(e) => setFinalMax(Number(e.target.value))} className={inp} />
              </label>
            </div>
          )}

          <div className="space-y-2">
            {units.map((u, idx) => (
              <div key={u.id} className="grid items-center gap-2 sm:grid-cols-[1fr_10rem_6.5rem_auto]">
                <input
                  value={u.name}
                  onChange={(e) => updateUnit(idx, { name: e.target.value })}
                  placeholder={`ชื่อหน่วยที่ ${idx + 1}`}
                  className={inp}
                />
                <input
                  value={u.indicator ?? ""}
                  onChange={(e) => updateUnit(idx, { indicator: e.target.value })}
                  placeholder="ตัวชี้วัด (ไม่บังคับ)"
                  className={inp}
                />
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step="0.5"
                    value={u.maxScore}
                    onChange={(e) => updateUnit(idx, { maxScore: Number(e.target.value) })}
                    className={`${inp} w-full pr-10 text-center font-semibold tabular-nums`}
                  />
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-400">คะแนน</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeUnit(idx)}
                  disabled={units.length <= 1}
                  className="rounded-lg px-2 py-1.5 text-xs text-red-600 hover:bg-red-50 disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  ลบ
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
            <div className="font-medium">
              ผลรวมคะแนนทุกหน่วย:{" "}
              <span className={Math.abs(unitSum - effectiveCollectMax) < 0.001 ? "font-bold text-emerald-700 dark:text-emerald-400" : "font-bold text-red-600 dark:text-red-400"}>
                {unitSum} / {effectiveCollectMax} คะแนน
              </span>
              {!cfgCheck.ok && <span className="ml-2 text-red-600 dark:text-red-400">({cfgCheck.error})</span>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <form onSubmit={submitWithoutReset(unitAction)}>
                <input type="hidden" name="offeringId" value={offeringId} />
                <input type="hidden" name="scoringConfig" value={JSON.stringify(draftConfig)} />
                <button
                  disabled={savingUnits || !cfgCheck.ok}
                  className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingUnits ? "กำลังบันทึก…" : "บันทึกโครงสร้างหน่วย"}
                </button>
              </form>
              <form onSubmit={submitWithoutReset(copyAction)}>
                <input type="hidden" name="offeringId" value={offeringId} />
                <button
                  disabled={copyingUnits}
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {copyingUnits ? "กำลังคัดลอก…" : "คัดลอกไปทุกห้องที่สอนวิชานี้"}
                </button>
              </form>
            </div>
          </div>
          {unitState.ok && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">✓ {unitState.ok}</p>}
          {unitState.error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{unitState.error}</p>}
          {copyState.ok && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">✓ {copyState.ok}</p>}
          {copyState.error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{copyState.error}</p>}
        </div>
      )}

      {/* Panel 2: Midterm/Final Ratio Lock & Request to Measurement/Registrar */}
      {openSection === "ratio" && (
        <div className="space-y-3 rounded-xl border border-amber-200 bg-white p-4 dark:border-amber-900/50 dark:bg-zinc-900">
          <div>
            <h3 className="text-sm font-bold">สัดส่วนคะแนน กลางภาค / ปลายภาค (ควบคุมโดยงานวัดผล/ทะเบียน)</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              ปัจจุบัน: เก็บระหว่างภาค <b>{initialConfig.collectMax}</b> · กลางภาค <b>{initialConfig.midtermMax}</b> · ปลายภาค <b>{initialConfig.finalMax}</b> (รวม 100)
            </p>
          </div>

          {!canEditRatio && (
            <form onSubmit={submitWithoutReset(reqAction)} className="space-y-3 rounded-lg bg-amber-50/50 p-3 dark:bg-amber-950/20">
              <input type="hidden" name="offeringId" value={offeringId} />
              <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">ส่งคำขอปรับสัดส่วนกลางภาค / ปลายภาค แจ้งงานวัดผลและทะเบียน</p>
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-xs">
                  <span>เก็บระหว่างภาค</span>
                  <input name="collectMax" type="number" min={0} max={100} value={reqCollect} onChange={(e) => setReqCollect(Number(e.target.value))} className={inp} />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span>กลางภาค</span>
                  <input name="midtermMax" type="number" min={0} max={100} value={reqMid} onChange={(e) => setReqMid(Number(e.target.value))} className={inp} />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span>ปลายภาค</span>
                  <input name="finalMax" type="number" min={0} max={100} value={reqFinal} onChange={(e) => setReqFinal(Number(e.target.value))} className={inp} />
                </label>
              </div>
              <input
                name="reason"
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                placeholder="เหตุผลในการขอปรับสัดส่วน (เช่น วิชาปฏิบัติเน้นเก็บ 80 : กลางภาค 0 : ปลายภาค 20)"
                className={`${inp} w-full`}
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  disabled={requestingRatio || reqCollect + reqMid + reqFinal !== 100}
                  className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {requestingRatio ? "กำลังส่งคำขอ…" : `ส่งคำขอแจ้งงานวัดผล (${reqCollect}:${reqMid}:${reqFinal})`}
                </button>
                {reqCollect + reqMid + reqFinal !== 100 && (
                  <span className="text-xs text-red-600 dark:text-red-400">ผลรวมต้องเท่ากับ 100 (ขณะนี้ {reqCollect + reqMid + reqFinal})</span>
                )}
              </div>
              {reqState.ok && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">✓ {reqState.ok}</p>}
              {reqState.error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{reqState.error}</p>}
            </form>
          )}

          {pendingRatioRequests.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold">คำขอปรับสัดส่วนที่รออนุมัติ ({pendingRatioRequests.length})</p>
              {pendingRatioRequests.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 p-2.5 text-xs dark:border-zinc-800">
                  <div>
                    <span className="font-semibold">{r.offeringLabel}</span> · ขอปรับเป็น{" "}
                    <b>
                      {r.collectMax}:{r.midtermMax}:{r.finalMax}
                    </b>
                    {r.reason && <span className="block text-zinc-500">เหตุผล: {r.reason}</span>}
                  </div>
                  {canEditRatio ? (
                    <div className="flex gap-1.5">
                      <form onSubmit={submitWithoutReset(reviewAction)}>
                        <input type="hidden" name="requestId" value={r.id} />
                        <input type="hidden" name="decision" value="APPROVED" />
                        <button disabled={reviewing} className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700">
                          อนุมัติ
                        </button>
                      </form>
                      <form onSubmit={submitWithoutReset(reviewAction)}>
                        <input type="hidden" name="requestId" value={r.id} />
                        <input type="hidden" name="decision" value="REJECTED" />
                        <button disabled={reviewing} className="rounded bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700">
                          ไม่อนุมัติ
                        </button>
                      </form>
                    </div>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      รออนุมัติจากวัดผล
                    </span>
                  )}
                </div>
              ))}
              {reviewState.ok && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">✓ {reviewState.ok}</p>}
              {reviewState.error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{reviewState.error}</p>}
            </div>
          )}
        </div>
      )}

      {/* Panel 3: Excel Import with 5-Gate Pre-Save Validation Report */}
      {openSection === "excel" && (
        <div className="space-y-3 rounded-xl border border-indigo-200 bg-white p-4 dark:border-indigo-900/50 dark:bg-zinc-900">
          <div>
            <h3 className="text-sm font-bold">นำเข้าคะแนนจากไฟล์ Excel (.xlsx) พร้อมรายงานตรวจสอบก่อนบันทึก</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              ดาวน์โหลดไฟล์ Template ของห้องนี้ → กรอกคะแนนใน Excel → อัปโหลดกลับมาตรวจสอบ 5 ด่าน (โครงสร้างหน่วย, รหัสนักเรียน, คะแนนแต่ละหน่วยไม่เกินเต็ม, เกรดจำลอง) ก่อนกดยืนยันบันทึกจริง
            </p>
          </div>

          <form onSubmit={submitWithoutReset(previewAction)} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="offeringId" value={offeringId} />
            <input
              type="file"
              name="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              required
              className="text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-800 hover:file:bg-indigo-100 dark:file:bg-indigo-950 dark:file:text-indigo-200"
            />
            <button
              disabled={previewing}
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {previewing ? "กำลังตรวจสอบไฟล์…" : "ตรวจสอบไฟล์ Excel ก่อนบันทึก"}
            </button>
          </form>

          {previewState.error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{previewState.error}</p>}

          {report && (
            <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/40">
              {/* Summary Pills */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  🟢 ผ่านพร้อมบันทึก: {report.summary.validCount} คน
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 font-bold ${
                    report.summary.errorCount > 0
                      ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                      : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}
                >
                  🔴 ผิดพลาด: {report.summary.errorCount} จุด
                </span>
                <span className="rounded-full bg-amber-100 px-2.5 py-1 font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  🟡 คำเตือน: {report.summary.warningCount} จุด
                </span>
                <span className="rounded-full bg-blue-100 px-2.5 py-1 font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                  เกรดเปลี่ยน: {report.summary.gradeChangedCount} คน
                </span>
              </div>

              {/* Red Errors (blocking) */}
              {report.errors.length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 dark:border-red-900/60 dark:bg-red-950/30">
                  <p className="mb-1.5 text-xs font-bold text-red-800 dark:text-red-300">
                    พบข้อผิดพลาด {report.errors.length} จุด — กรุณาแก้ไขในไฟล์ Excel แล้วอัปโหลดใหม่ก่อนบันทึก:
                  </p>
                  <ul className="max-h-48 space-y-1 overflow-y-auto text-xs text-red-900 dark:text-red-200">
                    {report.errors.map((e, i) => (
                      <li key={i}>
                        • {e.row > 0 ? `แถว ${e.row}` : "ไฟล์"}{" "}
                        {e.studentCode && <span className="font-mono">({e.studentCode} {e.studentName})</span>} ·{" "}
                        <b>{e.column}:</b> {e.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Yellow Warnings (non-blocking) */}
              {report.warnings.length > 0 && (
                <details className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
                  <summary className="cursor-pointer font-semibold text-amber-900 dark:text-amber-200">
                    ดูคำเตือน ({report.warnings.length} รายการ — ยืนยันบันทึกได้)
                  </summary>
                  <ul className="mt-1.5 max-h-40 space-y-1 overflow-y-auto text-amber-900 dark:text-amber-200">
                    {report.warnings.map((w, i) => (
                      <li key={i}>
                        • {w.row > 0 ? `แถว ${w.row}` : "ตรวจสอบ"} {w.studentCode && `(${w.studentCode})`} · {w.column}: {w.message}
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {/* Valid Preview Table + Confirm Button */}
              {report.validRows.length > 0 && (
                <details open={report.ok} className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                  <summary className="cursor-pointer font-semibold">
                    ตัวอย่างคะแนนที่ผ่านการตรวจสอบ ({report.validRows.length} คน)
                  </summary>
                  <div className="mt-2 max-h-56 overflow-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-zinc-50 text-zinc-500 dark:bg-zinc-800">
                        <tr>
                          <th className="px-2 py-1 text-left">รหัส</th>
                          <th className="px-2 py-1 text-left">ชื่อ–นามสกุล</th>
                          <th className="px-2 py-1 text-center">รวมเก็บ</th>
                          <th className="px-2 py-1 text-center">กลางภาค</th>
                          <th className="px-2 py-1 text-center">ปลายภาค</th>
                          <th className="px-2 py-1 text-center">รวม</th>
                          <th className="px-2 py-1 text-center">เกรดเดิม → ใหม่</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {report.validRows.map((vr) => (
                          <tr key={vr.enrollmentId}>
                            <td className="px-2 py-1 font-mono">{vr.studentCode}</td>
                            <td className="px-2 py-1">{vr.studentName}</td>
                            <td className="px-2 py-1 text-center tabular-nums">{vr.scoreCollect ?? "—"}</td>
                            <td className="px-2 py-1 text-center tabular-nums">{vr.scoreMidterm ?? "—"}</td>
                            <td className="px-2 py-1 text-center tabular-nums">{vr.scoreFinal ?? "—"}</td>
                            <td className="px-2 py-1 text-center font-bold tabular-nums">{vr.scoreTotal ?? "—"}</td>
                            <td className="px-2 py-1 text-center font-semibold">
                              {vr.oldGrade ?? "—"} →{" "}
                              <span className="text-blue-700 dark:text-blue-400">{vr.newGrade ?? "—"}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}

              {report.ok && (
                <form onSubmit={submitWithoutReset(confirmAction)} className="flex flex-wrap items-center gap-3 pt-1">
                  <input type="hidden" name="offeringId" value={offeringId} />
                  <input type="hidden" name="validRows" value={JSON.stringify(report.validRows)} />
                  <button
                    disabled={confirming}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {confirming ? "กำลังบันทึกคะแนนลง ปพ.5…" : `✓ ยืนยันบันทึกคะแนนทั้ง ${report.validRows.length} คนลง ปพ.5`}
                  </button>
                  {confirmState.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {confirmState.ok}</span>}
                  {confirmState.error && <span className="text-xs font-semibold text-red-600 dark:text-red-400">{confirmState.error}</span>}
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
