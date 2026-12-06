"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { getSubdistrict } from "@/core/school-info/geo";
import { isAffiliation, isAreaKind, isSchoolLevel, isSchoolSize, parseLatLng } from "@/core/school-info/meta";
import { isSiteType, isValidTenantSlug } from "@/core/tenant/site-types";

export type InfoState = { ok?: string; error?: string };

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max) || null;
const UUID = /^[0-9a-f-]{36}$/i;
const STATUSES = ["ACTIVE", "GRACE", "SUSPENDED"] as const;

/** Super admin edits a school's name, status, location, affiliation and coordinator (PLAN §18.2). */
export async function saveSchoolInfo(_prev: InfoState, form: FormData): Promise<InfoState> {
  await requireSuperAdmin();
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return { error: "ไม่พบโรงเรียน" };
  const pdb = platformDb();
  const school = await pdb.school.findUnique({ where: { id }, select: { code: true, slug: true } });
  if (!school) return { error: "ไม่พบโรงเรียน" };

  const name = text(form, "name", 200);
  if (!name) return { error: "กรุณากรอกชื่อโรงเรียน" };
  const status = String(form.get("status"));
  if (!STATUSES.includes(status as (typeof STATUSES)[number])) return { error: "สถานะไม่ถูกต้อง" };

  const siteTypeRaw = String(form.get("siteType") ?? "SCHOOL");
  if (!isSiteType(siteTypeRaw)) return { error: "ประเภทเว็บไซต์ไม่ถูกต้อง" };
  const slugRaw = String(form.get("slug") ?? "").trim().toLowerCase();
  if (slugRaw && !isValidTenantSlug(slugRaw)) {
    return { error: "URL สั้น (slug) ใช้ได้เฉพาะ a-z 0-9 และ - (3–60 ตัว) และห้ามซ้ำคำสงวนของระบบ" };
  }
  if (slugRaw && slugRaw !== school.slug) {
    const taken = await pdb.school.findUnique({ where: { slug: slugRaw }, select: { id: true } });
    if (taken && taken.id !== id) return { error: `มี URL สั้น "/${slugRaw}" อยู่แล้ว` };
  }

  const aff = String(form.get("affiliation") ?? "");
  const size = String(form.get("size") ?? "");
  const levels = form.getAll("levels").map(String).filter(isSchoolLevel);

  // Address: the subdistrict decides district/province/postcode — never trust typed names
  const subCode = String(form.get("subdistrictCode") ?? "");
  let sub = null;
  if (subCode) {
    if (!/^\d{6}$/.test(subCode) || !(sub = await getSubdistrict(Number(subCode)))) return { error: "ตำบลไม่ถูกต้อง" };
  }

  const areaId = String(form.get("educationAreaId") ?? "");
  if (areaId && (!UUID.test(areaId) || !(await pdb.educationArea.findUnique({ where: { id: areaId }, select: { id: true } })))) {
    return { error: "เขตพื้นที่ไม่ถูกต้อง" };
  }

  const ll = parseLatLng(String(form.get("latlng") ?? ""));
  if (ll === "invalid") return { error: 'พิกัดไม่ถูกต้อง — วางจาก Google Maps เช่น "15.2470, 102.2629" (ต้องอยู่ในประเทศไทย)' };

  const email = text(form, "coordinatorEmail", 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "อีเมลผู้ประสานงานไม่ถูกต้อง" };
  const phone = text(form, "coordinatorPhone", 40);
  if (phone && !/^[0-9+\-\s(),]{6,40}$/.test(phone)) return { error: "เบอร์โทรผู้ประสานงานไม่ถูกต้อง" };

  await pdb.school.update({
    where: { id },
    data: {
      name,
      siteType: siteTypeRaw,
      slug: slugRaw || null,
      status: status as (typeof STATUSES)[number],
      affiliation: isAffiliation(aff) ? aff : null,
      size: isSchoolSize(size) ? size : null,
      levels,
      addressLine: text(form, "addressLine", 200),
      subdistrictCode: sub?.code ?? null,
      provinceCode: sub?.district.provinceCode ?? null,
      postcode: sub?.postcode ?? null,
      educationAreaId: areaId || null,
      latitude: ll?.lat ?? null,
      longitude: ll?.lng ?? null,
      coordinatorName: text(form, "coordinatorName", 120),
      coordinatorPhone: phone,
      coordinatorEmail: email,
    },
  });
  revalidatePath("/admin");
  revalidatePath("/admin/schools");
  revalidatePath(`/admin/schools/${id}`);
  await refreshSite(school.code); // name/status are part of the cached school identity
  return { ok: "บันทึกแล้ว" };
}

export async function createEducationArea(_prev: InfoState, form: FormData): Promise<InfoState> {
  await requireSuperAdmin();
  const kind = String(form.get("kind"));
  const name = text(form, "name", 120);
  const prov = String(form.get("provinceCode") ?? "");
  if (!isAreaKind(kind)) return { error: "เลือกประเภทเขต" };
  if (!name) return { error: "กรอกชื่อเขตพื้นที่" };
  if (prov && !/^\d{2}$/.test(prov)) return { error: "จังหวัดไม่ถูกต้อง" };
  const pdb = platformDb();
  if (await pdb.educationArea.findUnique({ where: { name } })) return { error: `มี "${name}" อยู่แล้ว` };
  await pdb.educationArea.create({ data: { kind, name, provinceCode: prov ? Number(prov) : null } });
  revalidatePath("/admin/education-areas");
  return { ok: `เพิ่ม ${name} แล้ว` };
}

export async function deleteEducationArea(form: FormData) {
  await requireSuperAdmin();
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  // schools keep working: their education_area_id becomes NULL (onDelete: SetNull)
  await platformDb().educationArea.delete({ where: { id } }).catch(() => {});
  revalidatePath("/admin/education-areas");
  revalidatePath("/admin");
  revalidatePath("/admin/schools");
}
