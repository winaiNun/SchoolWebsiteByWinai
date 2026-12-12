"use client";

import { btn } from "@/components/backoffice/styles";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={btn("primary")}>
      🖨 พิมพ์
    </button>
  );
}
