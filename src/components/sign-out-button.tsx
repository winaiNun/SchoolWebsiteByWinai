"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await authClient.signOut();
        // Drop any cached school pages (PWA) after signing out
        if ("caches" in window) for (const k of await caches.keys()) await caches.delete(k);
        router.replace(redirectTo);
        router.refresh();
      }}
      className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
    >
      ออกจากระบบ
    </button>
  );
}
