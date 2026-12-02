import type { Site } from "@/core/site/data";
import { contrastText, initialOf } from "@/core/site/themes";
import { mediaUrl } from "@/core/site/urls";

/** School logo, or the first letter of the name on the brand colour when there is no logo (size + text size via className). */
export function SchoolLogo({ site, className = "h-12 w-12 text-lg", onBrand = false }: { site: Site; className?: string; onBrand?: boolean }) {
  const { school, settings } = site;
  if (settings.logoKey) {
    // eslint-disable-next-line @next/next/no-img-element -- served by our media route, already resized
    return <img src={mediaUrl(school.code, settings.logoKey)} alt="" className={`shrink-0 object-contain ${className}`} />;
  }
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${className}`}
      style={
        onBrand
          ? { background: contrastText(settings.primaryColor), color: settings.primaryColor }
          : { background: settings.primaryColor, color: contrastText(settings.primaryColor) }
      }
    >
      {initialOf(school.name)}
    </span>
  );
}
