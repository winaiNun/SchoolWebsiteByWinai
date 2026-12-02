import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { ALBUM_PAGE_SIZE, countPublishedAlbums, getPublishedAlbums } from "@/core/gallery/public";
import { AlbumCard } from "@/components/album-card";
import { Pagination } from "@/components/pagination";
import { SectionHeading } from "@/components/section-heading";
import { label, labelIcon } from "@/core/site/label";

export async function generateMetadata({ params }: PageProps<"/[schoolCode]/gallery">): Promise<Metadata> {
  const site = await getSite((await params).schoolCode);
  return site ? { title: label(site, "gallery.title") } : {};
}

export default function GalleryPage(props: PageProps<"/[schoolCode]/gallery">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Gallery {...props} />
    </Suspense>
  );
}

async function Gallery({ params, searchParams }: PageProps<"/[schoolCode]/gallery">) {
  const { schoolCode } = await params;
  const { page: pageParam } = await searchParams;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.gallery) notFound();

  const base = `/${schoolCode}/gallery`;
  const hrefFor = (p: number) => (p === 1 ? base : `${base}?page=${p}`);
  const total = await countPublishedAlbums(site.school.id);
  const totalPages = Math.max(1, Math.ceil(total / ALBUM_PAGE_SIZE));
  const page = Number(typeof pageParam === "string" ? pageParam : 1);
  if (!Number.isInteger(page) || page < 1) redirect(base);
  if (page > totalPages) redirect(hrefFor(totalPages));
  const albums = await getPublishedAlbums(site.school.id, ALBUM_PAGE_SIZE, (page - 1) * ALBUM_PAGE_SIZE);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
        <SectionHeading as="h1" icon={labelIcon(site, "gallery.title")}>{label(site, "gallery.title")}</SectionHeading>
        {total > 0 && <p className="text-sm opacity-60">{total} อัลบั้ม</p>}
      </div>
      {total === 0 ? (
        <p className="card p-6 text-center opacity-70">{label(site, "gallery.empty")}</p>
      ) : (
        <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((a) => (
            <AlbumCard key={a.id} schoolCode={schoolCode} album={a} />
          ))}
        </div>
      )}
      <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} />
    </div>
  );
}
