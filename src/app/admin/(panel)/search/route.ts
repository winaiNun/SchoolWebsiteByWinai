import { requireSuperAdmin } from "@/core/auth/session";
import { searchPlatform } from "@/core/modules/search";

/** Ctrl+K search in the super admin panel — JSON. */
export async function GET(req: Request) {
  await requireSuperAdmin();
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return Response.json({ groups: await searchPlatform(q) }, { headers: { "Cache-Control": "private, no-store" } });
}
