"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { MEDIA_KEY } from "@/core/storage";
import {
  driveFolderWebUrl,
  encodeDriveFolderRef,
  isDriveKeyConfigured,
  listDriveFolderEntries,
  parseDriveFolderRef,
} from "@/core/media/gdrive";
import {
  BOARD_SLUG_RE,
  isTopicImageAspect,
  isTopicImageLayout,
  isTopicItemMode,
  isTopicListView,
} from "@/core/topic-hub/meta";

export type HubActionState = { ok?: string; error?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const clean = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max) || null;
const isValidLink = (url: string) => /^(https?:\/\/[^\s"'<>]+|\/[^\s"'<>]*)$/i.test(url);

export async function createTopicBoard(
  schoolCode: string,
  _prev: HubActionState,
  form: FormData,
): Promise<HubActionState> {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return { error: "เฉพาะแอดมินโรงเรียน" };

  const slug = String(form.get("slug") ?? "").trim().toLowerCase();
  const title = clean(form, "title", 200);
  const description = clean(form, "description", 500);
  const slideshowIdRaw = String(form.get("slideshowId") ?? "").trim();
  const slideshowId = slideshowIdRaw && UUID.test(slideshowIdRaw) ? slideshowIdRaw : null;

  if (!BOARD_SLUG_RE.test(slug)) return { error: "URL (slug) ใช้ได้เฉพาะ a-z 0-9 และ - (2–80 ตัว)" };
  if (!title) return { error: "กรุณากรอกชื่อศูนย์ข้อมูล / บอร์ด" };

  const tdb = tenantDb(school.id);
  if (await tdb.topicBoard.findUnique({ where: { schoolId_slug: { schoolId: school.id, slug } } })) {
    return { error: `มี URL "/hub/${slug}" อยู่แล้ว` };
  }

  await tdb.topicBoard.create({
    data: { schoolId: school.id, slug, title, description, slideshowId, published: true },
  });
  revalidatePath(`/${school.code}/manage/hub`);
  await refreshSite(school.code);
  return { ok: `สร้าง "${title}" แล้ว` };
}

export async function updateTopicBoard(
  schoolCode: string,
  _prev: HubActionState,
  form: FormData,
): Promise<HubActionState> {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return { error: "เฉพาะแอดมินโรงเรียน" };

  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return { error: "ไม่พบบอร์ด" };
  const title = clean(form, "title", 200);
  const description = clean(form, "description", 500);
  const slideshowIdRaw = String(form.get("slideshowId") ?? "").trim();
  const slideshowId = slideshowIdRaw && UUID.test(slideshowIdRaw) ? slideshowIdRaw : null;
  const published = form.get("published") === "on";

  if (!title) return { error: "กรุณากรอกชื่อบอร์ด" };

  await tenantDb(school.id).topicBoard.update({
    where: { id },
    data: { title, description, slideshowId, published },
  });
  revalidatePath(`/${school.code}/manage/hub`);
  revalidatePath(`/${school.code}/manage/hub/${id}`);
  await refreshSite(school.code);
  return { ok: "บันทึกการตั้งค่าบอร์ดแล้ว" };
}

export async function deleteTopicBoard(schoolCode: string, form: FormData) {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  await tenantDb(school.id).topicBoard.delete({ where: { id } }).catch(() => {});
  revalidatePath(`/${school.code}/manage/hub`);
  await refreshSite(school.code);
}

export async function createTopicSection(
  schoolCode: string,
  _prev: HubActionState,
  form: FormData,
): Promise<HubActionState> {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return { error: "เฉพาะแอดมินโรงเรียน" };

  const boardId = String(form.get("boardId") ?? "");
  const parentIdRaw = String(form.get("parentId") ?? "").trim();
  const title = clean(form, "title", 200);
  const description = clean(form, "description", 500);
  const itemMode = String(form.get("itemMode") ?? "LINK_LIST");
  const imageLayout = String(form.get("imageLayout") ?? "GRID_3");
  const imageAspect = String(form.get("imageAspect") ?? "RATIO_16_9");
  const defaultView = String(form.get("defaultView") ?? "CARDS");
  const allowTeacher = form.get("allowTeacher") === "on";
  const requireApproval = form.get("requireApproval") === "on";

  if (!UUID.test(boardId)) return { error: "ไม่พบบอร์ด" };
  if (!title) return { error: "กรุณากรอกชื่อหัวข้อ" };
  if (!isTopicItemMode(itemMode)) return { error: "รูปแบบข้อมูลไม่ถูกต้อง" };
  if (!isTopicImageLayout(imageLayout)) return { error: "รูปแบบแถว/คอลัมน์ไม่ถูกต้อง" };
  if (!isTopicImageAspect(imageAspect)) return { error: "อัตราส่วนภาพไม่ถูกต้อง" };
  if (!isTopicListView(defaultView)) return { error: "มุมมองเริ่มต้นไม่ถูกต้อง" };

  const parentId = parentIdRaw && UUID.test(parentIdRaw) ? parentIdRaw : null;

  const tdb = tenantDb(school.id);
  const count = await tdb.topicSection.count({ where: { boardId, parentId } });
  await tdb.topicSection.create({
    data: {
      schoolId: school.id,
      boardId,
      parentId,
      title,
      description,
      itemMode,
      imageLayout,
      imageAspect,
      defaultView,
      allowTeacher,
      requireApproval,
      sortOrder: count,
    },
  });

  revalidatePath(`/${school.code}/manage/hub/${boardId}`);
  await refreshSite(school.code);
  return { ok: `เพิ่มหัวข้อ "${title}" แล้ว` };
}

export async function deleteTopicSection(schoolCode: string, form: FormData) {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  const id = String(form.get("id") ?? "");
  const boardId = String(form.get("boardId") ?? "");
  if (!UUID.test(id)) return;
  await tenantDb(school.id).topicSection.delete({ where: { id } }).catch(() => {});
  if (UUID.test(boardId)) revalidatePath(`/${school.code}/manage/hub/${boardId}`);
  await refreshSite(school.code);
}

export async function createTopicItem(
  schoolCode: string,
  _prev: HubActionState,
  form: FormData,
): Promise<HubActionState> {
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role === "STUDENT") return { error: "ไม่มีสิทธิ์เพิ่มข้อมูล" };
  const isAdmin = membership.role === "SCHOOL_ADMIN";

  const sectionId = String(form.get("sectionId") ?? "");
  if (!UUID.test(sectionId)) return { error: "ไม่พบหัวข้อ" };

  const tdb = tenantDb(school.id);
  const section = await tdb.topicSection.findUnique({ where: { id: sectionId } });
  if (!section) return { error: "ไม่พบหัวข้อ" };
  if (!isAdmin && !section.allowTeacher) return { error: "หัวข้อนี้เปิดให้เฉพาะแอดมินเพิ่มข้อมูล" };

  const title = clean(form, "title", 200);
  const description = clean(form, "description", 500);
  const url = clean(form, "url", 600);
  const imageRaw = String(form.get("imageKey") ?? "").trim();
  const driveRaw = String(form.get("driveUrl") ?? "").trim();
  const openNewTab = form.get("openNewTab") !== "off";
  const authorName = clean(form, "authorName", 120) ?? session.user.name;

  if (!title) return { error: "กรุณากรอกชื่อรายการ" };

  let imageKey: string | null = null;
  let driveFolderId: string | null = null;
  let driveCache: unknown = undefined;
  let driveSyncedAt: Date | null = null;

  if (section.itemMode === "LINK_LIST") {
    if (!url || !isValidLink(url)) return { error: "กรุณาระบุลิงก์ที่ถูกต้อง (เช่น https://... หรือ /1000000001/...)" };
  } else if (section.itemMode === "IMAGE_LINK") {
    if (!imageRaw || !MEDIA_KEY.test(imageRaw)) return { error: "กรุณาอัปโหลดภาพป้ายก่อนบันทึก" };
    imageKey = imageRaw;
    if (url && !isValidLink(url)) return { error: "ลิงก์ปลายทางไม่ถูกต้อง" };
  } else if (section.itemMode === "GDRIVE_FOLDER") {
    const ref = parseDriveFolderRef(driveRaw);
    if (!ref) return { error: "ลิงก์โฟลเดอร์ Google Drive ไม่ถูกต้อง (ต้องเป็นลิงก์ drive.google.com/drive/folders/...)" };
    driveFolderId = encodeDriveFolderRef(ref.folderId, ref.resourceKey);
    if (isDriveKeyConfigured()) {
      try {
        driveCache = await listDriveFolderEntries(driveFolderId);
        driveSyncedAt = new Date();
      } catch {
        // Still save the folder link; public page will show helpful message or retry on demand
      }
    }
  }

  const autoApprove = isAdmin || !section.requireApproval;
  await tdb.topicItem.create({
    data: {
      schoolId: school.id,
      sectionId: section.id,
      title,
      description,
      url: section.itemMode === "GDRIVE_FOLDER" && driveFolderId ? driveFolderWebUrl(driveFolderId) : url,
      imageKey,
      driveFolderId,
      driveCache: driveCache as never,
      driveSyncedAt,
      openNewTab,
      approvalStatus: autoApprove ? "APPROVED" : "PENDING",
      createdByUserId: session.user.id,
      authorName,
    },
  });

  revalidatePath(`/${school.code}/manage/hub/${section.boardId}`);
  if (autoApprove) await refreshSite(school.code);
  return {
    ok: autoApprove ? `เพิ่ม "${title}" เรียบร้อย` : `ส่ง "${title}" ให้แอดมินตรวจสอบแล้ว`,
  };
}

export async function syncDriveTopicItem(schoolCode: string, form: FormData) {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role === "STUDENT") return;
  const id = String(form.get("id") ?? "");
  const boardId = String(form.get("boardId") ?? "");
  if (!UUID.test(id)) return;
  const tdb = tenantDb(school.id);
  const item = await tdb.topicItem.findUnique({ where: { id } });
  if (!item?.driveFolderId || !isDriveKeyConfigured()) return;
  try {
    const entries = await listDriveFolderEntries(item.driveFolderId);
    await tdb.topicItem.update({
      where: { id },
      data: { driveCache: entries as never, driveSyncedAt: new Date() },
    });
    if (UUID.test(boardId)) revalidatePath(`/${school.code}/manage/hub/${boardId}`);
    await refreshSite(school.code);
  } catch {
    // ignore transient error
  }
}

