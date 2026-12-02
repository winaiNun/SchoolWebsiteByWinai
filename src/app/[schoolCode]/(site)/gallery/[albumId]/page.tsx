import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { getPublishedAlbum } from "@/core/gallery/public";
import { thaiEventDate } from "@/core/gallery/service";
import { mediaUrl } from "@/core/site/urls";
import { LightboxGroup, ZoomImage } from "@/components/lightbox";
import { AppIcon } from "@/components/icons/registry";
import { label } from "@/core/site/label";

type Params = PageProps<"/[schoolCode]/gallery/[albumId]">["params"];

async function load(schoolCode: string, albumId: string) {
  const site = await getSite(schoolCode);
  if (!site || !site.modules.gallery) return null;
  const album = await getPublishedAlbum(site.school.id, albumId);
  return album ? { site, album } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { schoolCode, albumId } = await params;
  const found = await load(schoolCode, albumId);
  if (!found) return {};
  const cover = found.album.coverKey ?? found.album.photos[0]?.key;
  return { title: found.album.title, openGraph: { title: found.album.title, images: cover ? [mediaUrl(schoolCode, cover)] : undefined } };
}

export default function AlbumPage({ params }: PageProps<"/[schoolCode]/gallery/[albumId]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Album params={params} />
    </Suspense>
  );
}

async function Album({ params }: { params: Params }) {
  const { schoolCode, albumId } = await params;
  const found = await load(schoolCode, albumId);
  if (!found) notFound();
  const { album } = found;
  const images = album.photos.map((p, i) => ({ src: mediaUrl(schoolCode, p.key), alt: p.caption || `${album.title} — ${label(found.site, "gallery.photoAlt", { n: i + 1 })}` }));

  return (
    <LightboxGroup images={images}>
      <Link href={`/${schoolCode}/gallery`} className="inline-flex items-center gap-1 text-sm underline">
        <AppIcon name="back" className="h-4 w-4" /> {label(found.site, "gallery.back")}
      </Link>
      <h1 className="mt-3 text-2xl font-bold leading-snug sm:text-3xl">{album.title}</h1>
      <p className="mt-1 flex flex-wrap items-center gap-3 text-sm opacity-70">
        {album.eventDate && (
          <span className="inline-flex items-center gap-1"><AppIcon name="calendar" className="h-4 w-4" /> {thaiEventDate.format(album.eventDate)}</span>
        )}
        <span className="inline-flex items-center gap-1"><AppIcon name="gallery" className="h-4 w-4" /> {label(found.site, "gallery.photos", { count: album.photos.length })}</span>
      </p>
      {album.description && <p className="mt-3 max-w-3xl leading-relaxed">{album.description}</p>}

      {/* Masonry-style columns keep each photo's own proportions */}
      <div className="mt-6 columns-2 gap-3 sm:columns-3 lg:columns-4 [&>*]:mb-3">
        {album.photos.map((p, i) => (
          <div key={p.id} className="break-inside-avoid">
            <ZoomImage index={i} src={images[i].src} alt={images[i].alt} className="overflow-hidden rounded-[var(--radius)]" />
          </div>
        ))}
      </div>
    </LightboxGroup>
  );
}
