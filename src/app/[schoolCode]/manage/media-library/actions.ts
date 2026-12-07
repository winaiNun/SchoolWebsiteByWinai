"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { canAccessCentralMedia, getSchoolAccessContext } from "@/core/entitlements";
import { isMediaKind, SHARED_MEDIA_COVER_KEY } from "@/core/media-library/meta";
import { MEDIA_KEY } from "@/core/storage";

export type SchoolMediaState = { ok?: string; error?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const URL_RE = /^https?:\/\/[^\s"'<>]+$/i;

const cleanText = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max) || null;

export async function createSchoolMediaItem(
  schoolCode: string,
  _prev: SchoolMediaState,
  form: FormData,
): Promise<SchoolMediaState> {
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role === "STUDENT") return { error: "ไม่มีสิทธิ์เพิ่มสื่อ" };
  const isAdmin = membership.role === "SCHOOL_ADMIN";

  const title = cleanText(form, "title", 200);
  const summary = cleanText(form, "summary", 500);
  const authorName = cleanText(form, "authorName", 120) ?? (isAdmin ? null : session.user.name);
  const kind = String(form.get("kind") ?? "DOCUMENT");
  const subjectGroup = cleanText(form, "subjectGroup", 80);
  const gradeLevels = form.getAll("gradeLevels").map((v) => String(v).trim()).filter(Boolean).slice(0, 10);
  const tags = String(form.get("tags") ?? "")
    .split(",")
    .map((s) => s.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 12);
  const externalUrl = cleanText(form, "externalUrl", 500);
  const coverRaw = String(form.get("coverKey") ?? "").trim();

  if (!title) return { error: "กรุณากรอกชื่อสื่อ" };
  if (!isMediaKind(kind)) return { error: "ชนิดสื่อไม่ถูกต้อง" };
  if (!externalUrl || !URL_RE.test(externalUrl)) return { error: "กรุณาระบุลิงก์สื่อที่ขึ้นต้นด้วย http:// หรือ https://" };

  const coverKey =
    coverRaw && (MEDIA_KEY.test(coverRaw) || SHARED_MEDIA_COVER_KEY.test(coverRaw) || coverRaw.startsWith("/landing/"))
      ? coverRaw
      : null;
  const shareWithChildren = isAdmin && school.siteType === "EDUCATION_AREA" && form.get("shareWithChildren") === "on";

  await tenantDb(school.id).schoolMediaItem.create({
    data: {
      schoolId: school.id,
      title,
      summary,
      kind,
      subjectGroup,
      gradeLevels,
      tags,
      coverKey,
      externalUrl,
      authorName,
      visibility: "PUBLIC",
      published: isAdmin,
      approvalStatus: isAdmin ? "APPROVED" : "PENDING",
      shareWithChildren,
      createdByUserId: session.user.id,
    },
  });

  revalidatePath(`/${school.code}/manage/media-library`);
  if (isAdmin) await refreshSite(school.code);
  return {
    ok: isAdmin
      ? `เพิ่มและเผยแพร่สื่อ "${title}" แล้ว`
      : `ส่งสื่อ "${title}" ให้แอดมินโรงเรียนตรวจสอบแล้ว — จะแสดงบนเว็บไซต์เมื่อได้รับอนุมัติ`,
  };
}

export async function updateSchoolMediaItem(
  schoolCode: string,
  _prev: SchoolMediaState,
  form: FormData,
): Promise<SchoolMediaState> {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return { error: "เฉพาะแอดมินโรงเรียนเท่านั้นที่แก้ไขสื่อได้" };

  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return { error: "ไม่พบสื่อที่ต้องการแก้ไข" };

  const title = cleanText(form, "title", 200);
  const summary = cleanText(form, "summary", 500);
  const authorName = cleanText(form, "authorName", 120);
  const kind = String(form.get("kind") ?? "DOCUMENT");
  const subjectGroup = cleanText(form, "subjectGroup", 80);
  const gradeLevels = form.getAll("gradeLevels").map((v) => String(v).trim()).filter(Boolean).slice(0, 10);
  const tags = String(form.get("tags") ?? "")
    .split(",")
    .map((s) => s.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 12);
  const externalUrl = cleanText(form, "externalUrl", 500);
  const coverRaw = String(form.get("coverKey") ?? "").trim();

  if (!title) return { error: "กรุณากรอกชื่อสื่อ" };
  if (!isMediaKind(kind)) return { error: "ชนิดสื่อไม่ถูกต้อง" };
  if (!externalUrl || !URL_RE.test(externalUrl)) return { error: "กรุณาระบุลิงก์สื่อที่ขึ้นต้นด้วย http:// หรือ https://" };

  const coverKey =
    coverRaw && (MEDIA_KEY.test(coverRaw) || SHARED_MEDIA_COVER_KEY.test(coverRaw) || coverRaw.startsWith("/landing/"))
      ? coverRaw
      : null;
  const shareWithChildren = school.siteType === "EDUCATION_AREA" && form.get("shareWithChildren") === "on";

  await tenantDb(school.id).schoolMediaItem.update({
    where: { id },
    data: {
      title,
      summary,
      kind,
      subjectGroup,
      gradeLevels,
      tags,
      coverKey,
      externalUrl,
      authorName,
      shareWithChildren,
    },
  });

  revalidatePath(`/${school.code}/manage/media-library`);
  await refreshSite(school.code);
  return { ok: `บันทึกการแก้ไข "${title}" แล้ว` };
}

export async function approveSchoolMediaItem(schoolCode: string, form: FormData) {
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  await tenantDb(school.id).schoolMediaItem.update({
    where: { id },
    data: {
      approvalStatus: "APPROVED",
      published: true,
      reviewNote: null,
      reviewedByUserId: session.user.id,
      reviewedAt: new Date(),
    },
  });
  revalidatePath(`/${school.code}/manage/media-library`);
  await refreshSite(school.code);
}

