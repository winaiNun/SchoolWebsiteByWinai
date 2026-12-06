"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { reviewDistrictNewsAction } from "./actions";

export function DistrictNewsReviewButtons({
  schoolCode,
  postId,
  status,
}: {
  schoolCode: string;
  postId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const act = (decision: "APPROVED" | "REJECTED") => {
    start(async () => {
      await reviewDistrictNewsAction(schoolCode, postId, decision);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "APPROVED" && (
        <button
          type="button"
          disabled={pending}
          onClick={() => act("APPROVED")}
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {pending ? "กำลังบันทึก…" : "อนุมัติขึ้นเว็บเขตฯ"}
        </button>
      )}
      {status !== "REJECTED" && (
        <button
          type="button"
          disabled={pending}
          onClick={() => act("REJECTED")}
          className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
        >
          {status === "APPROVED" ? "ถอดออกจากเว็บเขตฯ" : "ไม่อนุมัติ"}
        </button>
      )}
    </div>
  );
}
