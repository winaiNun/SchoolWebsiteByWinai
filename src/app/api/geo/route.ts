import { NextResponse, type NextRequest } from "next/server";
import { listDistricts, listSubdistricts } from "@/core/school-info/geo";

/**
 * Public Thai geography lookups for address pickers:
 *   /api/geo?province=30  → districts of that province
 *   /api/geo?district=3001 → subdistricts (+ postcode)
 * Public reference data (no personal data), cached by browsers for a day.
 */
export async function GET(req: NextRequest) {
  const province = req.nextUrl.searchParams.get("province");
  const district = req.nextUrl.searchParams.get("district");
  let data;
  if (province && /^\d{2}$/.test(province)) data = await listDistricts(Number(province));
  else if (district && /^\d{4}$/.test(district)) data = await listSubdistricts(Number(district));
  else return NextResponse.json({ error: "ต้องระบุ province (2 หลัก) หรือ district (4 หลัก)" }, { status: 400 });
  return NextResponse.json(data, { headers: { "Cache-Control": "public, max-age=86400" } });
}
