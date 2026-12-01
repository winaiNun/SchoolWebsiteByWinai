import { AppIcon, type IconName } from "@/components/icons/registry";

/** Heading with a brand-tinted icon badge; used by home sections and page titles. */
export function SectionHeading({ icon, children, as: Tag = "h2", className = "" }: { icon: IconName; children: React.ReactNode; as?: "h1" | "h2"; className?: string }) {
  return (
    <Tag className={`flex items-center gap-2.5 font-bold ${Tag === "h1" ? "text-2xl" : "text-xl"} ${className}`}>
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-[var(--brand)]">
        <AppIcon name={icon} className="h-5 w-5" />
      </span>
      <span>{children}</span>
    </Tag>
  );
}

/** One contact row: icon + label + value. */
export function InfoRow({ icon, label, children }: { icon: IconName; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-1.5">
      <AppIcon name={icon} className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand)]" />
      <div className="min-w-0">
        <div className="text-xs opacity-60">{label}</div>
        <div className="break-words">{children}</div>
      </div>
    </div>
  );
}
