"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { confirmDialog } from "@/components/confirm-dialog";
import { submitWithoutReset } from "@/lib/form-submit";
import { NUMBER_ORDERS, type NumberOrder } from "@/core/students/numbers";
import { autoNumberRoom, saveRoomNumbers, type NumbersState } from "./actions";

export type NumberRoomSummary = { id: string; label: string; total: number; missing: number; duplicates: number };
export type NumberStudent = { id: string; number: number | null; code: string; name: string; gender: string | null };

const inp = "rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export function NumbersManager({
  schoolCode,
  yearId,
  years,
  rooms,
  selectedRoomId,
  students,
}: {
  schoolCode: string;
  yearId: string;
  years: { year: number; current: boolean }[];
  rooms: NumberRoomSummary[];
  selectedRoomId: string;
  students: NumberStudent[];
}) {
  const router = useRouter();
  const base = `/${schoolCode}/manage/students/numbers`;
  const yearNow = years.find((y) => y.current)?.year;
  const [order, setOrder] = useState<NumberOrder>("dmc");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const missingRooms = rooms.filter((r) => r.missing > 0);
  const missingTotal = missingRooms.reduce((a, r) => a + r.missing, 0);

  const runAll = async () => {
    const ok = await confirmDialog({
      title: `จัดเลขที่ ${missingTotal} คนใน ${missingRooms.length} ห้อง?`,
      message: `ให้เลขที่เฉพาะนักเรียนที่ยังไม่มีเลขที่ (${NUMBER_ORDERS[order]}) · คนที่มีเลขที่แล้วไม่เปลี่ยน — คนใหม่ได้เลขต่อจากเลขสุดท้ายของห้อง`,
      confirmText: "จัดเลขที่",
    });
    if (!ok) return;
    let done = 0;
    let changed = 0;
    for (const r of missingRooms) {
      setBusy(`กำลังจัด ${r.label} (${done + 1}/${missingRooms.length})`);
      const res = await autoNumberRoom(schoolCode, yearId, r.id, order, "missing");
      if ("error" in res) {
        setMsg(`${r.label}: ${res.error}`);
        break;
      }
      changed += res.changed;
      done++;
    }
    setBusy(null);
    setMsg((m) => m ?? `✓ จัดเลขที่แล้ว ${changed} คน (${done} ห้อง)`);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          ปีการศึกษา
          <select value={yearNow} onChange={(e) => router.push(`${base}?year=${e.target.value}`)} className={inp}>
            {years.map((y) => (
              <option key={y.year} value={y.year}>
                {y.year}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          วิธีเรียงเมื่อจัดอัตโนมัติ
          <select value={order} onChange={(e) => setOrder(e.target.value as NumberOrder)} className={inp}>
            {Object.entries(NUMBER_ORDERS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={!!busy || missingTotal === 0}
          onClick={runAll}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {missingTotal ? `จัดเลขที่ให้ทุกคนที่ยังไม่มี (${missingTotal} คน)` : "✓ ทุกคนมีเลขที่แล้ว"}
        </button>
        {busy && <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">{busy}</span>}
        {msg && !busy && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{msg}</span>}
      </div>

      <div className="grid gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {rooms.map((r) => (
          <Link
            key={r.id}
            href={`${base}?year=${yearNow}&class=${r.id}`}
            className={`rounded-xl border p-2.5 text-sm transition hover:shadow-sm ${
              r.id === selectedRoomId
                ? "border-blue-500 bg-blue-50 dark:border-blue-600 dark:bg-blue-950/40"
                : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            }`}
          >
            <div className="font-semibold">{r.label}</div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">{r.total} คน</div>
            {r.missing > 0 ? (
              <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">ยังไม่มีเลขที่ {r.missing}</div>
            ) : r.duplicates > 0 ? (
              <div className="text-xs font-semibold text-red-600 dark:text-red-400">เลขที่ซ้ำ {r.duplicates}</div>
            ) : (
              <div className="text-xs text-emerald-700 dark:text-emerald-400">✓ ครบ</div>
            )}
          </Link>
        ))}
      </div>

      {selectedRoomId && (
        <RoomEditor
          key={selectedRoomId + students.map((s) => s.number).join(",")}
          schoolCode={schoolCode}
          yearId={yearId}
          roomId={selectedRoomId}
          roomLabel={rooms.find((r) => r.id === selectedRoomId)?.label ?? ""}
          order={order}
          students={students}
        />
      )}
    </div>
  );
}

function RoomEditor({
  schoolCode,
  yearId,
  roomId,
  roomLabel,
  order,
  students,
}: {
  schoolCode: string;
  yearId: string;
  roomId: string;
  roomLabel: string;
  order: NumberOrder;
  students: NumberStudent[];
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(students.map((s) => [s.id, s.number?.toString() ?? ""])));
  const [state, action, saving] = useActionState<NumbersState, FormData>(saveRoomNumbers.bind(null, schoolCode), {});
  const [renumbering, setRenumbering] = useState(false);

  const dupes = useMemo(() => {
    const c = new Map<string, number>();
    for (const v of Object.values(values)) if (v.trim()) c.set(v.trim(), (c.get(v.trim()) ?? 0) + 1);
    return new Set([...c].filter(([, n]) => n > 1).map(([k]) => k));
  }, [values]);
  const dirty = students.filter((s) => (values[s.id] ?? "") !== (s.number?.toString() ?? "")).length;

  const renumberAll = async () => {
    const ok = await confirmDialog({
      title: `เรียงเลขที่ใหม่ทั้งห้อง ${roomLabel}?`,
      message: `ทุกคนในห้องจะได้เลขที่ใหม่ 1–${students.length} (${NUMBER_ORDERS[order]}) — เลขที่เดิมจะถูกแทน`,
      confirmText: "เรียงใหม่",
    });
    if (!ok) return;
    setRenumbering(true);
    await autoNumberRoom(schoolCode, yearId, roomId, order, "all");
    setRenumbering(false);
    router.refresh();
  };

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">เลขที่ห้อง {roomLabel}</h2>
        <button
          type="button"
          disabled={renumbering}
          onClick={renumberAll}
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          {renumbering ? "กำลังเรียง…" : "↻ เรียงเลขที่ใหม่ทั้งห้อง"}
        </button>
      </div>
      <form onSubmit={submitWithoutReset(action)} className="mt-3 space-y-3">
        <input type="hidden" name="classroomId" value={roomId} />
        <input type="hidden" name="numbers" value={JSON.stringify(students.map((s) => ({ id: s.id, number: values[s.id] ?? "" })))} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
              <tr>
                <th className="w-24 px-2 py-2">เลขที่</th>
                <th className="w-28 px-2 py-2">เลขประจำตัว</th>
                <th className="px-2 py-2">ชื่อ – นามสกุล</th>
                <th className="w-16 px-2 py-2">เพศ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {students.map((s) => {
                const v = values[s.id] ?? "";
                const isDup = v.trim() !== "" && dupes.has(v.trim());
                return (
                  <tr key={s.id}>
                    <td className="px-2 py-1">
                      <input
                        inputMode="numeric"
                        value={v}
                        onChange={(e) => setValues((x) => ({ ...x, [s.id]: e.target.value.replace(/[^0-9]/g, "").slice(0, 2) }))}
                        className={`${inp} w-16 text-center tabular-nums ${isDup ? "border-red-500 bg-red-50 dark:border-red-500 dark:bg-red-950/40" : ""}`}
                      />
                    </td>
                    <td className="px-2 py-1 font-mono text-xs">{s.code}</td>
                    <td className="px-2 py-1">{s.name}</td>
                    <td className="px-2 py-1 text-xs text-zinc-500">{s.gender === "FEMALE" ? "หญิง" : s.gender === "MALE" ? "ชาย" : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={saving || dupes.size > 0 || dirty === 0}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? "กำลังบันทึก…" : `บันทึกเลขที่${dirty ? ` (${dirty} คน)` : ""}`}
          </button>
          {dupes.size > 0 && <span className="text-xs font-semibold text-red-600 dark:text-red-400">เลขที่ซ้ำ: {[...dupes].join(", ")}</span>}
          {state.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {state.ok}</span>}
          {state.error && <span className="text-xs font-semibold text-red-600 dark:text-red-400">{state.error}</span>}
        </div>
      </form>
    </section>
  );
}