export async function rejectSchoolMediaItem(schoolCode: string, form: FormData) {
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  const id = String(form.get("id") ?? "");
  const reviewNote = cleanText(form, "reviewNote", 300) ?? "กรุณาตรวจสอบรายละเอียดหรือลิงก์สื่อแล้วส่งใหม่อีกครั้ง";
  if (!UUID.test(id)) return;
  await tenantDb(school.id).schoolMediaItem.update({
    where: { id },
    data: {
      approvalStatus: "REJECTED",
      published: false,
      reviewNote,
      reviewedByUserId: session.user.id,
      reviewedAt: new Date(),
    },
  });
  revalidatePath(`/${school.code}/manage/media-library`);
  await refreshSite(school.code);
}

export async function toggleSchoolMediaPublished(schoolCode: string, form: FormData) {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  const id = String(form.get("id") ?? "");
  const published = form.get("published") === "true";
  if (!UUID.test(id)) return;
  await tenantDb(school.id).schoolMediaItem.update({ where: { id }, data: { published } });
  revalidatePath(`/${school.code}/manage/media-library`);
  await refreshSite(school.code);
}

export async function toggleSchoolMediaPin(schoolCode: string, form: FormData) {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  const id = String(form.get("id") ?? "");
  const pinned = form.get("pinned") === "true";
  if (!UUID.test(id)) return;
  await tenantDb(school.id).schoolMediaItem.update({ where: { id }, data: { pinned } });
  revalidatePath(`/${school.code}/manage/media-library`);
  await refreshSite(school.code);
}

export async function deleteSchoolMediaItem(schoolCode: string, form: FormData) {
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role === "STUDENT") return;
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  const tdb = tenantDb(school.id);
  if (membership.role !== "SCHOOL_ADMIN") {
    // Teachers may only delete their own unapproved/rejected submissions
    await tdb.schoolMediaItem.deleteMany({
      where: { id, createdByUserId: session.user.id, approvalStatus: { not: "APPROVED" } },
    });
  } else {
    await tdb.schoolMediaItem.delete({ where: { id } }).catch(() => {});
  }
  revalidatePath(`/${school.code}/manage/media-library`);
  await refreshSite(school.code);
}

export async function toggleCentralMediaPick(schoolCode: string, form: FormData) {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  const centralMediaId = String(form.get("centralMediaId") ?? "");
  const enable = form.get("enable") === "true";
  if (!UUID.test(centralMediaId)) return;

  const tdb = tenantDb(school.id);
  if (!enable) {
    await tdb.schoolCentralMediaPick.deleteMany({ where: { schoolId: school.id, centralMediaId } });
    revalidatePath(`/${school.code}/manage/media-library`);
    await refreshSite(school.code);
    return;
  }

  const [item, access] = await Promise.all([
    platformDb().centralMediaItem.findUnique({ where: { id: centralMediaId } }),
    getSchoolAccessContext(school.id),
  ]);
  if (!item || !item.published || !canAccessCentralMedia(access, item)) return;

  await tdb.schoolCentralMediaPick.upsert({
    where: { schoolId_centralMediaId: { schoolId: school.id, centralMediaId } },
    create: { schoolId: school.id, centralMediaId, enabled: true },
    update: { enabled: true },
  });
  revalidatePath(`/${school.code}/manage/media-library`);
  await refreshSite(school.code);
}

export async function toggleCentralMediaPin(schoolCode: string, form: FormData) {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  const pickId = String(form.get("pickId") ?? "");
  const pinned = form.get("pinned") === "true";
  if (!UUID.test(pickId)) return;
  await tenantDb(school.id).schoolCentralMediaPick.update({ where: { id: pickId }, data: { pinned } });
  revalidatePath(`/${school.code}/manage/media-library`);
  await refreshSite(school.code);
}

/** Adopt (clone) a shared media item from this school's parent Education Area (strictly RLS-isolated to parentSiteId). */
export async function adoptDistrictMediaItem(schoolCode: string, form: FormData) {
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  if (!school.parentSiteId) return;
  const districtMediaId = String(form.get("districtMediaId") ?? "");
  if (!UUID.test(districtMediaId)) return;

  const parent = await platformDb().school.findUnique({
    where: { id: school.parentSiteId },
    select: { id: true, code: true, name: true },
  });
  if (!parent) return;

  const tdb = tenantDb(school.id);
  const dup = await tdb.schoolMediaItem.findFirst({ where: { sourceMediaId: districtMediaId }, select: { id: true } });
  if (dup) return;

  const src = await tenantDb(parent.id).schoolMediaItem.findFirst({
    where: { id: districtMediaId, shareWithChildren: true, published: true, approvalStatus: "APPROVED" },
  });
  if (!src) return;

  const mappedCover =
    src.coverKey && MEDIA_KEY.test(src.coverKey)
      ? `school:${parent.code}:${src.coverKey}`
      : src.coverKey;

  await tdb.schoolMediaItem.create({
    data: {
      schoolId: school.id,
      title: src.title,
      summary: src.summary,
      kind: src.kind,
      category: src.category,
      subjectGroup: src.subjectGroup,
      gradeLevels: src.gradeLevels,
      tags: src.tags,
      coverKey: mappedCover,
      externalUrl: src.externalUrl,
      authorName: src.authorName || parent.name,
      visibility: "PUBLIC",
      published: true,
      approvalStatus: "APPROVED",
      sourceMediaId: src.id,
      sourceLabel: parent.name,
      createdByUserId: session.user.id,
    },
  });
  revalidatePath(`/${school.code}/manage/media-library`);
  await refreshSite(school.code);
}
