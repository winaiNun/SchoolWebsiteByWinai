import { getSite } from "@/core/site/data";

// Per-school web app manifest: each school installs as its own app
export async function GET(_req: Request, ctx: RouteContext<"/[schoolCode]/manifest.webmanifest">) {
  const { schoolCode } = await ctx.params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.pwa) return new Response("Not found", { status: 404 });

  const base = `/${site.school.code}`;
  const manifest = {
    id: base,
    name: site.school.name,
    short_name: site.settings.appShortName || site.school.name.replace(/^โรงเรียน/, "").slice(0, 12),
    description: site.settings.motto ?? `เว็บไซต์${site.school.name}`,
    lang: "th",
    start_url: base,
    scope: base,
    display: "standalone",
    background_color: "#ffffff",
    theme_color: site.settings.primaryColor,
    icons: [
      { src: `${base}/app-icon/192`, sizes: "192x192", type: "image/png" },
      { src: `${base}/app-icon/512`, sizes: "512x512", type: "image/png" },
      { src: `${base}/app-icon/maskable`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return Response.json(manifest, {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=300" },
  });
}
