"use client";

import { useState } from "react";
import { validateNationalId, normalizeNationalId } from "@/core/thai-id";

export function ThaiIdInput({
  name,
  defaultValue = "",
  label,
  placeholder = "เช่น 1100700123455",
  allowGCode = false,
  required = false,
  existingLast4,
  className = "",
}: {
  name: string;
  defaultValue?: string;
  label?: string;
  placeholder?: string;
  allowGCode?: boolean;
  required?: boolean;
  existingLast4?: string | null;
  className?: string;
}) {
  const [val, setVal] = useState(defaultValue);
  const cleaned = normalizeNationalId(val);
  const check = cleaned ? validateNationalId(cleaned, { allowGCode, required }) : null;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          {label}
          {required && <span className="ml-0.5 text-red-600">*</span>}
        </span>
      )}
      <div className="relative">
        <input
          name={name}
          type="text"
          inputMode={allowGCode ? "text" : "numeric"}
          maxLength={17}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder={existingLast4 ? `บันทึกแล้ว (ลงท้าย ${existingLast4}) — กรอกใหม่เพื่อเปลี่ยน` : placeholder}
          required={required && !existingLast4}
          className={`w-full rounded-lg border bg-white px-3 py-2 pr-9 font-mono text-sm outline-none transition dark:bg-zinc-900 ${
            check
              ? check.ok
                ? "border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                : "border-red-400 focus:ring-2 focus:ring-red-400/20"
              : "border-zinc-300 focus:border-blue-600 dark:border-zinc-700"
          }`}
        />
        {check && (
          <span
            aria-hidden
            className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm font-bold ${
              check.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"
            }`}
          >
            {check.ok ? "✓" : "✕"}
          </span>
        )}
      </div>
      {check && !check.ok && <p className="text-[11px] text-red-600 dark:text-red-400">{check.error}</p>}
      {check && check.ok && (
        <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
          {check.kind === "G_CODE" ? "รูปแบบรหัส G ถูกต้อง" : "เลขประจำตัวประชาชน 13 หลักถูกต้องตามสูตรคำนวณ"}
        </p>
      )}
    </div>
  );
}
