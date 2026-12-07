import { headers } from "next/headers";
import { getSchoolByCode } from "@/core/tenant/school";
import { tenantDb } from "@/core/tenant/db";
import { bangkokTodayIso } from "@/core/stats/visits";

const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|preview|monitor|headless|lighthouse|wget|curl/i;

/**
 * Lightweight daily rollup visit beacon (POST /[schoolCode]/visit).
 * Stores 1 row per site per day (max 365 rows/year), filters bots, and uses a PDPA-safe date-only cookie.
 */
export async function POST(req: Request, ctx: RouteContext<"/[schoolCode]/visit">) {
  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  if (BOT_RE.test(ua)) return new Response(null, { status: 204 });

  const origin = h.get("origin");
  const host = h.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return new Response(null, { status: 403 });
    } catch {
      return new Response(null, { status: 403 });
    }
  }

  const { schoolCode } = await ctx.params;
  const school = await getSchoolByCode(schoolCode);
  if (!school) return new Response(null, { status: 404 });

  const todayIso = bangkokTodayIso();
  const cookieName = `sv_${school.id.slice(0, 8)}`;
  const cookieHeader = req.headers.get("cookie") ?? "";
  const alreadyToday = cookieHeader.includes(`${cookieName}=${todayIso}`);
  const visitorInc = alreadyToday ? 0 : 1;

  const visitDate = new Date(`${todayIso}T00:00:00.000Z`);
  await tenantDb(school.id).siteDailyVisit.upsert({
    where: { schoolId_visitDate: { schoolId: school.id, visitDate } },
    create: { schoolId: school.id, visitDate, views: 1, visitors: 1 },
    update: { views: { increment: 1 }, ...(visitorInc ? { visitors: { increment: 1 } } : {}) },
  });

  const resHeaders = new Headers({ "Cache-Control": "no-store" });
  if (!alreadyToday) {
    resHeaders.set("Set-Cookie", `${cookieName}=${todayIso}; Path=/; Max-Age=86400; SameSite=Lax`);
  }
  return new Response(null, { status: 204, headers: resHeaders });
}
