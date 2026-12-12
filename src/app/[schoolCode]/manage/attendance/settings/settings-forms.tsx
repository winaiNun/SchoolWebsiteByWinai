"use client";

import { useActionState, useMemo, useState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { WEEKDAY_LABELS, type DailySettings } from "@/core/attendance/daily-codes";
import { saveAdvisors, saveDailySettings, setHomeSectionVisible, type DailyState } from "../actions";

const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";
const input = "rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950";
const btn = "rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50";

function Msg({ state }: { state: DailyState }) {
  if (state.error) return <p className="text-sm text-red-700 dark:text-red-400">{state.error}</p>;
  if (state.ok) return <p className="text-sm text-emerald-700 dark:text-emerald-400">✓ {state.ok}</p>;
  return null;
}

export function SettingsForm({ schoolCode, settings }: { schoolCode: string; settings: DailySettings }) {
  const [state, action, saving] = useActionState<DailyState, FormData>(saveDailySettings.bind(null, schoolCode), {});
  return (
    <form onSubmit={submitWithoutReset(action)} className={card}>
      <h2 className="font-bold">เวลาเข้าแถวและวันเรียน</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm">
          เวลาเข้าแถว
          <input type="time" name="lineUpTime" defaultValue={settings.lineUpTime} className={input} required />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          นับว่าสายหลังเวลา
          <input type="time" name="lateAfter" defaultValue={settings.lateAfter} className={input} required />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          เตือนห้องที่ยังไม่เช็คหลังเวลา
          <input type="time" name="remindAfter" defaultValue={settings.remindAfter} className={input} required />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          ครูแก้ย้อนหลังได้ (วัน)
          <input type="number" name="editDays" min={0} max={60} defaultValue={settings.editDays} className={input} required />
        </label>
      </div>
      <fieldset className="mt-3">
        <legend className="text-sm">วันเรียน</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <label key={d} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1 text-sm dark:border-zinc-700">
              <input type="checkbox" name={`day${d}`} defaultChecked={settings.schoolDays.includes(d)} />
              {WEEKDAY_LABELS[d]}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
        ตอนนี้ครูที่ปรึกษาเลือกสถานะ “สาย” เอง · เวลาเริ่มนับสายจะใช้ตัดสินอัตโนมัติเมื่อเปิดการเช็คอินด้วยตัวเอง (ระยะถัดไป) · แอดมินแก้ย้อนหลังได้ทุกวัน
      </p>
      <div className="mt-4 flex items-center gap-3">
        <button className={btn} disabled={saving}>
          {saving ? "กำลังบันทึก…" : "บันทึกการตั้งค่า"}
        </button>
        <Msg state={state} />
      </div>
    </form>
  );
}

export type AdvisorRoom = { id: string; label: string; grade: string; students: number; a1: string; a2: string };
type StaffOpt = { id: string; name: string; position: string; hasAccount: boolean };

export function AdvisorsForm({ schoolCode, yearId, year, rooms, staff }: { schoolCode: string; yearId: string; year: number; rooms: AdvisorRoom[]; staff: StaffOpt[] }) {
  const [state, action, saving] = useActionState<DailyState, FormData>(saveAdvisors.bind(null, schoolCode), {});
  const [picks, setPicks] = useState<Record<string, { a1: string; a2: string }>>(() => Object.fromEntries(rooms.map((r) => [r.id, { a1: r.a1, a2: r.a2 }])));
  const [onlyMissing, setOnlyMissing] = useState(false);
  const staffName = useMemo(() => new Map(staff.map((s) => [s.id, s.name])), [staff]);

  const roomsOf = new Map<string, string[]>();
  for (const r of rooms)
    for (const k of ["a1", "a2"] as const) {
      const sid = picks[r.id]?.[k];
      if (sid) roomsOf.set(sid, [...(roomsOf.get(sid) ?? []), r.label]);
    }
  const filled = rooms.filter((r) => picks[r.id]?.a1 || picks[r.id]?.a2).length;
  const changed = rooms.filter((r) => picks[r.id]?.a1 !== r.a1 || picks[r.id]?.a2 !== r.a2).length;
  const grades = [...new Set(rooms.map((r) => r.grade))];

  const set = (id: string, k: "a1" | "a2", v: string) => setPicks((p) => ({ ...p, [id]: { ...p[id], [k]: v } }));

  return (
    <form onSubmit={submitWithoutReset(action)} className={card}>
      <input type="hidden" name="yearId" value={yearId} />
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-bold">ครูที่ปรึกษา ปีการศึกษา {year}</h2>
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          กำหนดแล้ว {filled}/{rooms.length} ห้อง
        </span>
        <label className="ml-auto inline-flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
          แสดงเฉพาะห้องที่ยังไม่มีครูที่ปรึกษา
        </label>
      </div>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
        คนที่ 1 = ครูที่ปรึกษาหลัก · คนที่ 2 = ร่วม (ถ้ามี) · ครูที่ยังไม่มีบัญชีเข้าระบบ (ขึ้น “ไม่มีบัญชี”) จะยังเช็คชื่อเองไม่ได้
      </p>

      <div className="mt-4 flex flex-col gap-5">
        {grades.map((g) => {
          const list = rooms.filter((r) => r.grade === g && (!onlyMissing || !(picks[r.id]?.a1 || picks[r.id]?.a2)));
          if (list.length === 0) return null;
          return (
            <div key={g}>
              <h3 className="mb-2 text-sm font-semibold text-zinc-600 dark:text-zinc-300">{list[0].label.split("/")[0]}</h3>
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {list.map((r) => {
                  const p = picks[r.id] ?? { a1: "", a2: "" };
                  const isChanged = p.a1 !== r.a1 || p.a2 !== r.a2;
                  return (
                    <div
                      key={r.id}
                      className={`rounded-xl border p-3 ${isChanged ? "border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-500/5" : "border-zinc-200 dark:border-zinc-800"}`}
                    >
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <b>{r.label}</b>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">{r.students} คน</span>
                      </div>
                      {(["a1", "a2"] as const).map((k, i) => (
                        <select
                          key={k}
                          name={`${k}:${r.id}`}
                          value={p[k]}
                          onChange={(e) => set(r.id, k, e.target.value)}
                          className={`${input} mb-1.5 w-full`}
                          aria-label={`${r.label} ครูที่ปรึกษาคนที่ ${i + 1}`}
                        >
                          <option value="">{i === 0 ? "— ครูที่ปรึกษาหลัก —" : "— คนที่ 2 (ถ้ามี) —"}</option>
                          {staff.map((s) => (
                            <option key={s.id} value={s.id} disabled={k === "a2" ? s.id === p.a1 : s.id === p.a2}>
                              {s.name}
                              {s.hasAccount ? "" : " (ไม่มีบัญชี)"}
                              {(roomsOf.get(s.id)?.filter((l) => l !== r.label).length ?? 0) > 0 ? ` · ที่ปรึกษา ${roomsOf.get(s.id)!.filter((l) => l !== r.label).join(", ")}` : ""}
                            </option>
                          ))}
                        </select>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-3 border-t border-zinc-200 bg-white pt-3 dark:border-zinc-800 dark:bg-zinc-900">
        <button className={btn} disabled={saving}>
          {saving ? "กำลังบันทึก…" : "บันทึกครูที่ปรึกษา"}
        </button>
        {changed > 0 && <span className="text-sm text-amber-700 dark:text-amber-400">แก้ไข {changed} ห้อง ยังไม่บันทึก</span>}
        <Msg state={state} />
        <span className="ml-auto text-xs text-zinc-500 dark:text-zinc-400">
          ครูที่ปรึกษามากกว่า 1 ห้อง: {[...roomsOf.entries()].filter(([, l]) => l.length > 1).map(([id]) => staffName.get(id)).join(", ") || "ไม่มี"}
        </span>
      </div>
    </form>
  );
}

/** Quick switch for the home-page section (same setting as ตั้งค่าเว็บไซต์ → เซกชันของหน้า). */
export function HomeSectionToggle({ schoolCode, visible, siteHref, settingsHref }: { schoolCode: string; visible: boolean; siteHref: string; settingsHref: string }) {
  const [state, setState] = useState<DailyState>({});
  const [on, setOn] = useState(visible);
  const [pending, setPending] = useState(false);
  const flip = async () => {
    setPending(true);
    try {
      const r = await setHomeSectionVisible(schoolCode, !on);
      if (!r.error) setOn(!on);
      setState(r);
    } catch {
      setState({ error: "บันทึกไม่สำเร็จ ลองอีกครั้ง" });
    } finally {
      setPending(false);
    }
  };
  return (
    <div className={card}>
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">แสดงบนหน้าแรกเว็บโรงเรียน</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            เซกชัน “การมาเรียนวันนี้” — % มาเรียน มา/สาย/ลา/ขาด แยกตามระดับชั้น และแนวโน้ม 10 วัน · <b>ตัวเลขรวมเท่านั้น ไม่มีชื่อนักเรียนหรือรายห้อง</b> · หน้าเว็บอัปเดตทุกไม่กี่นาทีระหว่างครูเช็ค
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            เปลี่ยนตำแหน่ง/สีพื้นหลังได้ที่{" "}
            <a href={settingsHref} className="font-semibold text-blue-700 hover:underline dark:text-blue-400">
              ตั้งค่าเว็บไซต์ → เซกชันของหน้า
            </a>{" "}
            · ข้อความหัวข้อแก้ได้ที่เมนู “ข้อความและสีหัวข้อ” ·{" "}
            <a href={siteHref} target="_blank" rel="noopener" className="font-semibold text-blue-700 hover:underline dark:text-blue-400">
              ดูหน้าแรก ↗
            </a>
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          onClick={flip}
          disabled={pending}
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition disabled:opacity-50 ${on ? "bg-emerald-600" : "bg-zinc-300 dark:bg-zinc-700"}`}
        >
          <span className={`inline-block h-6 w-6 rounded-full bg-white shadow transition ${on ? "translate-x-7" : "translate-x-1"}`} />
          <span className="sr-only">{on ? "ซ่อน" : "แสดง"}</span>
        </button>
        <span className={`text-sm font-semibold ${on ? "text-emerald-700 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400"}`}>{on ? "แสดงอยู่" : "ซ่อนอยู่"}</span>
      </div>
      <div className="mt-2">
        <Msg state={state} />
      </div>
    </div>
  );
}
