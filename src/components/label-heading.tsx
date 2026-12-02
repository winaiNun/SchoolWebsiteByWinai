import { SectionHeading } from "@/components/section-heading";
import type { Site } from "@/core/site/data";
import { headingLook, label, labelColor, labelIcon } from "@/core/site/label";
import type { LabelKey } from "@/core/site/labels";
import { mediaUrl } from "@/core/site/urls";

/**
 * A main heading whose text, icon/picture/banner, colour and intro text all come from
 * the school's labels (PLAN §7.6). Use this for every section heading / page title.
 * `action` (e.g. a "see all" link or a result count) sits at the right of the heading.
 */
export function LabelHeading({
  site,
  labelKey,
  as = "h2",
  className = "",
  action,
}: {
  site: Site;
  labelKey: LabelKey;
  as?: "h1" | "h2";
  className?: string;
  action?: React.ReactNode;
}) {
  const look = headingLook(site, labelKey);
  const text = label(site, labelKey);
  const Tag = as;

  if (look.style === "banner" && look.banner) {
    return (
      <div className={`relative isolate overflow-hidden rounded-[var(--radius)] ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- our own media, sized by CSS */}
        <img src={mediaUrl(site.school.code, look.banner)} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-black/70 via-black/45 to-black/10" />
        <div className={`flex flex-col justify-end gap-1 p-4 text-white sm:p-6 ${as === "h1" ? "min-h-40 sm:min-h-56" : "min-h-24 sm:min-h-28"}`}>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <Tag className={`font-bold drop-shadow ${as === "h1" ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"}`}>{text}</Tag>
            {action && <div className="text-sm text-white/90 [&_a]:text-white">{action}</div>}
          </div>
          {look.desc && <p className="max-w-3xl whitespace-pre-line text-sm text-white/90 drop-shadow sm:text-base">{look.desc}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionHeading
          as={as}
          icon={labelIcon(site, labelKey)}
          image={look.style === "image" && look.image ? mediaUrl(site.school.code, look.image) : null}
          color={labelColor(site, labelKey)}
        >
          {text}
        </SectionHeading>
        {action}
      </div>
      {look.desc && <p className="mt-1.5 max-w-3xl whitespace-pre-line text-sm opacity-75 sm:text-base">{look.desc}</p>}
    </div>
  );
}
