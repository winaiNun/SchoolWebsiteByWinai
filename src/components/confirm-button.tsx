"use client";

import { confirmDialog, type ConfirmTone } from "@/components/confirm-dialog";
import type { IconName } from "@/components/icons/registry";

/**
 * Submit button that asks before an irreversible action (styled dialog, not window.confirm).
 * `message` is the question (title); `detail` explains the consequence.
 * Tone defaults to "danger" when the question mentions deleting, otherwise "warning".
 */
export function ConfirmButton({
  message,
  detail,
  confirmText,
  tone,
  icon,
  children,
  className,
  name,
  value,
}: {
  message: string;
  detail?: React.ReactNode;
  confirmText?: string;
  tone?: ConfirmTone;
  icon?: IconName;
  children: React.ReactNode;
  className?: string;
  name?: string;
  value?: string;
}) {
  return (
    <button
      name={name}
      value={value}
      className={className}
      onClick={async (e) => {
        if (e.currentTarget.dataset.confirmed) return; // second, real submit
        e.preventDefault();
        const btn = e.currentTarget;
        const ok = await confirmDialog({
          title: message,
          message: detail,
          confirmText,
          tone: tone ?? (/ลบ|ปฏิเสธ/.test(message) ? "danger" : "warning"),
          icon,
        });
        if (!ok) return;
        btn.dataset.confirmed = "1";
        btn.form?.requestSubmit(btn);
        delete btn.dataset.confirmed;
      }}
    >
      {children}
    </button>
  );
}
