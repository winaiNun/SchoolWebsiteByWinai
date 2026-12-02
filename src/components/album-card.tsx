import Link from "next/link";
import { mediaUrl } from "@/core/site/urls";
import { thaiEventDate } from "@/core/gallery/service";
import { AppIcon } from "@/components/icons/registry";

export type AlbumCardData = { id: string; title: string; eventDate: Date | null; cover: string | null; count: number };

/** Album tile: cover with a soft "stack" effect, title, date and photo count. */
export function AlbumCard({ schoolCode, album }: { schoolCode: string; album: AlbumCardData }) {
  return (
    <Link href={`/${schoolCode}/gallery/${album.id}`} className="group block">
      <div className="relative">
        <div aria-hidden className="absolute inset-x-3 -top-2 h-full rounded-[var(--radius)] bg-[color-mix(in_srgb,var(--brand)_18%,transparent)]" />
        <div className="card relative overflow-hidden" style={{ padding: 0 }}>
          {album.cover ? (
            // eslint-disable-next-line @next/next/no-img-element -- our resized media
            <img src={mediaUrl(schoolCode, album.cover)} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" />
          ) : (
            <div className="flex aspect-[4/3] items-center justify-center"><AppIcon name="camera" className="h-10 w-10 opacity-40" /></div>
          )}
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">
            <AppIcon name="gallery" className="h-3.5 w-3.5" /> {album.count}
          </span>
        </div>
      </div>
      <h3 className="mt-2.5 line-clamp-2 font-semibold leading-snug transition-colors group-hover:text-[var(--brand-text,var(--brand))]">{album.title}</h3>
      {album.eventDate && <p className="text-xs opacity-60">{thaiEventDate.format(album.eventDate)}</p>}
    </Link>
  );
}
