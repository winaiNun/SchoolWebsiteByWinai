"use client";

import { HEADING_PALETTE, isHexColor } from "@/core/site/labels";

/**
 * Swatch palette + custom colour for heading text.
 * value "" = no colour of its own (falls back to `fallbackLabel`).
 */
export function ColorPalette({
  value,
  onChange,
  fallbackLabel,
  fallbackColor,
}: {
  value: string;
  onChange: (color: string) => void;
  fallbackLabel: string;
  fallbackColor?: string;
}) {
  const custom = value && !HEADING_PALETTE.some((p) => p.color === value);
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="สีข้อความหัวข้อ">
      <button
        type="button"
        role="radio"
        aria-checked={!value}
        onClick={() => onChange("")}
        title={fallbackLabel}
        className={`flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs ${!value ? "border-blue-600 ring-2 ring-blue-600/30" : "border-zinc-300 dark:border-zinc-700"}`}
      >
        <span
          className="h-4 w-4 rounded-full border border-black/10"
          style={{ background: fallbackColor ?? "conic-gradient(#1d4ed8, #15803d, #c2410c, #be185d, #1d4ed8)" }}
        />
        {fallbackLabel}
      </button>
      {HEADING_PALETTE.map((p) => (
        <button
          key={p.color}
          type="button"
          role="radio"
          aria-checked={value === p.color}
          aria-label={p.name}
          title={p.name}
          onClick={() => onChange(p.color)}
          className={`h-8 w-8 rounded-full border-2 ${value === p.color ? "border-white ring-2 ring-blue-600" : "border-transparent"}`}
          style={{ background: p.color }}
        />
      ))}
      <label
        title="เลือกสีเอง"
        className={`relative flex h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs ${custom ? "border-blue-600 ring-2 ring-blue-600/30" : "border-zinc-300 dark:border-zinc-700"}`}
      >
        <span className="h-4 w-4 rounded-full border border-black/10" style={{ background: custom ? value : "linear-gradient(135deg,#fff,#999)" }} />
        สีอื่น
        <input
          type="color"
          value={isHexColor(value) ? value : "#1d4ed8"}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}
