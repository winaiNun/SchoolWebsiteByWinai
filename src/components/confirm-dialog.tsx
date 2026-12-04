"use client";

import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AppIcon, type IconName } from "@/components/icons/registry";

export type ConfirmTone = "danger" | "warning" | "info" | "success";
export type ConfirmOptions = {
  title: string;
  message?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  tone?: ConfirmTone;
  icon?: IconName;
};

const TONES: Record<ConfirmTone, { icon: IconName; ring: string; btn: string }> = {
  danger: {
    icon: "delete",
    ring: "bg-red-100 text-red-600 ring-red-50 dark:bg-red-950 dark:text-red-400 dark:ring-red-950/40",
    btn: "bg-red-600 hover:bg-red-700 focus-visible:outline-red-600 text-white",
  },
  warning: {
    icon: "alert",
    ring: "bg-amber-100 text-amber-600 ring-amber-50 dark:bg-amber-950 dark:text-amber-400 dark:ring-amber-950/40",
    btn: "bg-amber-600 hover:bg-amber-700 focus-visible:outline-amber-600 text-white",
  },
  success: {
    icon: "approved",
    ring: "bg-emerald-100 text-emerald-600 ring-emerald-50 dark:bg-emerald-950 dark:text-emerald-400 dark:ring-emerald-950/40",
    btn: "bg-emerald-600 hover:bg-emerald-700 focus-visible:outline-emerald-600 text-white",
  },
  info: {
    icon: "check",
    ring: "bg-blue-100 text-blue-600 ring-blue-50 dark:bg-blue-950 dark:text-blue-400 dark:ring-blue-950/40",
    btn: "bg-blue-600 hover:bg-blue-700 focus-visible:outline-blue-600 text-white",
  },
};

function Dialog({ o, done }: { o: ConfirmOptions; done: (ok: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const tone = TONES[o.tone ?? "danger"];

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  function close(ok: boolean) {
    if (closing) return;
    setClosing(true);
    setTimeout(() => done(ok), 140); // let the exit animation play
  }

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close(false);
      }}
      onClick={(e) => {
        if (e.target === ref.current) close(false); // click on the backdrop
      }}
      aria-labelledby="confirm-title"
      className={`confirm-dialog m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/50 backdrop:backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 ${closing ? "is-closing" : ""}`}
    >
      <div className="flex gap-4 p-6">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ring-8 ${tone.ring}`}>
          <AppIcon name={o.icon ?? tone.icon} className="h-5 w-5" />
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 id="confirm-title" className="text-lg font-semibold leading-snug">
            {o.title}
          </h2>
          {o.message && <div className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{o.message}</div>}
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-zinc-100 bg-zinc-50 px-6 py-4 sm:flex-row sm:justify-end dark:border-zinc-800 dark:bg-zinc-950/40">
        <button
          type="button"
          onClick={() => close(false)}
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
        >
          {o.cancelText ?? "ยกเลิก"}
        </button>
        <button
          type="button"
          autoFocus
          onClick={() => close(true)}
          className={`rounded-lg px-4 py-2 text-sm font-semibold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 ${tone.btn}`}
        >
          {o.confirmText ?? "ยืนยัน"}
        </button>
      </div>
    </dialog>
  );
}

/** Styled replacement for window.confirm(): `if (await confirmDialog({ title: "ลบ…?" })) …` */
export function confirmDialog(o: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    root.render(
      <Dialog
        o={o}
        done={(ok) => {
          root.unmount();
          host.remove();
          resolve(ok);
        }}
      />,
    );
  });
}

/* ---------- small toast for quick feedback (copied, saved…) ---------- */

export function toast(text: string, tone: "success" | "error" = "success") {
  const el = document.createElement("div");
  el.setAttribute("role", "status");
  el.className = `app-toast fixed bottom-5 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium text-white shadow-lg ${tone === "success" ? "bg-emerald-600" : "bg-red-600"}`;
  el.textContent = `${tone === "success" ? "✓" : "!"}  ${text}`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add("is-closing"), 2200);
  setTimeout(() => el.remove(), 2500);
}
