import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";

export const ALBUM_PAGE_SIZE = 12;

export async function getPublishedAlbums(schoolId: string, take: number, skip = 0) {
  "use cache";
  cacheForSchool(schoolId);
  const rows = await tenantDb(schoolId).album.findMany({
    where: { status: "PUBLISHED", photos: { some: {} } },
    orderBy: [{ eventDate: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }, { id: "desc" }],
    take,
    skip,
    select: {
      id: true,
      title: true,
      eventDate: true,
      coverKey: true,
      _count: { select: { photos: true } },
      photos: { orderBy: { sortOrder: "asc" }, take: 1, select: { key: true } },
    },
  });
  return rows.map((a) => ({ id: a.id, title: a.title, eventDate: a.eventDate, cover: a.coverKey ?? a.photos[0]?.key ?? null, count: a._count.photos }));
}

export async function countPublishedAlbums(schoolId: string) {
  "use cache";
  cacheForSchool(schoolId);
  return tenantDb(schoolId).album.count({ where: { status: "PUBLISHED", photos: { some: {} } } });
}

export async function getPublishedAlbum(schoolId: string, albumId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(albumId)) return null;
  return cachedAlbum(schoolId, albumId);
}

async function cachedAlbum(schoolId: string, albumId: string) {
  "use cache";
  cacheForSchool(schoolId);
  return tenantDb(schoolId).album.findFirst({
    where: { id: albumId, status: "PUBLISHED" },
    include: { photos: { orderBy: { sortOrder: "asc" }, select: { id: true, key: true, width: true, height: true, caption: true } } },
  });
}
