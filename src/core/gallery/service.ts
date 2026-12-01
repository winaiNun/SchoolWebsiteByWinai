import "server-only";
import { randomUUID } from "node:crypto";
import { tenantDb } from "@/core/tenant/db";
import { deleteObject, putObject, schoolKeyPrefix } from "@/core/storage";
import { processImage } from "@/core/media/images";
import { IMAGE_PRESETS } from "@/core/media/presets";
import { downloadDriveFile, listFolderImages } from "@/core/media/gdrive";

export type SyncResult = { added: number; updated: number; removed: number; failed: number; remaining: number };

/**
 * Bring an album in line with its Drive folder: copy new/changed images (resized through
 * the gallery preset), drop photos whose file left the folder. Processes at most `batch`
 * new images per call so a request never runs too long — call again for the rest.
 */
export async function syncAlbumFromDrive(schoolId: string, albumId: string, batch = 25): Promise<SyncResult> {
  const tdb = tenantDb(schoolId);
  const album = await tdb.album.findUnique({ where: { id: albumId }, include: { photos: true } });
  if (!album?.driveFolderId) throw new Error("อัลบั้มนี้ไม่ได้เชื่อมกับโฟลเดอร์ Drive");

  const files = await listFolderImages(album.driveFolderId);
  const byFile = new Map(album.photos.filter((p) => p.driveFileId).map((p) => [p.driveFileId!, p]));
  const inFolder = new Set(files.map((f) => f.id));

  // Removed from Drive -> remove here
  const gone = album.photos.filter((p) => p.driveFileId && !inFolder.has(p.driveFileId));
  for (const p of gone) {
    await tdb.albumPhoto.delete({ where: { id: p.id } });
    await deleteObject(schoolKeyPrefix(schoolId) + p.key).catch(() => {});
  }

  const todo = files.filter((f) => {
    const have = byFile.get(f.id);
    return !have || (have.driveModified && new Date(f.modifiedTime) > have.driveModified);
  });

  let added = 0;
  let updated = 0;
  let failed = 0;
  for (const f of todo.slice(0, batch)) {
    try {
      const img = await processImage(await downloadDriveFile(f.id), "gallery");
      const key = `${IMAGE_PRESETS.gallery.prefix}${randomUUID()}.${img.ext}`;
      await putObject(schoolKeyPrefix(schoolId) + key, img.body, img.contentType);
      const existing = byFile.get(f.id);
      if (existing) {
        await tdb.albumPhoto.update({ where: { id: existing.id }, data: { key, width: img.width, height: img.height, driveModified: new Date(f.modifiedTime) } });
        await deleteObject(schoolKeyPrefix(schoolId) + existing.key).catch(() => {});
        updated++;
      } else {
        await tdb.albumPhoto.create({
          data: {
            albumId,
            schoolId,
            key,
            width: img.width,
            height: img.height,
            sortOrder: files.indexOf(f),
            driveFileId: f.id,
            driveModified: new Date(f.modifiedTime),
          },
        });
        added++;
      }
    } catch {
      failed++;
    }
  }

  await tdb.album.update({ where: { id: albumId }, data: { driveSyncedAt: new Date() } });
  return { added, updated, removed: gone.length, failed, remaining: Math.max(0, todo.length - batch) };
}

/** Delete an album's stored files (rows cascade with the album). */
export async function deleteAlbumFiles(schoolId: string, keys: string[]) {
  await Promise.all(keys.map((k) => deleteObject(schoolKeyPrefix(schoolId) + k).catch(() => {})));
}

export const thaiEventDate = new Intl.DateTimeFormat("th-TH", { dateStyle: "long", timeZone: "Asia/Bangkok" });
