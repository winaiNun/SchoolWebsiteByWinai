"use client";

import { submitWithoutReset } from "@/lib/form-submit";
import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ACCEPT_IMAGES, MAX_IMAGE_BYTES } from "@/core/media/presets";
import { formatBytes, uploadImage } from "@/components/media/upload-image";
import { AppIcon } from "@/components/icons/registry";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { addPhoto, saveAlbum, setDriveFolder, syncDrive, type GalleryState } from "../actions";

const field = "rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export function AlbumForm({ schoolCode, album, isAdmin }: { schoolCode: string; isAdmin: boolean; album: { id: string; title: string; description: string | null; eventDate: string; published: boolean } }) {
  const [state, action, pending] = useActionState<GalleryState, FormData>(saveAlbum, {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="grid gap-3 sm:grid-cols-[1fr_12rem]">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <input type="hidden" name="albumId" value={album.id} />
      <label className="flex flex-col gap-1 text-sm">
        ชื่ออัลบั้ม
        <input name="title" required maxLength={200} defaultValue={album.title} className={field} />
      </label>
      <div className="flex flex-col gap-1 text-sm">
        วันที่จัดกิจกรรม
        <ThaiDatePicker name="eventDate" value={album.eventDate} />
      </div>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        คำอธิบาย (ไม่บังคับ)
        <textarea name="description" rows={2} defaultValue={album.description ?? ""} className={field} />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        {isAdmin ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="published" defaultChecked={album.published} className="h-4 w-4" /> เผยแพร่บนเว็บไซต์
          </label>
        ) : (
          <span className="text-sm text-zinc-500">{album.published ? "เผยแพร่แล้ว" : "ร่าง — แอดมินโรงเรียนเป็นผู้เผยแพร่"}</span>
        )}
        <button disabled={pending} className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : "บันทึก"}
        </button>
        {state.error && <span className="text-sm text-red-600 dark:text-red-400">{state.error}</span>}
        {state.ok && <span className="text-sm text-green-700 dark:text-green-400">{state.ok}</span>}
      </div>
    </form>
  );
}

