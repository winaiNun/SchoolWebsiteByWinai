"use client";

// TEMPORARY testing aid (see src/core/auth/dev.ts) — rendered only when the server enables it.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { devQuickSignIn, type DevLoginTarget } from "@/app/dev-login-actions";
import { AppIcon } from "@/components/icons/registry";

export function DevQuickLogin({ buttons }: { buttons: { label: string; target: DevLoginTarget; redirectTo: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="rounded-lg border-2 border-dashed border-amber-400 bg-amber-50 p-3 text-sm dark:border-amber-700 dark:bg-amber-950">
      <p className="mb-2 flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200">
        <AppIcon name="alert" className="h-4 w-4" /> โหมดทดสอบ — เข้าระบบด่วน
      </p>
      <div className="flex flex-wrap gap-2">
        {buttons.map((b) => (
          <button
            key={b.label}
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await devQuickSignIn(b.target);
                if (r.error) return setError(r.error);
                router.replace(b.redirectTo);
                router.refresh();
              })
            }
            className="rounded-md bg-amber-700 px-3 py-1.5 font-medium text-white hover:bg-amber-800 disabled:opacity-60"
          >
            {b.label}
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-red-700 dark:text-red-400">{error}</p>}
      <p className="mt-2 text-xs text-amber-800/80 dark:text-amber-300/80">แสดงเฉพาะตอนรัน npm run dev และตั้ง DEV_QUICK_LOGIN=1 — ไม่มีผลบนเซิร์ฟเวอร์จริง</p>
    </div>
  );
}
