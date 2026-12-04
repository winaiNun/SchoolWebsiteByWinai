"use client";

import { toast } from "@/components/confirm-dialog";
import { AppIcon } from "@/components/icons/registry";

/** Copies text to the clipboard and shows a small toast. */
export function CopyButton({ text, done = "คัดลอกแล้ว", label = "คัดลอก" }: { text: string; done?: string; label?: string }) {
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          toast(done);
        } catch {
          toast("คัดลอกไม่สำเร็จ", "error");
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
    >
      <AppIcon name="document" className="h-4 w-4" /> {label}
    </button>
  );
}
