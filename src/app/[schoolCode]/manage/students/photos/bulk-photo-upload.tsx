"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/icons/registry";
import { btn, card } from "@/components/backoffice/styles";
import type { BulkPhotoResult } from "./upload/route";

const IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif|avif|gif|tiff?)$/i;
const PARALLEL = 3;

type Row = { name: string; state: "waiting" | "uploading" } | ({ name: string; state: "done" } & BulkPhotoResult);

const STATUS_TEXT: Record<BulkPhotoResult["status"], { text: string; cls: string }> = {
  saved: { text: "บันทึกแล้ว", cls: "text-emerald-700 dark:text-emerald-400" },
  skipped: { text: "ข้าม (มีรูปอยู่แล้ว)", cls: "text-zinc-500" },
  notfound: { text: "ไม่พบนักเรียนจากชื่อไฟล์", cls: "text-amber-700 dark:text-amber-400" },
  error: { text: "ผิดพลาด", cls: "text-red-600 dark:text-red-400" },
};

/** Pick many photos (or a whole folder), match each by file name, upload a few at a time. */
export function BulkPhotoUpload({ schoolCode }: { schoolCode: string }) {
  const router = useRouter();
  const filesRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [filter, setFilter] = useState<"all" | "problem">("all");

  async function run(list: File[]) {
    const files = list.filter((f) => IMAGE_EXT.test(f.name));
    if (!files.length || busy) return;
    setBusy(true);
    setFilter("all");
    setRows(files.map((f) => ({ name: f.name, state: "waiting" })));
    const update = (i: number, r: Row) => setRows((prev) => prev.map((x, j) => (j === i ? r : x)));

    let next = 0;
    const worker = async () => {
      while (next < files.length) {
        const i = next++;
        const f = files[i];
        update(i, { name: f.name, state: "uploading" });
        const body = new FormData();
        body.append("file", f);
        body.append("replace", replace ? "1" : "");
        let result: BulkPhotoResult;
        try {
          const res = await fetch(`/${schoolCode}/manage/students/photos/upload`, { method: "POST", body });
          result = res.headers.get("content-type")?.includes("json")
            ? ((await res.json()) as BulkPhotoResult)
            : { status: "error", error: res.status === 413 ? "ไฟล์ใหญ่เกินไป" : `HTTP ${res.status}` };
        } catch {
          result = { status: "error", error: "เชื่อมต่อไม่สำเร็จ" };
        }
        update(i, { name: f.name, state: "done", ...result });
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, files.length) }, worker));
    setBusy(false);
    router.refresh();
  }

  const done = rows.filter((r): r is Extract<Row, { state: "done" }> => r.state === "done");
  const count = (s: BulkPhotoResult["status"]) => done.filter((r) => r.status === s).length;
  const shown = filter === "problem" ? rows.filter((r) => r.state === "done" && (r.status === "notfound" || r.status === "error")) : rows;

  return (
    <section className={`${card} overflow-hidden`}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          run([...e.dataTransfer.files]);
        }}
        className={`m-5 flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${drag ? "border-blue-500 bg-blue-50 dark:bg-blue-500/10" : "border-zinc-300 dark:border-zinc-700"}`}
      >
        <AppIcon name="camera" className="h-8 w-8 text-zinc-400" />
        <div>
          <p className="font-semibold">นำเข้ารูปนักเรียนหลายคนพร้อมกัน</p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            ตั้งชื่อไฟล์เป็น <b>เลขประจำตัวนักเรียน</b> หรือ <b>เลขบัตรประชาชน 13 หลัก</b> เช่น <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">12345.jpg</code>,{" "}
            <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">12345 สมชาย ใจดี.jpg</code>
          </p>
          <p className="mt-1 text-xs text-zinc-500">ระบบครอปเป็นภาพแนวตั้ง 3:4 ให้อัตโนมัติ (เน้นใบหน้า) · รองรับ JPG, PNG, HEIC (iPhone), WebP · ไฟล์ละไม่เกิน 20 MB</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" disabled={busy} onClick={() => filesRef.current?.click()} className={btn("primary")}>
            เลือกไฟล์รูป
          </button>
          <button type="button" disabled={busy} onClick={() => folderRef.current?.click()} className={btn("secondary")}>
            เลือกทั้งโฟลเดอร์
          </button>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={replace} disabled={busy} onChange={(e) => setReplace(e.target.checked)} className="h-4 w-4" />
          แทนที่รูปเดิมของนักเรียนที่มีรูปอยู่แล้ว
        </label>
        <input
          ref={filesRef}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          hidden
          onChange={(e) => {
            run([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
        <input
          ref={folderRef}
          type="file"
          multiple
          hidden
          // non-standard but supported by Chrome, Edge, Firefox, Safari
          webkitdirectory=""
          onChange={(e) => {
            run([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>

      {rows.length > 0 && (
        <div className="border-t border-zinc-100 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
            <span className="font-semibold">
              {busy ? `กำลังอัปโหลด ${done.length}/${rows.length}…` : `เสร็จแล้ว ${rows.length} ไฟล์`}
            </span>
            <span className="text-emerald-700 dark:text-emerald-400">บันทึก {count("saved")}</span>
            {count("skipped") > 0 && <span className="text-zinc-500">ข้าม {count("skipped")}</span>}
            {count("notfound") > 0 && <span className="text-amber-700 dark:text-amber-400">ไม่พบ {count("notfound")}</span>}
            {count("error") > 0 && <span className="text-red-600 dark:text-red-400">ผิดพลาด {count("error")}</span>}
            {!busy && count("notfound") + count("error") > 0 && (
              <button type="button" onClick={() => setFilter(filter === "all" ? "problem" : "all")} className="ml-auto text-xs font-medium text-blue-700 hover:underline dark:text-blue-400">
                {filter === "all" ? "ดูเฉพาะไฟล์ที่มีปัญหา" : "ดูทั้งหมด"}
              </button>
            )}
          </div>
          <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800">
            <div className="h-full bg-blue-600 transition-all dark:bg-blue-500" style={{ width: `${(done.length / rows.length) * 100}%` }} />
          </div>
          <ul className="max-h-96 divide-y divide-zinc-100 overflow-y-auto text-sm dark:divide-zinc-800">
            {shown.map((r, i) => (
              <li key={`${r.name}-${i}`} className="flex items-center gap-3 px-5 py-2">
                {r.state === "done" && (r.status === "saved" || r.status === "skipped") && r.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- private, signed-in image route
                  <img src={r.url} alt="" className="aspect-[3/4] w-8 shrink-0 rounded object-cover" />
                ) : (
                  <span className="aspect-[3/4] w-8 shrink-0 rounded bg-zinc-100 dark:bg-zinc-800" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-xs">{r.name}</span>
                  {r.state === "done" && (r.status === "saved" || r.status === "skipped") && (
                    <span className="block truncate text-xs text-zinc-600 dark:text-zinc-400">
                      {r.studentCode} · {r.studentName}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs">
                  {r.state === "waiting" && <span className="text-zinc-400">รอคิว</span>}
                  {r.state === "uploading" && <span className="text-blue-700 dark:text-blue-400">กำลังอัปโหลด…</span>}
                  {r.state === "done" && (
                    <span className={STATUS_TEXT[r.status].cls}>
                      {r.status === "error" ? `${STATUS_TEXT.error.text}: ${r.error}` : r.status === "saved" && r.replaced ? "แทนที่รูปเดิมแล้ว" : STATUS_TEXT[r.status].text}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
