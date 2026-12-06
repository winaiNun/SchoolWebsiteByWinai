import { DriveError, isDriveKeyConfigured, parseDriveFolderRef, encodeDriveFolderRef } from "@/core/media/gdrive";
import { getSchoolByCode } from "@/core/tenant/school";
import { getCachedDriveFolderEntries } from "@/core/topic-hub/public";

// Public cached Google Drive folder browser for Topic Hub:
//   GET /{code}/hub/drive?folderId=<id or id:resourceKey>[&resourceKey=...]

export async function GET(req: Request, ctx: RouteContext<"/[schoolCode]/hub/drive">) {
  const { schoolCode } = await ctx.params;
  const school = await getSchoolByCode(schoolCode);
  if (!school) return Response.json({ error: "ไม่พบโรงเรียน" }, { status: 404 });

  const url = new URL(req.url);
  const rawId = (url.searchParams.get("folderId") ?? "").trim();
  const rkParam = (url.searchParams.get("resourceKey") ?? "").trim() || null;
  const parsed = parseDriveFolderRef(rawId);
  if (!parsed) return Response.json({ error: "รหัสโฟลเดอร์ไม่ถูกต้อง" }, { status: 400 });

  if (!isDriveKeyConfigured()) {
    return Response.json({ error: "ยังไม่ได้ตั้งค่า GOOGLE_API_KEY", fallbackEmbed: true }, { status: 503 });
  }

  const ref = encodeDriveFolderRef(parsed.folderId, rkParam ?? parsed.resourceKey);
  try {
    const entries = await getCachedDriveFolderEntries(ref);
    return Response.json({ entries }, { headers: { "Cache-Control": "public, max-age=120" } });
  } catch (e) {
    const msg = e instanceof DriveError ? e.message : "โหลดข้อมูลจาก Google Drive ไม่สำเร็จ";
    return Response.json({ error: msg }, { status: 400 });
  }
}
