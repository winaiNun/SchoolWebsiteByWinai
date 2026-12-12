"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { confirmDialog } from "@/components/confirm-dialog";
import { DraftStatus, RestoreDraftBanner } from "@/components/draft-status";
import { guardSave, useDraftBackup } from "@/lib/draft-backup";
import { submitWithoutReset } from "@/lib/form-submit";
import {
  evaluateActivity,
  type ActivityChecks,
  type ActivityConfig,
  type ActivityCriterion,
  type ActivityTemplate,
} from "@/core/academic/activity";
import { saveActivityConfig, saveActivityResults, type GradebookState } from "./actions";

export type ActivityStudent = {
  enrollmentId: string;
  number: number | null;
  studentCode: string;
  fullName: string;
  attTotal: number;
  attPresent: number;
  grade: string;
  locked: boolean;
  checks: ActivityChecks;
};

type Drafts = Record<string, ActivityChecks>;

const same = (a: ActivityChecks, b: ActivityChecks) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
function sortKeys(x: ActivityChecks) {
  return { c: Object.fromEntries(Object.entries(x.c).sort()), att: x.att ?? null, override: x.override ?? null };
}

function TriButton({ value, disabled, onChange, label }: { value: boolean | undefined; disabled: boolean; onChange: (v: boolean | undefined) => void; label: string }) {
  // – → ✓ ผ่าน → ✗ ไม่ผ่าน → –
  const next = value === undefined ? true : value ? false : undefined;
  const cls =
    value === true
      ? "border-emerald-400 bg-emerald-100 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
      : value === false
        ? "border-red-400 bg-red-100 text-red-800 dark:border-red-700 dark:bg-red-950 dark:text-red-300"
        : "border-zinc-300 bg-white text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(next)}
      title={`${label}: ${value === true ? "ผ่าน" : value === false ? "ไม่ผ่าน" : "ยังไม่ประเมิน"} (คลิกเพื่อเปลี่ยน)`}
      className={`h-7 w-12 rounded-md border text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${cls}`}
    >
      {value === true ? "✓" : value === false ? "✗" : "–"}
    </button>
  );
}

