"use client";

import { useEffect } from "react";
import { toast } from "@/components/confirm-dialog";

/**
 * While a super admin views a school read-only, stop form submissions in the browser too
 * (the server refuses them anyway); GET forms such as search filters still work.
 */
export function ReadOnlyGuard() {
  useEffect(() => {
    const stop = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      if (form.method?.toLowerCase() === "get" || form.closest("[data-view-as-allow]")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      toast("โหมดอ่านอย่างเดียว — บันทึกหรือแก้ไขไม่ได้", "error");
    };
    document.addEventListener("submit", stop, true);
    return () => document.removeEventListener("submit", stop, true);
  }, []);
  return null;
}
