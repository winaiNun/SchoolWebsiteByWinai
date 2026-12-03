"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/icons/registry";

/** Pick the DMC .xlsx → server parses it into a draft → go to the check page. */
export function DmcUploadForm({ schoolCode }: { schoolCode: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch(`/${schoolCode}/manage/students/import/upload`, { method: "POST", body }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as { id?: string; error?: string } | null;
    if (!res?.ok || !json?.id) {
      setBusy(false);
      setError(json?.error ?? "อัปโหลดไม่สำเร็จ");
      return;
    }
    router.push(`/${schoolCode}/manage/students/import/${json.id}`);
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files[0];
          if (f) upload(f);
        }}
        className={`flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition ${
          drag ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40" : "border-zinc-300 hover:border-blue-400 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/50"
        } disabled:opacity-60`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
          <AppIcon name="download" className="h-6 w-6 rotate-180" />
        </span>
        <span className="font-semibold">{busy ? "กำลังอ่านไฟล์…" : "เลือกไฟล์ หรือ ลากไฟล์มาวางที่นี่"}</span>
        <span className="text-sm text-zinc-500">ไฟล์ .xlsx รายชื่อนักเรียนที่ส่งออกจาก DMC เช่น 2569-1-student.xlsx</span>
      </button>
      <input
        ref={input}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
      {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