export function ActivitySheet({
  schoolCode,
  offeringId,
  subjectName,
  config,
  isDefaultConfig,
  templates,
  canEdit,
  students,
  onDirtyChange,
}: {
  schoolCode: string;
  offeringId: string;
  subjectName: string;
  config: ActivityConfig;
  isDefaultConfig: boolean;
  templates: ActivityTemplate[];
  canEdit: boolean;
  students: ActivityStudent[];
  onDirtyChange: (n: number) => void;
}) {
  const initial = useMemo<Drafts>(() => Object.fromEntries(students.map((s) => [s.enrollmentId, s.checks])), [students]);
  const [drafts, setDrafts] = useState<Drafts>(initial);
  const [history, setHistory] = useState<{ label: string; drafts: Drafts }[]>([]);
  const remember = (label: string) => setHistory((h) => [...h.slice(-9), { label, drafts }]);
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setDrafts(last.drafts);
    setHistory((h) => h.slice(0, -1));
  };

  const dirtyCount = (d: Drafts) => students.filter((s) => d[s.enrollmentId] && !same(d[s.enrollmentId], s.checks)).length;
  const dirty = dirtyCount(drafts);
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const backup = useDraftBackup({ key: `activity:${offeringId}`, value: drafts, dirtyCount: dirty, differsFromServer: (d) => dirtyCount(d) > 0 });
  const [state, action, saving] = useActionState<GradebookState, FormData>(guardSave(saveActivityResults.bind(null, schoolCode), "ผลกิจกรรม"), {});

  const update = (id: string, fn: (c: ActivityChecks) => ActivityChecks) =>
    setDrafts((d) => ({ ...d, [id]: fn(d[id] ?? { c: {} }) }));
  const setCrit = (id: string, key: string, v: boolean | undefined) =>
    update(id, (c) => {
      const next = { ...c.c };
      if (v === undefined) delete next[key];
      else next[key] = v;
      return { ...c, c: next };
    });

  const editable = students.filter((s) => !s.locked);
  const fillPass = async (crit: ActivityCriterion | null) => {
    const keys = crit ? [crit.id] : config.criteria.map((c) => c.id);
    let cells = 0;
    let attCells = 0;
    const next: Drafts = { ...drafts };
    for (const s of editable) {
      const cur = next[s.enrollmentId] ?? { c: {} };
      const c = { ...cur.c };
      for (const k of keys) {
        if (c[k] === undefined) {
          c[k] = true;
          cells++;
        }
      }
      let att = cur.att;
      if (!crit && s.attTotal === 0 && att === undefined) {
        att = true;
        attCells++;
      }
      next[s.enrollmentId] = { ...cur, c, ...(att !== undefined ? { att } : {}) };
    }
    if (cells + attCells === 0) {
      await confirmDialog({ title: "ไม่มีช่องว่าง", message: "ทุกช่องประเมินแล้ว — ตัวช่วยนี้เติมเฉพาะช่องที่ยังว่าง", confirmText: "ตกลง" });
      return;
    }
    const what = crit ? `“${crit.name}”` : "ทุกเกณฑ์";
    const ok = await confirmDialog({
      title: `ตั้ง ${what} = ผ่าน ทั้งห้อง?`,
      message: `เติม “✓ ผ่าน” ${cells + attCells} ช่องที่ยังว่าง (ไม่ทับช่องที่ติ๊ก ✗ ไว้) · นักเรียนที่เวลาเข้าร่วมไม่ถึง ${config.minAttendancePct}% ยังเป็น มผ ตามเกณฑ์ · กด “ย้อนกลับ” ได้`,
      confirmText: "เติมเฉพาะช่องว่าง",
    });
    if (!ok) return;
    remember(crit ? crit.name : "ผ่านทุกข้อ");
    setDrafts(next);
  };

  const payload = useMemo(
    () =>
      JSON.stringify(
        students.filter((s) => !s.locked).map((s) => ({ enrollmentId: s.enrollmentId, checks: drafts[s.enrollmentId] ?? { c: {} } })),
      ),
    [students, drafts],
  );

  const results = students.map((s) => evaluateActivity(config, drafts[s.enrollmentId] ?? { c: {} }, { total: s.attTotal, present: s.attPresent }));
  const pass = results.filter((r) => r.grade === "ผ").length;
  const fail = results.filter((r) => r.grade === "มผ").length;

  return (
    <div className="mt-4 space-y-4">
      <ActivityConfigPanel
        schoolCode={schoolCode}
        offeringId={offeringId}
        subjectName={subjectName}
        config={config}
        isDefault={isDefaultConfig}
        templates={templates}
        hasTicks={students.some((s) => Object.keys(s.checks.c).length > 0)}
      />

      <form onSubmit={submitWithoutReset(action)} className="space-y-3">
        <input type="hidden" name="offeringId" value={offeringId} />
        <input type="hidden" name="rows" value={payload} />

        {backup.backup && (
          <RestoreDraftBanner
            what="ผลกิจกรรม"
            savedAt={backup.backup.savedAt}
            count={dirtyCount(backup.backup.data)}
            onRestore={() => {
              const d = backup.restore();
              if (d) setDrafts({ ...initial, ...d });
            }}
            onDiscard={backup.discard}
          />
        )}

        {!canEdit && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-400">
            🔒 งานวัดผลปิดการบันทึกอยู่ (ทั้งคะแนนเก็บและปลายภาค) — ดูได้อย่างเดียว ติดต่องานวัดผลถ้าต้องแก้ไข
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/40">
          <span className="font-semibold">ผล: </span>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">ผ {pass}</span>
          <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-800 dark:bg-red-950 dark:text-red-300">มผ {fail}</span>
          <span className="rounded-full bg-zinc-200 px-2 py-0.5 font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            ยังไม่ครบ {students.length - pass - fail}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => fillPass(null)}
            className="rounded-md border border-emerald-400 bg-white px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-700 dark:bg-zinc-900 dark:text-emerald-300"
          >
            ✓ ผ่านทุกข้อทั้งห้อง (เฉพาะช่องว่าง)
          </button>
          <button
            type="button"
            disabled={history.length === 0}
            onClick={undo}
            className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 font-semibold hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900"
          >
            ↶ ย้อนกลับ{history.length ? ` (${history[history.length - 1].label})` : ""}
          </button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-zinc-50 text-xs text-zinc-600 dark:bg-zinc-800/70 dark:text-zinc-300">
              <tr>
                <th className="w-12 px-2 py-2 text-center">เลขที่</th>
                <th className="sticky left-0 z-10 min-w-[170px] bg-zinc-50 px-2 py-2 text-left dark:bg-zinc-800">ชื่อ–นามสกุล</th>
                <th className="min-w-[90px] px-2 py-2 text-center">
                  เวลาเข้าร่วม
                  <span className="block text-[10px] font-normal">(≥ {config.minAttendancePct}%)</span>
                  {students.some((s) => s.attTotal === 0) && (
                    <span className="block text-[10px] font-normal text-amber-700 dark:text-amber-400" title="วิชานี้ยังไม่มีข้อมูลเช็คชื่อ — ครูติ๊กเองว่าเวลาเข้าร่วมถึงเกณฑ์หรือไม่">
                      ไม่มีเช็คชื่อ = ติ๊กเอง
                    </span>
                  )}
                </th>
                {config.criteria.map((c) => (
                  <th key={c.id} className="min-w-[96px] max-w-[140px] px-2 py-2 text-center">
                    <span className="line-clamp-2">{c.name}</span>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => fillPass(c)}
                      className="mt-1 rounded border border-emerald-300 px-1.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 dark:border-emerald-800 dark:text-emerald-400"
                    >
                      ✓ ทั้งห้อง
                    </button>
                  </th>
                ))}
                <th className="min-w-[150px] px-2 py-2 text-center">ผลตามเกณฑ์</th>
                <th className="min-w-[110px] px-2 py-2 text-center">ตัดสินเอง</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s, i) => {
                const d = drafts[s.enrollmentId] ?? { c: {} };
                const r = results[i];
                const off = !canEdit || s.locked;
                return (
                  <tr key={s.enrollmentId} className="border-t border-zinc-100 dark:border-zinc-800">
                    <td className="px-2 py-1.5 text-center text-xs tabular-nums text-zinc-500">{s.number ?? "–"}</td>
                    <td className="sticky left-0 z-10 bg-white px-2 py-1.5 dark:bg-zinc-900">
                      <div className="font-medium">{s.fullName}</div>
                      <div className="text-[10px] text-zinc-500">
                        {s.studentCode}
                        {s.locked && " · 🔒 ล็อกแล้ว"}
                      </div>
                    </td>
                    <td className="px-2 py-1.5 text-center tabular-nums">
                      {s.attTotal > 0 ? (
                        <span className={r.attPct !== null && r.attPct < config.minAttendancePct ? "font-bold text-red-600 dark:text-red-400" : ""}>
                          {r.attPct}%
                          <span className="block text-[10px] font-normal text-zinc-500">
                            {s.attPresent}/{s.attTotal} คาบ
                          </span>
                        </span>
                      ) : (
                        <TriButton
                          value={d.att}
                          disabled={off}
                          onChange={(v) =>
                            update(s.enrollmentId, (c) => {
                              const { att: _a, ...rest } = c;
                              void _a;
                              return v === undefined ? rest : { ...rest, att: v };
                            })
                          }
                          label="เวลาเข้าร่วม (ไม่มีเช็คชื่อ — ติ๊กเอง)"
                        />
                      )}
                    </td>
                    {config.criteria.map((c) => (
                      <td key={c.id} className="px-2 py-1.5 text-center">
                        <TriButton value={d.c[c.id]} disabled={off} onChange={(v) => setCrit(s.enrollmentId, c.id, v)} label={c.name} />
                      </td>
                    ))}
                    <td className="px-2 py-1.5 text-center">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold ${
                          r.auto === "ผ"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : r.auto === "มผ"
                              ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                              : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                        }`}
                      >
                        {r.auto ?? "ยังไม่ครบ"}
                      </span>
                      {r.reasons.length > 0 && <span className="mt-0.5 block text-[10px] leading-tight text-zinc-500 dark:text-zinc-400">{r.reasons.join(" · ")}</span>}
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <select
                        disabled={off}
                        value={d.override ?? ""}
                        onChange={(e) =>
                          update(s.enrollmentId, (c) => {
                            const { override: _o, ...rest } = c;
                            void _o;
                            const v = e.target.value;
                            return v === "ผ" || v === "มผ" ? { ...rest, override: v } : rest;
                          })
                        }
                        className="rounded-md border border-zinc-300 bg-white px-1.5 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        <option value="">ตามเกณฑ์</option>
                        <option value="ผ">ผ (ตัดสินเอง)</option>
                        <option value="มผ">มผ (ตัดสินเอง)</option>
                      </select>
                      {s.grade && <span className="mt-0.5 block text-[10px] text-zinc-500">บันทึกไว้: {s.grade}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={saving || !canEdit}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "กำลังบันทึก…" : "บันทึกผลกิจกรรม ผ / มผ"}
          </button>
          <DraftStatus dirtyCount={dirty} online={backup.online} unit="คน" />
          {state.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {state.ok}</span>}
          {state.error && <span className="text-xs font-semibold text-red-600 dark:text-red-400">{state.error}</span>}
        </div>
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          เกณฑ์ สพฐ.: <b>ผ</b> = เวลาเข้าร่วมไม่น้อยกว่า {config.minAttendancePct}% และผ่านการปฏิบัติกิจกรรม/ผลงานตามเกณฑ์ทุกข้อ · ขาดข้อใดข้อหนึ่ง = <b>มผ</b> ·
          เวลาเข้าร่วมคำนวณจากการเช็คชื่อของวิชานี้ (ระบบคำนวณซ้ำตอนบันทึก)
        </p>
      </form>
    </div>
  );
}

/** ตั้งเกณฑ์ของวิชานี้: เลือกแม่แบบของโรงเรียน แล้วแก้ชื่อเกณฑ์ / เพิ่ม / ลบ / เวลาเข้าร่วมขั้นต่ำ */
function ActivityConfigPanel({
  schoolCode,
  offeringId,
  subjectName,
  config,
  isDefault,
  templates,
  hasTicks,
}: {
  schoolCode: string;
  offeringId: string;
  subjectName: string;
  config: ActivityConfig;
  isDefault: boolean;
  templates: ActivityTemplate[];
  hasTicks: boolean;
}) {
  const [open, setOpen] = useState(isDefault);
  const [minPct, setMinPct] = useState(config.minAttendancePct);
  const [templateId, setTemplateId] = useState(config.templateId ?? "");
  const [criteria, setCriteria] = useState<ActivityCriterion[]>(config.criteria);
  const [state, action, saving] = useActionState<GradebookState, FormData>(saveActivityConfig.bind(null, schoolCode), {});
  const tplName = templates.find((t) => t.id === (config.templateId ?? ""))?.name;

  const applyTemplate = async (id: string) => {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    if (hasTicks) {
      const ok = await confirmDialog({
        title: `ใช้แม่แบบ “${t.name}”?`,
        message: "เกณฑ์ในฟอร์มจะถูกแทนด้วยแม่แบบ — ผลที่ติ๊กไว้กับเกณฑ์ที่ถูกลบจะหายเมื่อบันทึก (เกณฑ์ที่ยังอยู่ไม่หาย)",
        confirmText: "ใช้แม่แบบ",
      });
      if (!ok) return;
    }
    setTemplateId(t.id);
    setMinPct(t.minAttendancePct);
    setCriteria(t.criteria.map((c) => ({ ...c })));
  };
  const nextId = () => {
    let n = criteria.length + 1;
    while (criteria.some((c) => c.id === `c${n}`)) n++;
    return `c${n}`;
  };

  return (
    <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3 text-sm dark:border-violet-900/60 dark:bg-violet-500/5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold">📋 เกณฑ์ ผ / มผ ของวิชานี้</span>
        <span className="text-xs text-zinc-600 dark:text-zinc-400">
          เวลาเข้าร่วม ≥ {config.minAttendancePct}% · {config.criteria.length} เกณฑ์{tplName ? ` · แม่แบบ: ${tplName}` : ""}
        </span>
        {isDefault && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            ยังไม่ได้ยืนยัน — ระบบเลือกแม่แบบจากชื่อวิชาให้
          </span>
        )}
        <span className="flex-1" />
        <button type="button" onClick={() => setOpen((o) => !o)} className="text-xs font-semibold text-violet-700 hover:underline dark:text-violet-400">
          {open ? "ซ่อน" : "แก้ไขเกณฑ์"}
        </button>
      </div>

      {open && (
        <form onSubmit={submitWithoutReset(action)} className="mt-3 space-y-3">
          <input type="hidden" name="offeringId" value={offeringId} />
          <input type="hidden" name="config" value={JSON.stringify({ minAttendancePct: minPct, templateId: templateId || undefined, criteria })} />
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5">
              แม่แบบของโรงเรียน
              <select
                value=""
                onChange={(e) => e.target.value && applyTemplate(e.target.value)}
                className="rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="">— เลือกเพื่อเติมเกณฑ์ —</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.criteria.length} เกณฑ์)
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5">
              เวลาเข้าร่วมขั้นต่ำ
              <input
                type="number"
                min={1}
                max={100}
                value={minPct}
                onChange={(e) => setMinPct(Number(e.target.value))}
                className="w-16 rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-950"
              />
              %
            </label>
          </div>
          <ol className="space-y-1.5">
            {criteria.map((c, i) => (
              <li key={c.id} className="flex items-center gap-2">
                <span className="w-5 text-right text-xs text-zinc-500">{i + 1}.</span>
                <input
                  value={c.name}
                  maxLength={80}
                  onChange={(e) => setCriteria((cs) => cs.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))}
                  className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
                <button
                  type="button"
                  onClick={() => setCriteria((cs) => cs.filter((x) => x.id !== c.id))}
                  className="rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  ลบ
                </button>
              </li>
            ))}
          </ol>
          {criteria.length === 0 && <p className="text-xs text-zinc-500">ไม่มีเกณฑ์ย่อย — ตัดสินจากเวลาเข้าร่วมอย่างเดียว</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={criteria.length >= 10}
              onClick={() => setCriteria((cs) => [...cs, { id: nextId(), name: `เกณฑ์ข้อที่ ${cs.length + 1}` }])}
              className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-semibold hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900"
            >
              + เพิ่มเกณฑ์
            </button>
            <button disabled={saving} className="rounded-md bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60">
              {saving ? "กำลังบันทึก…" : "บันทึกเกณฑ์วิชานี้"}
            </button>
            {state.ok && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ {state.ok}</span>}
            {state.error && <span className="text-xs font-semibold text-red-600 dark:text-red-400">{state.error}</span>}
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {subjectName}: แก้เกณฑ์ของวิชานี้ได้อิสระ ไม่กระทบแม่แบบของโรงเรียน · แม่แบบแก้ได้ที่หน้างานวัดผล
          </p>
        </form>
      )}
    </div>
  );
}