export async function approveTopicItem(schoolCode: string, form: FormData) {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  const id = String(form.get("id") ?? "");
  const boardId = String(form.get("boardId") ?? "");
  if (!UUID.test(id)) return;
  await tenantDb(school.id).topicItem.update({
    where: { id },
    data: { approvalStatus: "APPROVED", reviewNote: null },
  });
  if (UUID.test(boardId)) revalidatePath(`/${school.code}/manage/hub/${boardId}`);
  await refreshSite(school.code);
}

export async function rejectTopicItem(schoolCode: string, form: FormData) {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  const id = String(form.get("id") ?? "");
  const boardId = String(form.get("boardId") ?? "");
  const reviewNote = clean(form, "reviewNote", 300) ?? "กรุณาตรวจสอบข้อมูลแล้วส่งใหม่อีกครั้ง";
  if (!UUID.test(id)) return;
  await tenantDb(school.id).topicItem.update({
    where: { id },
    data: { approvalStatus: "REJECTED", reviewNote },
  });
  if (UUID.test(boardId)) revalidatePath(`/${school.code}/manage/hub/${boardId}`);
  await refreshSite(school.code);
}

export async function deleteTopicItem(schoolCode: string, form: FormData) {
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role === "STUDENT") return;
  const id = String(form.get("id") ?? "");
  const boardId = String(form.get("boardId") ?? "");
  if (!UUID.test(id)) return;
  const tdb = tenantDb(school.id);
  if (membership.role !== "SCHOOL_ADMIN") {
    await tdb.topicItem.deleteMany({
      where: { id, createdByUserId: session.user.id, approvalStatus: { not: "APPROVED" } },
    });
  } else {
    await tdb.topicItem.delete({ where: { id } }).catch(() => {});
  }
  if (UUID.test(boardId)) revalidatePath(`/${school.code}/manage/hub/${boardId}`);
  await refreshSite(school.code);
}
