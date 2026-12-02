import { AppIcon, type IconName } from "@/components/icons/registry";

/** Heading with a brand-tinted icon badge; used by home sections and page titles. */
export function SectionHeading({ icon, image, children, as: Tag = "h2", className = "", color }: { icon: IconName; image?: string | null; children: React.ReactNode; as?: "h1" | "h2"; className?: string; color?: string | null }) {
  return (
    <Tag
      className={`section-heading flex items-center gap-2.5 font-bold ${Tag === "h1" ? "text-2xl" : "text-xl"} ${color ? "has-color" : ""} ${className}`}
      style={color ? ({ "--heading": color } as React.CSSProperties) : undefined}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- our own media, tiny
        <img src={image} alt="" aria-hidden className={`shrink-0 rounded-[var(--radius)] object-contain ${Tag === "h1" ? "h-12 w-12" : "h-10 w-10"}`} />
      ) : (
        <span aria-hidden className="section-heading-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius)]">
          <AppIcon name={icon} className="h-5 w-5" />
        </span>
      )}
      <span>{children}</span>
    </Tag>
  );
}

/** One contact row: icon + label + value. */
export function InfoRow({ icon, label, children }: { icon: IconName; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-1.5">
      <AppIcon name={icon} className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-text,var(--brand))]" />
      <div className="min-w-0">
        <div className="text-xs opacity-60">{label}</div>
        <div className="break-words">{children}</div>
      </div>
    </div>
  );
}
