"use client";

import { startTransition, useActionState, useState } from "react";
import { confirmDialog } from "@/components/confirm-dialog";
import { submitWithoutReset } from "@/lib/form-submit";
import { BUILTIN_ACTIVITY_TEMPLATES, type ActivityTemplate } from "@/core/academic/activity";
import { saveActivityTemplates, type MeasurementState } from "./actions";

type Row = { id: string; name: string; minAttendancePct: number; builtIn?: boolean; lines: string };

const toRows = (ts: ActivityTemplate[]): Row[] =>
  ts.map((t) => ({ id: t.id, name: t.name, minAttendancePct: t.minAttendancePct, builtIn: t.builtIn, lines: t.criteria.map((c) => c.name).join("\n") }));

const inp = "rounded-lg border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export function ActivityTemplatesForm({ schoolCode, templates }: { schoolCode: string; templates: ActivityTemplate[] }) {
  const [rows, setRows] = useState<Row[]>(() => toRows(templates));
  const [state, action, saving] = useActionState<MeasurementState, FormData>(saveActivityTemplates.bind(null, schoolCode), {});
  const [resetState, resetAction, resetting] = useActionState<MeasurementState, FormData>(saveActivityTemplates.bind(null, schoolCode), {});

  const payload = JSON.stringify(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      minAttendancePct: r.minAttendancePct,
      criteria: r.lines
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((name, i) => ({ id: `c${i + 1}`, name })),
    })),
  );
  const set = (id: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const addRow = () => {
    let n = 1;
    while (rows.some((r) => r.id === `t${n}`)) n++;
    setRows((rs) => [...rs, { id: `t${n}`, name: `แม่แบบใหม่ ${n}`, minAttendancePct: 80, lines: "เข้าร่วมกิจกรรมตามแผน\nมีผลงาน/ชิ้นงาน" }]);
  };

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-base font-bold">6. แม่แบบเกณฑ์วิชากิจกรรม ผ / มผ (ลูกเสือ · ชุมนุม · แนะแนว · เพื่อสังคมฯ)</h2>
      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
        เกณฑ์ สพฐ.: ผ = เวลาเข้าร่วมไม่น้อยกว่าที่กำหนด (ปกติ 80%) และผ่านเกณฑ์ทุกข้อ · ครูเลือกแม่แบบไปใช้กับวิชาของตัวเองแล้วแก้ต่อได้ · ระบบเลือกแม่แบบจากชื่อวิชาให้อัตโนมัติ
        (ชื่อมี &quot;ลูกเสือ/เนตรนารี/ยุวกาชาด&quot;, &quot;ชุมนุม&quot;, &quot;แนะแนว&quot;, &quot;สาธารณประโยชน์&quot;) · แก้แม่แบบแล้ว วิชาที่ตั้งเกณฑ์ไว้แล้วไม่เปลี่ยนตาม
      </p>

      <form onSubmit={submitWithoutReset(action)} className="mt-4 space-y-3">
        <input type="hidden" name="templates" value={payload} />
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <div key={r.id} className="space-y-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <input value={r.name} maxLength={80} onChange={(e) => set(r.id, { name: e.target.value })} className={`${inp} min-w-0 flex-1 font-semibold`} />
                {r.builtIn ? (
                  <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">สพฐ.</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
                    className="shrink-0 rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    ลบ
                  </button>
                )}
              </div>
              <label className="flex items-center gap-1.5 text-xs">
                เวลาเข้าร่วมขั้นต่ำ
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={r.minAttendancePct}
                  onChange={(e) => set(r.id, { minAttendancePct: Number(e.target.value) })}
                  className={`${inp} w-16`}
                />
                %
              </label>
              <label className="block text-xs">
                เกณฑ์ (บรรทัดละ 1 ข้อ สูงสุด 10 ข้อ · เว้นว่าง = ดูเวลาเข้าร่วมอย่างเดียว)
                <textarea value={r.lines} rows={3} onChange={(e) => set(r.id, { lines: e.target.value })} className={`${inp} mt-1 w-full`} />
              </label>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={addRow} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
            + เพิ่มแม่แบบ
          </button>
          <button
            disabled={saving}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? "กำลังบันทึก…" : "บันทึกแม่แบบ"}
          </button>
          {state.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {state.ok}</span>}
          {state.error && <span className="text-xs font-semibold text-red-600 dark:text-red-400">{state.error}</span>}
        </div>
      </form>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await confirmDialog({
            title: "คืนค่าแม่แบบ สพฐ.?",
            message: "แม่แบบที่โรงเรียนแก้หรือเพิ่มไว้จะหายทั้งหมด (วิชาที่ตั้งเกณฑ์ไว้แล้วไม่เปลี่ยน)",
            confirmText: "คืนค่า",
          });
          if (!ok) return;
          const fd = new FormData();
          fd.set("reset", "1");
          startTransition(() => resetAction(fd));
          setRows(toRows(BUILTIN_ACTIVITY_TEMPLATES));
        }}
        className="mt-3 flex items-center gap-3"
      >
        <button disabled={resetting} className="text-xs font-semibold text-zinc-500 hover:underline dark:text-zinc-400">
          ↺ คืนค่าแม่แบบตามหลักสูตร สพฐ.
        </button>
        {resetState.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {resetState.ok}</span>}
      </form>
    </section>
  );
}
