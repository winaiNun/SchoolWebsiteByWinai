"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons/registry";

export type StaffRow = {
  id: string;
  name: string;
  initials: string;
  photo: string | null;
  position: string;
  leader: string | null;
  units: { id: string; name: string; head: boolean }[];
  status: { text: string; cls: string; key: string };
  hidden: boolean;
  hasAccount: boolean;
};

/** Instant filter (type / pick a group, no button) — a school has at most a few hundred staff, so it filters in the browser. */
export function StaffTable({ rows, units, base }: { rows: StaffRow[]; units: { id: string; name: string }[]; base: string }) {
  const [q, setQ] = useState("");
  const [unit, setUnit] = useState("");
  const [status, setStatus] = useState("");
  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter(
      (r) =>
        (!unit || (unit === "-" ? r.units.length === 0 && !r.leader : r.units.some((u) => u.id === unit))) &&
        (!status || r.status.key === status) &&
        words.every((w) => `${r.name} ${r.position} ${r.leader ?? ""} ${r.units.map((u) => u.name).join(" ")}`.toLowerCase().includes(w)),
    );
  }, [rows, q, unit, status]);
  const box = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 rounded-xl border border-zinc-200 bg-white p-3 sm:grid-cols-[1fr_12rem_10rem] dark:border-zinc-800 dark:bg-zinc-900">
        <label className="relative">
          <span className="sr-only">ค้นหา</span>
          <AppIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="พิมพ์ชื่อ ตำแหน่ง หรือกลุ่ม" className={`${box} pl-9`} />
        </label>
        <select value={unit} onChange={(e) => setUnit(e.target.value)} className={box} aria-label="กลุ่ม">
          <option value="">ทุกกลุ่ม/ฝ่าย</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
          <option value="-">ยังไม่ได้อยู่กลุ่มใด</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={box} aria-label="สถานะ">
          <option value="">ทุกสถานะ</option>
          <option value="ACTIVE">ปฏิบัติงาน</option>
          <option value="INACTIVE">ไม่ได้ปฏิบัติงานแล้ว</option>
        </select>
      </div>
      <p className="text-sm text-zinc-500">
        แสดง {list.length} จาก {rows.length} คน
      </p>
      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">ไม่พบบุคลากร</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {list.map((r) => (
            <li key={r.id}>
              <Link href={`${base}/${r.id}`} className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3 transition hover:border-blue-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-blue-700">
                {r.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- our own media
                  <img src={r.photo} alt="" className="h-14 w-11 shrink-0 rounded-md object-cover" />
                ) : (
                  <span aria-hidden className="flex h-14 w-11 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-sm font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                    {r.initials}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 truncate font-medium">
                    {r.name}
                    {r.hidden && <AppIcon name="eyeOff" className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-label="ซ่อนจากทำเนียบ" />}
                    {r.hasAccount && <AppIcon name="key" className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-label="มีบัญชีผู้ใช้" />}
                  </span>
                  <span className="block truncate text-xs text-zinc-500">{r.leader ?? r.position}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {r.units.map((u) => (
                      <span key={u.id} className={`rounded px-1.5 py-0.5 text-[11px] ${u.head ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300" : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"}`}>
                        {u.head ? "หัวหน้า · " : ""}
                        {u.name}
                      </span>
                    ))}
                  </span>
                </span>
                {r.status.key !== "ACTIVE" && <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${r.status.cls}`}>{r.status.text}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
