"use client";

/** "ยังไม่บันทึก N ช่อง · สำรองในเครื่องแล้ว" + online/offline, next to a save button. */
export function DraftStatus({ dirtyCount, online, unit = "ช่อง" }: { dirtyCount: number; online: boolean; unit?: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs">
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${online ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300"}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${online ? "bg-emerald-500" : "bg-red-500"}`} />
        {online ? "ออนไลน์" : "ออฟไลน์ — ยังกรอกต่อได้"}
      </span>
      {dirtyCount > 0 ? (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
          ยังไม่บันทึก {dirtyCount} {unit} · สำรองในเครื่องแล้ว
        </span>
      ) : (
        <span className="text-zinc-500 dark:text-zinc-400">✓ ตรงกับที่บันทึกไว้</span>
      )}
    </span>
  );
}

/** Offer to bring back an unsaved draft found in this browser. */
export function RestoreDraftBanner({
  savedAt,
  count,
  what,
  onRestore,
  onDiscard,
}: {
  savedAt: number;
  count: number;
  what: string;
  onRestore: () => void;
  onDiscard: () => void;
}) {
  const when = new Date(savedAt).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" });
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
      <span className="min-w-0 flex-1">
        💾 พบ{what}ที่ยังไม่ได้บันทึก <b>{count}</b> รายการ (สำรองไว้ในเครื่องนี้เมื่อ {when}) — อาจเกิดจากปิดหน้า รีเฟรช หรือเน็ตหลุด
      </span>
      <button type="button" onClick={onRestore} className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700">
        กู้คืน
      </button>
      <button
        type="button"
        onClick={onDiscard}
        className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200"
      >
        ทิ้ง
      </button>
    </div>
  );
}
