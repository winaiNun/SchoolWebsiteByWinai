"use server";

import { revalidatePath } from "next/cache";
import { canManageModule, requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { objectExists, schoolKeyPrefix } from "@/core/storage";
import { deleteSchoolFile } from "@/core/files";
import {
  isOrderNumeralMode,
  normalizeOrderUrl,
  ORDER_FILE_KEY,
  SHARED_ORDER_FILE_KEY,
  toArabicDigits,
} from "@/core/orders/meta";

export type OrderFormState = { ok?: string; error?: string };

async function requireOrderManager(schoolCode: string) {
  const ctx = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  if (!canManageModule(ctx.membership, "orders")) {
    throw new Error("ไม่มีสิทธิ์จัดการคำสั่งโรงเรียน");
  }
  return { ...ctx, db: tenantDb(ctx.school.id), prefix: schoolKeyPrefix(ctx.school.id) };
}

async function refreshOrders(schoolCode: string) {
  await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage/orders`);
  revalidatePath(`/${schoolCode}/orders`);
}

export async function saveOrderAction(_prev: OrderFormState, form: FormData): Promise<OrderFormState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  let ctx: Awaited<ReturnType<typeof requireOrderManager>>;
  try {
    ctx = await requireOrderManager(schoolCode);
  } catch {
    return { error: "คุณไม่ได้รับสิทธิ์จัดการคำสั่งโรงเรียน" };
  }
  const { school, session, db, prefix } = ctx;

  const orderId = String(form.get("orderId") ?? "").trim() || null;
  const rawNumber = toArabicDigits(String(form.get("orderNumber") ?? "").trim()).slice(0, 40);
  const rawDate = String(form.get("orderDate") ?? "").trim();
  const title = String(form.get("title") ?? "").trim().slice(0, 250);
  const categoryRaw = String(form.get("category") ?? "").trim().slice(0, 80);
  const customCategory = String(form.get("customCategory") ?? "").trim().slice(0, 80);
  const category = categoryRaw === "__custom__" ? customCategory || "อื่น ๆ" : categoryRaw || "บริหารทั่วไป";
  const note = String(form.get("note") ?? "").trim().slice(0, 500) || null;
  const numeralRaw = String(form.get("numeralMode") ?? "INHERIT");
  const numeralMode = isOrderNumeralMode(numeralRaw) ? numeralRaw : "INHERIT";
  const published = form.get("published") === "on";
  const shareWithChildren = school.siteType === "EDUCATION_AREA" && form.get("shareWithChildren") === "on";
  const sourceType = String(form.get("sourceType") ?? "drive");

  if (!rawNumber) return { error: "กรุณาระบุเลขที่คำสั่ง" };
  if (!title) return { error: "กรุณาระบุชื่อคำสั่ง" };

  const dateMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) return { error: "กรุณาเลือกวันที่คำสั่งให้ถูกต้อง" };
  const yearCE = Number(dateMatch[1]);
  if (yearCE < 1950 || yearCE > 2100) return { error: "ปีของวันที่คำสั่งไม่ถูกต้อง" };
  const orderDate = new Date(`${rawDate}T00:00:00.000Z`);
  const orderYear = yearCE + 543;

  const existing = orderId ? await db.schoolOrder.findFirst({ where: { id: orderId } }) : null;
  if (orderId && !existing) return { error: "ไม่พบคำสั่งที่ต้องการแก้ไข" };

  let driveUrl: string | null = null;
  let fileKey: string | null = null;
  let fileName: string | null = null;

  if (sourceType === "pdf") {
    const key = String(form.get("fileKey") ?? "").trim();
    const isSharedPdf = SHARED_ORDER_FILE_KEY.test(key);
    if (!ORDER_FILE_KEY.test(key) && !isSharedPdf) return { error: "กรุณาอัปโหลดไฟล์ PDF ของคำสั่ง" };
    if (!isSharedPdf && key !== existing?.fileKey && !(await objectExists(prefix + key))) {
      return { error: "ไม่พบไฟล์ PDF ที่อัปโหลด กรุณาอัปโหลดใหม่" };
    }
    fileKey = key;
    fileName = String(form.get("fileName") ?? "").trim().slice(0, 200) || "order.pdf";
  } else {
    const url = normalizeOrderUrl(String(form.get("driveUrl") ?? ""));
    if (!url) return { error: "กรุณาวางลิงก์คำสั่งจาก Google Drive (ขึ้นต้นด้วย https://)" };
    driveUrl = url;
  }

  const data = {
    orderNumber: rawNumber,
    orderYear,
    orderDate,
    title,
    category,
    driveUrl,
    fileKey,
    fileName,
    note,
    numeralMode,
    published,
    shareWithChildren,
  };

  if (existing) {
    await db.schoolOrder.update({ where: { id: existing.id }, data });
    if (existing.fileKey && ORDER_FILE_KEY.test(existing.fileKey) && existing.fileKey !== fileKey) {
      await deleteSchoolFile(school.id, existing.fileKey);
    }
  } else {
    await db.schoolOrder.create({
      data: { ...data, schoolId: school.id, createdByUserId: session.user.id },
    });
  }

  await refreshOrders(schoolCode);
  return { ok: existing ? "บันทึกการแก้ไขคำสั่งแล้ว" : "เพิ่มคำสั่งเรียบร้อยแล้ว" };
}

export async function deleteOrderAction(schoolCode: string, orderId: string) {
  const { school, db } = await requireOrderManager(schoolCode);
  const existing = await db.schoolOrder.findFirst({ where: { id: orderId } });
  if (!existing) return;
  await db.schoolOrder.delete({ where: { id: existing.id } });
  if (existing.fileKey && ORDER_FILE_KEY.test(existing.fileKey)) await deleteSchoolFile(school.id, existing.fileKey);
  await refreshOrders(schoolCode);
}

export async function toggleOrderPublishedAction(schoolCode: string, orderId: string, published: boolean) {
  const { db } = await requireOrderManager(schoolCode);
  await db.schoolOrder.updateMany({ where: { id: orderId }, data: { published } });
  await refreshOrders(schoolCode);
}

export async function saveOrdersDefaultNumeralAction(schoolCode: string, useThaiNumerals: boolean) {
  const { school, db } = await requireOrderManager(schoolCode);
  await db.schoolSettings.upsert({
    where: { schoolId: school.id },
    update: { ordersThaiNumerals: useThaiNumerals },
    create: { schoolId: school.id, ordersThaiNumerals: useThaiNumerals },
  });
  await refreshOrders(schoolCode);
}

/** SCHOOL_ADMIN only: grant or revoke delegated "orders" permission for a teacher/staff member. */
export async function toggleOrderDelegationAction(schoolCode: string, membershipId: string, enabled: boolean) {
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const db = tenantDb(school.id);
  const member = await db.membership.findFirst({ where: { id: membershipId, role: "TEACHER" } });
  if (!member) return;
  const set = new Set(member.delegatedModules);
  if (enabled) set.add("orders");
  else set.delete("orders");
  await db.membership.update({
    where: { id: member.id },
    data: { delegatedModules: [...set] },
  });
  revalidatePath(`/${schoolCode}/manage/orders`);
  revalidatePath(`/${schoolCode}/manage/users`);
}

/** Adopt (copy) a shared order from this school's parent Education Area (strictly RLS-isolated to parentSiteId). */
export async function adoptDistrictOrderAction(schoolCode: string, districtOrderId: string) {
  const { school, session, db } = await requireOrderManager(schoolCode);
  if (!school.parentSiteId) return;
  const parent = await platformDb().school.findUnique({
    where: { id: school.parentSiteId },
    select: { id: true, code: true, name: true },
  });
  if (!parent) return;

  const dup = await db.schoolOrder.findFirst({ where: { sourceOrderId: districtOrderId }, select: { id: true } });
  if (dup) return;

  const src = await tenantDb(parent.id).schoolOrder.findFirst({
    where: { id: districtOrderId, shareWithChildren: true, published: true },
  });
  if (!src) return;

  const mappedFileKey =
    src.fileKey && ORDER_FILE_KEY.test(src.fileKey)
      ? `school:${parent.code}:${src.fileKey}`
      : src.fileKey;

  await db.schoolOrder.create({
    data: {
      schoolId: school.id,
      orderNumber: src.orderNumber,
      orderYear: src.orderYear,
      orderDate: src.orderDate,
      title: src.title,
      category: src.category,
      driveUrl: src.driveUrl,
      fileKey: mappedFileKey,
      fileName: src.fileName,
      note: src.note ? `${src.note} (อ้างอิงจาก ${parent.name})` : `อ้างอิงคำสั่งจาก ${parent.name}`,
      numeralMode: src.numeralMode,
      published: true,
      sourceOrderId: src.id,
      sourceLabel: parent.name,
      createdByUserId: session.user.id,
    },
  });
  await refreshOrders(schoolCode);
}
