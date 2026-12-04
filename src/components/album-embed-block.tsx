import Link from "next/link";
import { getPublishedAlbum } from "@/core/gallery/public";
import { fillLabel } from "@/core/site/labels";
import { mediaUrl } from "@/core/site/urls";
import { AppIcon } from "@/components/icons/registry";

const SHOWN = 8;

/**
 * Album placed inside a page/news (P3b): its title, the first photos and a link to the whole album.
 * Reads the published album through the cached gallery query, so an album that is unpublished or
 * deleted simply disappears from the page.
 */
export async function AlbumEmbedBlock({ schoolId, schoolCode, albumId, moreLabel }: { schoolId: string; schoolCode: string; albumId: string; moreLabel: string }) {
  const album = await getPublishedAlbum(schoolId, albumId);
  if (!album || album.photos.length === 0) return null;
  const href = `/${schoolCode}/gallery/${album.id}`;
  const photos = album.photos.slice(0, SHOWN);
  const more = album.photos.length - photos.length;

  return (
    <figure className="rc-album">
      <Link href={href} className="rc-album-title">
        <AppIcon name="gallery" className="h-5 w-5 shrink-0" />
        <span>{album.title}</span>
      </Link>
      <div className="rc-album-grid">
        {photos.map((p, i) => (
          <Link key={p.id} href={href} className="relative block overflow-hidden rounded-[var(--radius)]" tabIndex={i === 0 ? 0 : -1} aria-hidden={i === 0 ? undefined : true}>
            {/* eslint-disable-next-line @next/next/no-img-element -- our resized media */}
            <img src={mediaUrl(schoolCode, p.key)} alt={i === 0 ? album.title : ""} loading="lazy" className="aspect-square w-full object-cover transition-transform duration-300 hover:scale-[1.04]" />
            {i === photos.length - 1 && more > 0 && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-lg font-semibold text-white">+{more}</span>
            )}
          </Link>
        ))}
      </div>
      <figcaption>
        <Link href={href}>{fillLabel(moreLabel, { count: album.photos.length })}</Link>
      </figcaption>
    </figure>
  );
}
