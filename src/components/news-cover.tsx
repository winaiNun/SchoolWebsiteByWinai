import { mediaUrl } from "@/core/site/urls";

/** News cover image, or a brand-coloured placeholder so card grids stay even. */
export function NewsCover({ schoolCode, coverKey, title, className = "" }: { schoolCode: string; coverKey: string | null; title: string; className?: string }) {
  if (coverKey) {
    // eslint-disable-next-line @next/next/no-img-element -- pre-resized WebP from our media route
    return <img src={mediaUrl(schoolCode, coverKey)} alt="" className={`aspect-video w-full object-cover ${className}`} loading="lazy" />;
  }
  return (
    <div aria-hidden className={`btn-brand flex aspect-video w-full items-end p-4 ${className}`} style={{ borderRadius: 0 }}>
      <span className="line-clamp-2 text-lg font-bold leading-snug opacity-90">{title}</span>
    </div>
  );
}
