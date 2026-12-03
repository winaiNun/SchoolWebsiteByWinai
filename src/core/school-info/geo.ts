import "server-only";
import { cacheLife } from "next/cache";
import { platformDb } from "@/core/tenant/db";

// Geography is platform reference data with no school_id (no RLS) and is read-only
// for app_user (migration school_location); results are cached for days.
const db = () => platformDb();

export type GeoOption = { code: number; name: string; postcode?: string | null };

export async function listProvinces(): Promise<GeoOption[]> {
  "use cache";
  cacheLife("days");
  const rows = await db().province.findMany({ select: { code: true, nameTh: true } });
  return rows.map((r) => ({ code: r.code, name: r.nameTh })).sort((a, b) => a.name.localeCompare(b.name, "th"));
}

export async function listDistricts(provinceCode: number): Promise<GeoOption[]> {
  "use cache";
  cacheLife("days");
  const rows = await db().district.findMany({ where: { provinceCode }, select: { code: true, nameTh: true } });
  return rows.map((r) => ({ code: r.code, name: r.nameTh })).sort((a, b) => a.name.localeCompare(b.name, "th"));
}

export async function listSubdistricts(districtCode: number): Promise<GeoOption[]> {
  "use cache";
  cacheLife("days");
  const rows = await db().subdistrict.findMany({ where: { districtCode }, select: { code: true, nameTh: true, postcode: true } });
  return rows.map((r) => ({ code: r.code, name: r.nameTh, postcode: r.postcode })).sort((a, b) => a.name.localeCompare(b.name, "th"));
}

/** Subdistrict with its district and province (for saving and for display). */
export async function getSubdistrict(code: number) {
  return db().subdistrict.findUnique({
    where: { code },
    include: { district: { include: { province: true } } },
  });
}

/** "ต.ในเมือง อ.เมืองนครราชสีมา จ.นครราชสีมา 30000" — Bangkok uses แขวง/เขต and no "จ." */
export function formatThaiAddress(s: NonNullable<Awaited<ReturnType<typeof getSubdistrict>>>, line?: string | null) {
  const bkk = s.district.provinceCode === 10;
  const parts = [
    line?.trim(),
    `${bkk ? "แขวง" : "ต."}${s.nameTh}`,
    `${bkk ? "เขต" : "อ."}${s.district.nameTh}`,
    bkk ? s.district.province.nameTh : `จ.${s.district.province.nameTh}`,
    s.postcode,
  ];
  return parts.filter(Boolean).join(" ");
}
