"use client";

import { useActionState, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { DraftStatus, RestoreDraftBanner } from "@/components/draft-status";
import { guardSave, useDraftBackup } from "@/lib/draft-backup";
import { submitWithoutReset } from "@/lib/form-submit";
import { DAILY_CODES, countCodes, dailyMeta, thaiDate, addDays } from "@/core/attendance/daily-codes";
import { saveDailyCheck, type DailyState } from "../actions";

export type CheckStudent = {
  id: string;
  number: number | null;
  code: string;
  name: string;
  firstName: string;
  male: boolean;
  photo: string | null;
  /** saved code for this day, "." = not checked */
  saved: string;
  note: string;
};

type Draft = Record<string, { c: string; n: string }>;
const NEEDS_NOTE = new Set(["A", "K", "S"]);

export function CheckSheet({
  schoolCode,
  rooms,
  classroomId,
  roomLabel,
  advisors,
  iso,
  today,
  minDate,
  notSchoolDay,
  students,
  checked,
}: {
  schoolCode: string;
  rooms: { id: string; label: string; mine: boolean }[];
  classroomId: string;
  roomLabel: string;
  advisors: string[];
  iso: string;
  today: string;
  minDate: string;
  notSchoolDay: boolean;
  students: CheckStudent[];
  checked: { at: string; by: string | null } | null;
}) {
  const router = useRouter();
  const roomChecked = checked !== null;
  // not checked yet → everyone starts as "มา" (the teacher taps only the exceptions)
  const initial = useMemo<Draft>(
    () => Object.fromEntries(students.map((s) => [s.id, { c: s.saved !== "." ? s.saved : "P", n: s.note }])),
    [students],
  );
  const [draft, setDraft] = useState<Draft>(initial);
  const dirtyOf = (d: Draft) => students.filter((s) => (d[s.id]?.c ?? ".") !== s.saved || (d[s.id]?.n ?? "") !== s.note).length;
  const dirty = dirtyOf(draft);
  const backup = useDraftBackup({ key: `daily:${classroomId}:${iso}`, value: draft, dirtyCount: dirty, differsFromServer: (d) => dirtyOf(d) > 0 });
  const [state, action, saving] = useActionState<DailyState, FormData>(guardSave(saveDailyCheck.bind(null, schoolCode), "การเช็คชื่อ"), {});

  const counts = countCodes(students.map((s) => draft[s.id]?.c ?? "."));
  const atSchool = counts.present + counts.late + counts.activity;
  const setCode = (id: string, c: string) => setDraft((d) => ({ ...d, [id]: { c, n: NEEDS_NOTE.has(c) ? (d[id]?.n ?? "") : "" } }));
  const setNote = (id: string, n: string) => setDraft((d) => ({ ...d, [id]: { c: d[id]?.c ?? "P", n } }));
  const allPresent = () => setDraft(Object.fromEntries(students.map((s) => [s.id, { c: "P", n: "" }])));

  const go = (next: { class?: string; date?: string }) => {
    if (dirty > 0 && !window.confirm(`ยังไม่ได้บันทึก ${dirty} คน — เปลี่ยนห้อง/วันที่โดยไม่บันทึก?`)) return;
    const q = new URLSearchParams({ class: next.class ?? classroomId, date: next.date ?? iso });
    router.push(`/${schoolCode}/manage/attendance/check?${q}`);
  };

  const payload = JSON.stringify(students.map((s) => ({ s: s.id, c: draft[s.id]?.c ?? ".", n: draft[s.id]?.n || undefined })));
  const inputCls =
    "rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <div className="flex flex-col gap-3 pb-28">
      {/* room + date */}
      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
        <label className="flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
          ห้อง
          <select value={classroomId} onChange={(e) => go({ class: e.target.value })} className={inputCls}>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
                {r.mine ? " ★ ห้องที่ปรึกษา" : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-1">
          <button type="button" onClick={() => go({ date: addDays(iso, -1) })} disabled={iso <= minDate} className={`${inputCls} disabled:opacity-40`} aria-label="วันก่อนหน้า">
            ‹
          </button>
          <label className="flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
            วันที่
            <input type="date" value={iso} min={minDate} max={today} onChange={(e) => e.target.value && go({ date: e.target.value })} className={inputCls} />
          </label>
          <button type="button" onClick={() => go({ date: addDays(iso, 1) })} disabled={iso >= today} className={`${inputCls} disabled:opacity-40`} aria-label="วันถัดไป">
            ›
          </button>
          {iso !== today && (
            <button type="button" onClick={() => go({ date: today })} className="px-2 py-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400">
              วันนี้
            </button>
          )}
        </div>
        <div className="min-w-0 flex-1 text-right text-xs text-zinc-500 dark:text-zinc-400">
          <div className="font-semibold text-zinc-800 dark:text-zinc-100">
            {roomLabel} · {thaiDate(iso)}
          </div>
          <div>ครูที่ปรึกษา: {advisors.length ? advisors.join(", ") : "ยังไม่ได้กำหนด"}</div>
        </div>
      </div>

      {notSchoolDay && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          วันที่เลือกไม่ใช่วันเรียนตามที่ตั้งไว้ — เช็คได้ถ้ามีเรียนชดเชย
        </p>
      )}
      <p
        className={`rounded-xl px-4 py-2 text-sm ${roomChecked ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200" : "bg-sky-50 text-sky-900 dark:bg-sky-500/10 dark:text-sky-200"}`}
      >
        {roomChecked
          ? `✓ เช็คแล้วเมื่อ ${new Date(checked!.at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}${checked!.by ? ` โดย ${checked!.by}` : ""} — แก้แล้วกดบันทึกอีกครั้งได้`
          : "ยังไม่ได้เช็คห้องนี้ในวันนี้ — ตั้งให้ทุกคน “มา” ไว้แล้ว แตะเฉพาะคนที่ขาด สาย ลา หรือป่วย"}
      </p>

      {backup.backup && (
        <RestoreDraftBanner
          what="การเช็คชื่อ"
          savedAt={backup.backup.savedAt}
          count={dirtyOf(backup.backup.data)}
          onRestore={() => {
            const d = backup.restore();
            if (d) setDraft({ ...initial, ...d });
          }}
          onDiscard={backup.discard}
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={allPresent}
          className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          ✓ มาทั้งห้อง
        </button>
        {dirty > 0 && (
          <button
            type="button"
            onClick={() => setDraft(initial)}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            ↶ คืนค่าที่บันทึกไว้
          </button>
        )}
        <span className="text-xs text-zinc-500 dark:text-zinc-400">แตะปุ่มสถานะของแต่ละคน · ขาด/ลา/ป่วย ใส่หมายเหตุได้</span>
      </div>

      {students.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">ห้องนี้ยังไม่มีนักเรียน</p>
      ) : (
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
          {students.map((s) => {
            const cur = draft[s.id]?.c ?? ".";
            const meta = dailyMeta(cur);
            const changed = cur !== s.saved || (draft[s.id]?.n ?? "") !== s.note;
            return (
              <li key={s.id} className={`flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center ${changed ? "bg-amber-50/60 dark:bg-amber-500/5" : ""}`}>
                <div className="flex min-w-0 items-center gap-3 sm:w-72">
                  <span className="w-6 shrink-0 text-right text-sm tabular-nums text-zinc-500 dark:text-zinc-400">{s.number ?? "–"}</span>
                  {s.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- private, signed-in image route
                    <img src={s.photo} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-zinc-200 dark:ring-zinc-700" />
                  ) : (
                    <span
                      aria-hidden
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${s.male ? "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300" : "bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300"}`}
                    >
                      {s.firstName.slice(0, 1)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{s.name}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {s.code}
                      {meta && cur !== "P" && <span className={`ml-2 rounded border px-1.5 py-px text-[11px] font-semibold ${meta.cls}`}>{meta.short}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                  <div className="grid grid-cols-6 gap-1" role="radiogroup" aria-label={`สถานะของ ${s.name}`}>
                    {DAILY_CODES.map((d) => {
                      const m = dailyMeta(d.code)!;
                      const on = cur === d.code;
                      return (
                        <button
                          key={d.code}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => setCode(s.id, d.code)}
                          title={m.label}
                          className={`rounded-lg border px-1 py-2 text-xs font-semibold transition ${on ? m.cls + " ring-2 ring-offset-1 ring-current dark:ring-offset-zinc-900" : "border-zinc-200 text-zinc-500 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"}`}
                        >
                          {d.code === "E" ? "กิจกรรม" : m.short}
                        </button>
                      );
                    })}
                  </div>
                  {NEEDS_NOTE.has(cur) && (
                    <input
                      value={draft[s.id]?.n ?? ""}
                      onChange={(e) => setNote(s.id, e.target.value.slice(0, 120))}
                      placeholder="หมายเหตุ เช่น ผู้ปกครองโทรแจ้ง ไปโรงพยาบาล (ถ้ามี)"
                      className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* sticky save bar */}
      <form
        onSubmit={submitWithoutReset(action)}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur lg:left-auto lg:right-4 lg:bottom-4 lg:w-[min(720px,calc(100%-18rem))] lg:rounded-2xl lg:border dark:border-zinc-800 dark:bg-zinc-950/95"
      >
        <input type="hidden" name="classroomId" value={classroomId} />
        <input type="hidden" name="date" value={iso} />
        <input type="hidden" name="payload" value={payload} />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
              มา {atSchool}/{counts.total}
            </span>
            {counts.late > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">สาย {counts.late}</span>}
            {counts.absent > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-800 dark:bg-red-500/15 dark:text-red-300">ขาด {counts.absent}</span>}
            {counts.leave + counts.sick > 0 && (
              <span className="rounded-full bg-purple-100 px-2 py-0.5 text-purple-800 dark:bg-purple-500/15 dark:text-purple-300">ลา/ป่วย {counts.leave + counts.sick}</span>
            )}
          </div>
          <DraftStatus dirtyCount={dirty} online={backup.online} unit="คน" />
          <button
            type="submit"
            disabled={saving || students.length === 0}
            className="ml-auto rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "กำลังบันทึก…" : roomChecked ? "บันทึกการแก้ไข" : "บันทึกการเช็คชื่อ"}
          </button>
        </div>
        {state.error && <p className="mt-2 text-sm text-red-700 dark:text-red-400">{state.error}</p>}
        {state.ok && dirty === 0 && <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">✓ {state.ok}</p>}
      </form>
    </div>
  );
}
