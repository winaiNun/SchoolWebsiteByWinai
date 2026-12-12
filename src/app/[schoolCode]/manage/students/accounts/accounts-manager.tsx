"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { confirmDialog } from "@/components/confirm-dialog";
import { btn, card } from "@/components/backoffice/styles";
import { Alert } from "@/components/backoffice/ui";
import type { ProvisionResult } from "@/core/students/accounts";
import { createClassroomAccounts, resetStudentPasswordAction } from "./actions";

export type AccountRoom = { id: string; label: string; total: number; withAccount: number; noBirthDate: number };
export type AccountStudent = {
  id: string;
  number: number | null;
  studentCode: string;
  name: string;
  hasBirthDate: boolean;
  status: "none" | "pending" | "active";
};

const STATUS = {
  none: { text: "ยังไม่มีบัญชี", cls: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400" },
  pending: { text: "ยังไม่เปลี่ยนรหัส", cls: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  active: { text: "ใช้งานแล้ว", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" },
} as const;

type Summary = ProvisionResult & { rooms: number; errors: string[] };

export function AccountsManager({
  schoolCode,
  yearId,
  rooms,
  selectedId,
  students,
}: {
  schoolCode: string;
  yearId: string;
  rooms: AccountRoom[];
  selectedId: string;
  students: AccountStudent[];
}) {
  const router = useRouter();
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [resetting, setResetting] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const pendingRooms = rooms.filter((r) => r.withAccount + r.noBirthDate < r.total);
  const missingTotal = rooms.reduce((n, r) => n + (r.total - r.withAccount - r.noBirthDate), 0);
  const selected = rooms.find((r) => r.id === selectedId);

  async function create(targets: AccountRoom[]) {
    if (!targets.length || progress) return;
    const count = targets.reduce((n, r) => n + (r.total - r.withAccount - r.noBirthDate), 0);
    const ok = await confirmDialog({
      title: targets.length === 1 ? `สร้างบัญชีนักเรียน ${targets[0].label}?` : "สร้างบัญชีนักเรียนทั้งโรงเรียน?",
      message: `จะสร้างบัญชีประมาณ ${count} บัญชี (${targets.length} ห้อง) · รหัสผ่านเริ่มต้นเป็นวันเกิด และต้องเปลี่ยนเมื่อเข้าระบบครั้งแรก`,
      confirmText: "สร้างบัญชี",
    });
    if (!ok) return;
    setSummary(null);
    setMessage(null);
    const sum: Summary = { created: 0, already: 0, noBirthDate: [], conflict: [], rooms: 0, errors: [] };
    for (let i = 0; i < targets.length; i++) {
      const r = targets[i];
      setProgress({ done: i, total: targets.length, label: r.label });
      try {
        const res = await createClassroomAccounts(schoolCode, yearId, r.id);
        if ("error" in res) sum.errors.push(`${r.label}: ${res.error}`);
        else {
          sum.created += res.created;
          sum.already += res.already;
          sum.noBirthDate.push(...res.noBirthDate);
          sum.conflict.push(...res.conflict);
          sum.rooms++;
        }
      } catch {
        sum.errors.push(`${r.label}: เชื่อมต่อไม่สำเร็จ`);
      }
    }
    setProgress(null);
    setSummary(sum);
    router.refresh();
  }

  async function reset(s: AccountStudent) {
    const ok = await confirmDialog({
      title: `รีเซ็ตรหัสผ่าน ${s.name}?`,
      message: "รหัสผ่านจะกลับเป็นวันเกิด (วว ดด ปปปป พ.ศ.) และนักเรียนต้องตั้งรหัสใหม่เมื่อเข้าระบบ · อุปกรณ์ที่เข้าระบบอยู่จะถูกออกจากระบบ",
      confirmText: "รีเซ็ต",
    });
    if (!ok) return;
    setResetting(s.id);
    const r = await resetStudentPasswordAction(schoolCode, s.id).catch(() => ({ error: "เชื่อมต่อไม่สำเร็จ" }));
    setResetting(null);
    setMessage(r.error ? { tone: "error", text: r.error } : { tone: "success", text: `รีเซ็ตรหัสผ่านของ ${s.name} แล้ว` });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      <section className={`${card} flex flex-wrap items-center justify-between gap-3 p-5`}>
        <div>
          <p className="font-semibold">สร้างบัญชีให้นักเรียนทั้งโรงเรียน</p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {missingTotal > 0 ? `ยังไม่มีบัญชี ${missingTotal} คน ใน ${pendingRooms.length} ห้อง` : "นักเรียนทุกคนที่มีวันเกิดมีบัญชีแล้ว"}
          </p>
        </div>
        <button type="button" disabled={!pendingRooms.length || Boolean(progress)} onClick={() => create(pendingRooms)} className={btn("primary")}>
          สร้างบัญชีทั้งโรงเรียน
        </button>
        {progress && (
          <div className="w-full">
            <p className="mb-1 text-sm text-blue-700 dark:text-blue-400">
              กำลังสร้าง {progress.label} ({progress.done + 1}/{progress.total} ห้อง)…
            </p>
            <div className="h-1.5 overflow-hidden rounded bg-zinc-100 dark:bg-zinc-800">
              <div className="h-full bg-blue-600 transition-all dark:bg-blue-500" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
          </div>
        )}
      </section>

      {summary && (
        <Alert tone={summary.errors.length || summary.conflict.length ? "warning" : "success"}>
          <p>
            สร้างบัญชีใหม่ <b>{summary.created}</b> บัญชี จาก {summary.rooms} ห้อง
            {summary.already > 0 && ` · มีอยู่แล้ว ${summary.already}`}
            {summary.noBirthDate.length > 0 && ` · ข้าม (ไม่มีวันเกิด) ${summary.noBirthDate.length}`}
            {summary.conflict.length > 0 && ` · สร้างไม่ได้ ${summary.conflict.length}`}
          </p>
          {summary.conflict.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-xs">
              {summary.conflict.map((c) => (
                <li key={c.studentCode}>
                  {c.studentCode} {c.name} — {c.reason}
                </li>
              ))}
            </ul>
          )}
          {summary.noBirthDate.length > 0 && (
            <p className="mt-1 text-xs">
              ไม่มีวันเกิด: {summary.noBirthDate.slice(0, 20).map((c) => `${c.studentCode} ${c.name}`).join(", ")}
              {summary.noBirthDate.length > 20 && ` และอีก ${summary.noBirthDate.length - 20} คน`}
            </p>
          )}
          {summary.errors.map((e) => (
            <p key={e} className="mt-1 text-xs">
              {e}
            </p>
          ))}
        </Alert>
      )}
      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <section className={`${card} grid gap-5 p-5 lg:grid-cols-[16rem_1fr]`}>
        <ul className="flex flex-col gap-1 text-sm">
          {rooms.map((r) => {
            const done = r.withAccount === r.total;
            return (
              <li key={r.id}>
                <Link
                  href={`?class=${r.id}`}
                  scroll={false}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 ${r.id === selectedId ? "bg-blue-50 font-semibold text-blue-800 dark:bg-blue-500/10 dark:text-blue-300" : "hover:bg-zinc-50 dark:hover:bg-zinc-800"}`}
                >
                  <span>{r.label}</span>
                  <span className={`tabular-nums text-xs ${done ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}>
                    {done ? "✓ " : ""}
                    {r.withAccount}/{r.total}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {selected ? (
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">
                {selected.label} · มีบัญชี {selected.withAccount}/{selected.total}
                {selected.noBirthDate > 0 && <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-400">ไม่มีวันเกิด {selected.noBirthDate} คน</span>}
              </h3>
              <div className="flex gap-2">
                {selected.withAccount + selected.noBirthDate < selected.total && (
                  <button type="button" disabled={Boolean(progress)} onClick={() => create([selected])} className={btn("secondary", "sm")}>
                    สร้างบัญชีห้องนี้
                  </button>
                )}
                {selected.withAccount > 0 && (
                  <a href={`/${schoolCode}/manage/students/accounts/print?class=${selected.id}`} target="_blank" rel="noreferrer" className={btn("secondary", "sm")}>
                    🖨 พิมพ์ใบแจ้งบัญชีห้องนี้
                  </a>
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="border-b border-zinc-100 text-left text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  <tr>
                    <th className="px-2 py-2">เลขที่</th>
                    <th className="px-2 py-2">ชื่อผู้ใช้</th>
                    <th className="px-2 py-2">ชื่อ–สกุล</th>
                    <th className="px-2 py-2">สถานะ</th>
                    <th className="px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="px-2 py-2 tabular-nums">{s.number ?? "—"}</td>
                      <td className="px-2 py-2 font-mono text-xs">{s.studentCode}</td>
                      <td className="px-2 py-2">{s.name}</td>
                      <td className="px-2 py-2">
                        {s.status === "none" && !s.hasBirthDate ? (
                          <Link href={`/${schoolCode}/manage/students/${s.id}`} className="text-xs text-amber-700 hover:underline dark:text-amber-400">
                            ไม่มีวันเกิด — เพิ่มก่อน
                          </Link>
                        ) : (
                          <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS[s.status].cls}`}>{STATUS[s.status].text}</span>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right">
                        {s.status !== "none" && (
                          <button
                            type="button"
                            disabled={resetting === s.id}
                            onClick={() => reset(s)}
                            className="text-xs font-medium text-blue-700 hover:underline disabled:opacity-50 dark:text-blue-400"
                          >
                            {resetting === s.id ? "กำลังรีเซ็ต…" : "รีเซ็ตรหัสผ่าน"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-sm text-zinc-500">ยังไม่มีห้องเรียนในปีนี้</p>
        )}
      </section>
    </div>
  );
}
