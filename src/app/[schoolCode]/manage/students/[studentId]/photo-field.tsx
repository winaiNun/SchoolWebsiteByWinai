"use client";

import { confirmDialog } from "@/components/confirm-dialog";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useImageUpload } from "@/components/media/use-image-upload";
import { AppIcon } from "@/components/icons/registry";

/** 3:4 student photo with change/remove (admin). Stored privately — see photo/route.ts. */
export function StudentPhotoField({ schoolCode, studentId, initialUrl, initials }: { schoolCode: string; studentId: string; initialUrl: string | null; initials: string }) {
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl);
  const [removing, setRemoving] = useState(false);
  const endpoint = `/${schoolCode}/manage/students/${studentId}/photo`;
  const up = useImageUpload({
    uploadUrl: endpoint,
    preset: "studentPhoto",
    onUploaded: (img) => {
      setUrl(img.url);
      router.refresh();
    },
  });

  async function remove() {
    if (!(await confirmDialog({ title: "ลบรูปนักเรียนคนนี้?", message: "ลบแล้วต้องอัปโหลดใหม่ถ้าต้องการใช้รูปอีก", confirmText: "ลบรูป" }))) return;
    setRemoving(true);
    const res = await fetch(endpoint, { method: "DELETE" }).catch(() => null);
    setRemoving(false);
    if (!res?.ok) return up.setError("ลบรูปไม่สำเร็จ");
    setUrl(null);
    router.refresh();
  }

  const btn = "inline-flex items-center justify-center gap-1.5 rounded-full border border-zinc-300 px-3 py-1 text-xs font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800";
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={up.pick}
        disabled={up.busy}
        aria-label={url ? "เปลี่ยนรูปนักเรียน" : "เพิ่มรูปนักเรียน"}
        className="group relative aspect-[3/4] w-32 overflow-hidden rounded-2xl bg-gradient-to-br from-sky-100 to-indigo-100 ring-1 ring-zinc-200 dark:from-sky-950 dark:to-indigo-950 dark:ring-zinc-700"
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- private, signed-in image route
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-3xl font-bold text-indigo-700/70 dark:text-indigo-300/70">{initials}</span>
        )}
        <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-1.5 text-xs text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
          <AppIcon name="camera" className="h-3.5 w-3.5" /> {up.busy ? "กำลังอัปโหลด…" : url ? "เปลี่ยนรูป" : "เพิ่มรูป"}
        </span>
      </button>
      <div className="flex gap-1.5">
        <button type="button" onClick={up.pick} disabled={up.busy} className={btn}>
          {url ? "เปลี่ยนรูป" : "เพิ่มรูป"}
        </button>
        {url && (
          <button type="button" onClick={remove} disabled={removing} className={`${btn} text-red-700 dark:text-red-400`}>
            ลบ
          </button>
        )}
      </div>
      {up.error && <p className="max-w-40 text-center text-xs text-red-600 dark:text-red-400">{up.error}</p>}
      <p className="max-w-40 text-center text-[11px] leading-tight text-zinc-500">ภาพ 3:4 · เห็นเฉพาะครูและแอดมินที่เข้าสู่ระบบ</p>
      {up.ui}
    </div>
  );
}
