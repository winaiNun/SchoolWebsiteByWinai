"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleOrderDelegationAction } from "../orders/actions";

export function UserOrderDelegationToggle({
  schoolCode,
  membershipId,
  enabled,
}: {
  schoolCode: string;
  membershipId: string;
  enabled: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50 has-[:checked]:text-emerald-800 dark:border-zinc-700 dark:has-[:checked]:bg-emerald-950/40 dark:has-[:checked]:text-emerald-300">
      <input
        type="checkbox"
        defaultChecked={enabled}
        disabled={pending}
        onChange={(e) => {
          const checked = e.target.checked;
          start(async () => {
            await toggleOrderDelegationAction(schoolCode, membershipId, checked);
            router.refresh();
          });
        }}
      />
      สิทธิ์จัดการคำสั่ง
    </label>
  );
}
