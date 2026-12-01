import { getSession } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";

// Is a Google Drive file shared publicly ("anyone with the link")?
// GET /{code}/manage/embed-check?id=<driveId> -> { public: true | false | null }
// null = cannot tell (no GOOGLE_API_KEY configured, or Google unreachable).
// With an API key, Drive only returns metadata for files that anyone can view.
export async function GET(req: Request, ctx: RouteContext<"/[schoolCode]/manage/embed-check">) {
  const { schoolCode } = await ctx.params;
  const school = await getSchoolByCode(schoolCode);
  const session = await getSession();
  if (!school || !session) return Response.json({ error: "unauthorized" }, { status: 401 });
  const member = await tenantDb(school.id).membership.findUnique({
    where: { userId_schoolId: { userId: session.user.id, schoolId: school.id } },
  });
  if (!member || member.role === "STUDENT") return Response.json({ error: "forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[a-zA-Z0-9_-]{20,}$/.test(id)) return Response.json({ error: "bad id" }, { status: 400 });

  const key = process.env.GOOGLE_API_KEY;
  if (!key) return Response.json({ public: null });

  try {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${id}?fields=id,name,mimeType&supportsAllDrives=true&key=${encodeURIComponent(key)}`,
      { cache: "no-store", signal: AbortSignal.timeout(5000) },
    );
    if (res.ok) {
      const f = (await res.json()) as { name?: string; mimeType?: string };
      return Response.json({ public: true, name: f.name ?? null, mimeType: f.mimeType ?? null });
    }
    if (res.status === 404 || res.status === 403) return Response.json({ public: false });
    return Response.json({ public: null });
  } catch {
    return Response.json({ public: null });
  }
}
