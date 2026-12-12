"use client";

import { useState } from "react";
import { confirmDialog } from "@/components/confirm-dialog";

export type FillColumn = {
  key: string; // "unit:<id>" | "midterm" | "final"
  label: string;
  max: number;
  /** งานวัดผล (admin) opened this kind of score */
  windowOpen: boolean;
  /** the teacher ticked this column open */
  unlocked: boolean;
};

export type FillMode = "empty" | "all";
export type FillPreview = { fill: number; overwrite: number; locked: number };

/**
 * "เติมคะแนนทั้งห้อง": pick an open column, type one score, fill every student's cell.
 * Checks 0 ≤ score ≤ full mark, warns before overwriting, and keeps an undo history.
 * Only changes the drafts — the teacher still presses "บันทึกคะแนน".
 */
export function BulkFillPanel({
  columns,
  preview,
  onFill,
  onUnlock,
  onUndo,
  undoLabel,
}: {
  columns: FillColumn[];
  preview: (key: string, mode: FillMode) => FillPreview;
  onFill: (key: string, value: string, mode: FillMode, label: string) => number;
  onUnlock: (key: string) => void;
  onUndo: () => void;
  undoLabel: string | null;
}) {
  const firstReady = columns.find((c) => c.windowOpen && c.unlocked) ?? columns[0];
  const [colKey, setColKey] = useState(firstReady?.key ?? "");
  const [value, setValue] = useState("");
  const [mode, setMode] = useState<FillMode>("empty");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  // falls back when the scoring structure changes and the chosen column is gone
  const col = columns.find((c) => c.key === colKey) ?? firstReady;
  if (!col) return null;

  const num = value.trim() === "" ? null : Number(value);
  const valueError =
    value.trim() === ""
      ? null
      : !Number.isFinite(num)
        ? "กรอกเป็นตัวเลข"
        : num! < 0
          ? "คะแนนติดลบไม่ได้"
          : num! > col.max
            ? `เกินคะแนนเต็ม ${col.max}`
            : Math.round(num! * 100) !== num! * 100
              ? "ทศนิยมได้ไม่เกิน 2 ตำแหน่ง"
              : null;
  const ready = col.windowOpen && col.unlocked && num !== null && !valueError;
  const p = preview(col.key, mode);

  async function fill() {
    if (!col || !ready) return;
    if (p.fill === 0) {
      setMessage({ tone: "error", text: mode === "empty" ? "ทุกคนมีคะแนนในคอลัมน์นี้แล้ว — เลือก “ทับทุกช่อง” ถ้าต้องการเปลี่ยน" : "ไม่มีช่องที่เติมได้" });
      return;
    }
    const ok = await confirmDialog({
      title: `เติม ${num} คะแนน ใน “${col.label}”?`,
      message:
        `จะกำหนดคะแนน ${num}/${col.max} ให้นักเรียน ${p.fill} คน` +
        (p.overwrite > 0 ? ` — ⚠ ทับคะแนนเดิม ${p.overwrite} คน` : "") +
        (p.locked > 0 ? ` (ข้าม ${p.locked} คนที่ถูกล็อก)` : "") +
        " · กด “ย้อนกลับ” ได้ถ้าเติมผิด และยังไม่บันทึกจนกว่าจะกด “บันทึกคะแนน”",
      confirmText: "เติมคะแนน",
    });
    if (!ok) return;
    const n = onFill(col.key, String(num), mode, `${col.label} = ${num}`);
    setMessage({ tone: "ok", text: `เติม ${num} คะแนนให้ ${n} คนแล้ว — อย่าลืมกด “บันทึกคะแนน & เกรด ปพ.5”` });
  }

  const statusOf = (c: FillColumn) => (!c.windowOpen ? "🔒 งานวัดผลปิด" : c.unlocked ? "🔓 เปิดแก้ไข" : "☐ ยังไม่ติ๊กเปิด");

  return (
    <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 px-3 py-2.5 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/20">
      <div className="flex flex-wrap items-end gap-2">
        <span className="self-center font-semibold text-indigo-900 dark:text-indigo-200">⚡ เติมคะแนนทั้งห้อง</span>
        <label className="flex flex-col gap-0.5">
          <span className="text-[11px] text-zinc-600 dark:text-zinc-400">ช่องคะแนน</span>
          <select
            value={col?.key ?? ""}
            onChange={(e) => {
              setColKey(e.target.value);
              setMessage(null);
            }}
            className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
          >
            {columns.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label} (เต็ม {c.max}) · {statusOf(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-0.5">
          <span className="text-[11px] text-zinc-600 dark:text-zinc-400">คะแนน (0–{col.max})</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            max={col.max}
            step="0.5"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setMessage(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault(); // never submit the gradebook form from here
                fill();
              }
            }}
            className={`w-24 rounded-md border bg-white px-2 py-1.5 text-center tabular-nums dark:bg-zinc-900 ${valueError ? "border-red-500 ring-1 ring-red-400" : "border-zinc-300 dark:border-zinc-700"}`}
          />
        </label>
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] text-zinc-600 dark:text-zinc-400">เติมลงใน</span>
          <div className="flex overflow-hidden rounded-md border border-zinc-300 dark:border-zinc-700">
            {(
              [
                ["empty", "เฉพาะช่องว่าง"],
                ["all", "ทับทุกช่อง"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-2.5 py-1.5 font-medium ${mode === m ? (m === "all" ? "bg-amber-500 text-white" : "bg-indigo-600 text-white") : "bg-white text-zinc-700 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          disabled={!ready}
          onClick={fill}
          className="rounded-md bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
        >
          เติมคะแนน{ready ? ` (${p.fill} คน)` : ""}
        </button>
        <button
          type="button"
          disabled={!undoLabel}
          onClick={() => {
            onUndo();
            setMessage({ tone: "ok", text: `ย้อนกลับ “${undoLabel}” แล้ว` });
          }}
          title={undoLabel ? `ย้อนกลับ: ${undoLabel}` : "ยังไม่มีอะไรให้ย้อนกลับ"}
          className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          ↶ ย้อนกลับ
        </button>
      </div>

      {/* Conditions */}
      {!col.windowOpen ? (
        <p className="mt-2 text-red-600 dark:text-red-400">🔒 งานวัดผลยังไม่เปิดการกรอกคะแนนช่องนี้ — ติดต่องานวัดผลให้เปิดก่อน</p>
      ) : !col.unlocked ? (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-amber-800 dark:text-amber-300">
          ⚠ คอลัมน์ “{col.label}” ยังไม่ได้ติ๊กเปิดแก้ไข — เปิดก่อนจึงจะเติมคะแนนได้
          <button
            type="button"
            onClick={() => onUnlock(col.key)}
            className="rounded-md border border-amber-400 bg-white px-2 py-0.5 font-semibold text-amber-900 hover:bg-amber-50 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200"
          >
            🔓 เปิดคอลัมน์นี้
          </button>
        </p>
      ) : valueError ? (
        <p className="mt-2 text-red-600 dark:text-red-400">{valueError}</p>
      ) : mode === "all" && p.overwrite > 0 ? (
        <p className="mt-2 text-amber-800 dark:text-amber-300">⚠ โหมดทับทุกช่อง: คะแนนเดิม {p.overwrite} คนจะถูกแทนที่</p>
      ) : null}
      {message && (
        <p role="status" className={`mt-1.5 ${message.tone === "error" ? "text-red-600 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
