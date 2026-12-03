"use server";

import { revalidatePath } from "next/cache";
import { refreshSite } from "@/core/tenant/cache";
import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { MEDIA_KEY, objectExists, schoolKeyPrefix } from "@/core/storage";
import { DriveError, parseDriveFolder } from "@/core/media/gdrive";
import { deleteAlbumFiles, syncAlbumFromDrive, type SyncResult } from "@/core/gallery/service";

export type GalleryState = { ok?: string; error?: string };
const EDITORS = ["SCHOOL_ADMIN", "TEACHER"] as const;

/** Signed-in editor who may change this album (admins: all albums, teachers: their own). */
async function editableAlbum(schoolCode: string, albumId: string) {
  const ctx = await requireSchoolMember(schoolCode, [...EDITORS]);
  const album = await tenantDb(ctx.school.id).album.findUnique({ where: { id: albumId } });
  if (!album) throw new Error("ไม่พบอัลบั้ม");
  if (ctx.membership.role !== "SCHOOL_ADMIN" && album.createdById !== ctx.session.user.id) throw new Error("แก้ไขได้เฉพาะอัลบั้มของตัวเอง");
  return { ...ctx, album };
}

async function done(schoolCode: string, albumId?: string) {
  await refreshSite(schoolCode);
  if (albumId) revalidatePath(`/${schoolCode}/manage/gallery/${albumId}`);
}

export async function createAlbum(_prev: GalleryState, form: FormData): Promise<GalleryState> {
  const schoolCode = String(form.get("schoolCode"));
  const { school, session } = await requireSchoolMember(schoolCode, [...EDITORS]);
  const title = String(form.get("title") ?? "").trim();
  const date = String(form.get("eventDate") ?? "");
  if (!title) return { error: "กรุณาตั้งชื่ออัลบั้ม" };
  const album = await tenantDb(school.id).album.create({
    data: {
      schoolId: school.id,
      title: title.slice(0, 200),
      eventDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date) : null,
      createdById: session.user.id,
    },
  });
  redirect(`/${schoolCode}/manage/gallery/${album.id}`);
}

export async function saveAlbum(_prev: GalleryState, form: FormData): Promise<GalleryState> {
  const schoolCode = String(form.get("schoolCode"));
  const albumId = String(form.get("albumId"));
  try {
    const { school, membership, album } = await editableAlbum(schoolCode, albumId);
    const title = String(form.get("title") ?? "").trim();
    if (!title) return { error: "กรุณาตั้งชื่ออัลบั้ม" };
    const date = String(form.get("eventDate") ?? "");
    const wantPublish = form.get("published") === "on";
    // Teachers prepare albums; school admins publish them (student photos — PDPA)
    const status = membership.role === "SCHOOL_ADMIN" ? (wantPublish ? "PUBLISHED" : "DRAFT") : album.status;
    await tenantDb(school.id).album.update({
      where: { id: albumId },
      data: {
        title: title.slice(0, 200),
        description: String(form.get("description") ?? "").trim().slice(0, 2000) || null,
        eventDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date) : null,
        status,
      },
    });
    await done(schoolCode, albumId);
    return { ok: status === "PUBLISHED" ? "บันทึกแล้ว — อัลบั้มแสดงบนเว็บไซต์" : "บันทึกแล้ว (ยังไม่เผยแพร่)" };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Called by the uploader after each photo went through /manage/upload (preset "gallery"). */
export async function addPhoto(schoolCode: string, albumId: string, photo: { key: string; width: number; height: number }): Promise<GalleryState> {
  try {
    const { school } = await editableAlbum(schoolCode, albumId);
    if (!MEDIA_KEY.test(photo.key) || !photo.key.startsWith("gallery/")) return { error: "ไฟล์รูปไม่ถูกต้อง" };
    if (!(await objectExists(schoolKeyPrefix(school.id) + photo.key))) return { error: "ไม่พบไฟล์รูป" };
    const tdb = tenantDb(school.id);
    const last = await tdb.albumPhoto.findFirst({ where: { albumId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
    await tdb.albumPhoto.create({
      data: {
        albumId,
        schoolId: school.id,
        key: photo.key,
        width: Math.max(1, Math.round(photo.width)),
        height: Math.max(1, Math.round(photo.height)),
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });
    await done(schoolCode, albumId);
    return { ok: "เพิ่มรูปแล้ว" };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function photoAction(form: FormData) {
  const schoolCode = String(form.get("schoolCode"));
  const albumId = String(form.get("albumId"));
  const photoId = String(form.get("photoId"));
  const intent = String(form.get("intent"));
  const { school } = await editableAlbum(schoolCode, albumId);
  const tdb = tenantDb(school.id);
  const photo = await tdb.albumPhoto.findFirst({ where: { id: photoId, albumId } });
  if (photo && intent === "cover") await tdb.album.update({ where: { id: albumId }, data: { coverKey: photo.key } });
  if (photo && intent === "delete") {
    await tdb.albumPhoto.delete({ where: { id: photo.id } });
    await tdb.album.updateMany({ where: { id: albumId, coverKey: photo.key }, data: { coverKey: null } });
    await deleteAlbumFiles(school.id, [photo.key]);
  }
  await done(schoolCode, albumId);
}

export async function setDriveFolder(_prev: GalleryState, form: FormData): Promise<GalleryState> {
  const schoolCode = String(form.get("schoolCode"));
  const albumId = String(form.get("albumId"));
  try {
    const { school } = await editableAlbum(schoolCode, albumId);
    const raw = String(form.get("folder") ?? "").trim();
    const folderId = raw ? parseDriveFolder(raw) : null;
    if (raw && !folderId) return { error: "ลิงก์ไม่ใช่โฟลเดอร์ Google Drive (ต้องเป็นลิงก์แบบ drive.google.com/drive/folders/…)" };
    await tenantDb(school.id).album.update({ where: { id: albumId }, data: { driveFolderId: folderId } });
    await done(schoolCode, albumId);
    return { ok: folderId ? "เชื่อมโฟลเดอร์แล้ว — กด \"ซิงก์จาก Drive\" เพื่อดึงรูป" : "ยกเลิกการเชื่อมโฟลเดอร์แล้ว (รูปที่ดึงมาแล้วยังอยู่)" };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function syncDrive(schoolCode: string, albumId: string): Promise<{ result?: SyncResult; error?: string }> {
  try {
    const { school } = await editableAlbum(schoolCode, albumId);
    const result = await syncAlbumFromDrive(school.id, albumId);
    await done(schoolCode, albumId);
    return { result };
  } catch (e) {
    return { error: e instanceof DriveError || e instanceof Error ? e.message : "ซิงก์ไม่สำเร็จ" };
  }
}

export async function deleteAlbum(form: FormData) {
  const schoolCode = String(form.get("schoolCode"));
  const albumId = String(form.get("albumId"));
  const { school } = await editableAlbum(schoolCode, albumId);
  const tdb = tenantDb(school.id);
  const photos = await tdb.albumPhoto.findMany({ where: { albumId }, select: { key: true } });
  await tdb.album.delete({ where: { id: albumId } });
  await deleteAlbumFiles(school.id, photos.map((p) => p.key));
  await done(schoolCode);
  redirect(`/${schoolCode}/manage/gallery?deleted=1`);
}