/** Pick many photos -> each goes through the shared pipeline (gallery preset) -> added to the album. */
export function MultiPhotoUploader({ schoolCode, albumId }: { schoolCode: string; albumId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; saved: number; savedBytes: number; originalBytes: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const busy = progress !== null && progress.done < progress.total;

  async function run(files: File[]) {
    setErrors([]);
    const total = files.length;
    let saved = 0, savedBytes = 0, originalBytes = 0;
    setProgress({ done: 0, total, saved, savedBytes, originalBytes });
    for (const [i, f] of files.entries()) {
      try {
        if (f.size > MAX_IMAGE_BYTES) throw new Error("ใหญ่เกิน 20 MB");
        const img = await uploadImage(`/${schoolCode}/manage/upload`, f, "gallery", null);
        const r = await addPhoto(schoolCode, albumId, { key: img.key, width: img.width, height: img.height });
        if (r.error) throw new Error(r.error);
        saved++;
        savedBytes += img.bytes;
        originalBytes += f.size;
      } catch (e) {
        setErrors((prev) => [...prev, `${f.name}: ${(e as Error).message}`]);
      }
      setProgress({ done: i + 1, total, saved, savedBytes, originalBytes });
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT_IMAGES}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) void run(files);
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 px-4 py-6 text-blue-800 hover:bg-blue-100 disabled:opacity-60 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200"
      >
        <AppIcon name="camera" className="h-6 w-6" />
        <span className="font-medium">{busy ? `กำลังอัปโหลด ${progress!.done}/${progress!.total}…` : "เลือกรูปเพื่ออัปโหลด (เลือกได้หลายรูป)"}</span>
      </button>
      {progress && (
        <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div className="h-full bg-blue-600 transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
        </div>
      )}
      {progress && !busy && (
        <p className="text-sm text-green-700 dark:text-green-400">
          ✓ เพิ่ม {progress.saved} รูป · รวม {formatBytes(progress.savedBytes)}
          {progress.originalBytes > progress.savedBytes && ` (จากไฟล์เดิม ${formatBytes(progress.originalBytes)})`}
        </p>
      )}
      {errors.length > 0 && (
        <ul className="rounded-md bg-red-50 p-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <p className="text-xs text-zinc-500">JPG, PNG, WebP, HEIC จาก iPhone, GIF · ระบบย่อเป็นไม่เกิน 2048px และลบตำแหน่ง GPS ให้อัตโนมัติ</p>
    </div>
  );
}

export function DrivePanel({ schoolCode, albumId, folderId, syncedAt, hasKey }: { schoolCode: string; albumId: string; folderId: string | null; syncedAt: string | null; hasKey: boolean }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<GalleryState, FormData>(setDriveFolder, {});
  const [syncing, startSync] = useTransition();
  const [syncMsg, setSyncMsg] = useState<{ ok?: string; error?: string } | null>(null);

  const sync = () =>
    startSync(async () => {
      setSyncMsg(null);
      const r = await syncDrive(schoolCode, albumId);
      if (r.error) return setSyncMsg({ error: r.error });
      const s = r.result!;
      setSyncMsg({
        ok: `เพิ่ม ${s.added} · อัปเดต ${s.updated} · ลบ ${s.removed}${s.failed ? ` · ผิดพลาด ${s.failed}` : ""}${s.remaining ? ` — เหลืออีก ${s.remaining} รูป กดซิงก์อีกครั้ง` : ""}`,
      });
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={submitWithoutReset(action)} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="schoolCode" value={schoolCode} />
        <input type="hidden" name="albumId" value={albumId} />
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm">
          ลิงก์โฟลเดอร์ Google Drive
          <input
            name="folder"
            defaultValue={folderId ? `https://drive.google.com/drive/folders/${folderId}` : ""}
            placeholder="https://drive.google.com/drive/folders/…"
            className={`${field} font-mono text-sm`}
          />
        </label>
        <button disabled={pending} className="rounded-md border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800">
          {pending ? "กำลังบันทึก…" : "บันทึกลิงก์"}
        </button>
        {folderId && (
          <button type="button" onClick={sync} disabled={syncing || !hasKey} className="flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60">
            <AppIcon name="rss" className="h-4 w-4" /> {syncing ? "กำลังซิงก์…" : "ซิงก์จาก Drive"}
          </button>
        )}
      </form>
      {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      {syncMsg?.error && <p className="text-sm text-red-600 dark:text-red-400">{syncMsg.error}</p>}
      {syncMsg?.ok && <p className="text-sm text-green-700 dark:text-green-400">✓ {syncMsg.ok}</p>}
      {!hasKey && <p className="rounded-md bg-amber-50 p-2 text-sm text-amber-800 dark:text-amber-300">แพลตฟอร์มยังไม่ได้ตั้ง GOOGLE_API_KEY จึงยังซิงก์จาก Drive ไม่ได้ (ติดต่อแอดมินใหญ่)</p>}
      <ol className="list-decimal space-y-0.5 pl-5 text-xs text-zinc-500">
        <li>ใน Google Drive คลิกขวาที่โฟลเดอร์ → แชร์ → การเข้าถึงทั่วไป: &quot;ทุกคนที่มีลิงก์&quot; (ผู้มีสิทธิ์อ่าน)</li>
        <li>คัดลอกลิงก์โฟลเดอร์มาวาง แล้วกด &quot;ซิงก์จาก Drive&quot; — ระบบคัดลอกรูปที่ย่อแล้วมาเก็บ เพิ่มรูปใน Drive แล้วกดซิงก์ใหม่ได้</li>
        <li>ห้ามมีเอกสารหรือรูปส่วนตัวในโฟลเดอร์นี้ เพราะใครมีลิงก์ก็เปิดได้ (PDPA)</li>
      </ol>
      {syncedAt && <p className="text-xs text-zinc-500">ซิงก์ล่าสุด {syncedAt}</p>}
    </div>
  );
}
