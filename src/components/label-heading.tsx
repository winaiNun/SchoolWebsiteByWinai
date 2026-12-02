import { SectionHeading } from "@/components/section-heading";
import type { Site } from "@/core/site/data";
import { label, labelColor, labelIcon } from "@/core/site/label";
import type { LabelKey } from "@/core/site/labels";

/**
 * A heading whose text, icon and colour all come from the school's labels (PLAN §7.6).
 * Use this for every section heading / page title on the public site.
 */
export function LabelHeading({ site, labelKey, as = "h2", className }: { site: Site; labelKey: LabelKey; as?: "h1" | "h2"; className?: string }) {
  return (
    <SectionHeading as={as} icon={labelIcon(site, labelKey)} color={labelColor(site, labelKey)} className={className}>
      {label(site, labelKey)}
    </SectionHeading>
  );
}
