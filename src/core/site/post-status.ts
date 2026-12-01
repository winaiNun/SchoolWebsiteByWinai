import type { PostStatus } from "@/generated/prisma/client";

export const STATUS_LABEL: Record<PostStatus, { text: string; cls: string }> = {
  DRAFT: { text: "ร่าง", cls: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
  PENDING: { text: "รออนุมัติ", cls: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
  PUBLISHED: { text: "เผยแพร่แล้ว", cls: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
  REJECTED: { text: "ส่งกลับแก้ไข", cls: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
};
