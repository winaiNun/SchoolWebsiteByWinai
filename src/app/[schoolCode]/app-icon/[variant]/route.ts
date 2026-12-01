import sharp from "sharp";
import { getSite } from "@/core/site/data";
import { contrastText, initialOf } from "@/core/site/themes";
import { getObject, schoolKeyPrefix } from "@/core/storage";

const VARIANTS = { "180": 180, "192": 192, "512": 512, maskable: 512 } as const;

// App icons from the school logo; falls back to the school's initial on its brand colour
export async function GET(_req: Request, ctx: RouteContext<"/[schoolCode]/app-icon/[variant]">) {
  const { schoolCode, variant } = await ctx.params;
  if (!(variant in VARIANTS)) return new Response("Not found", { status: 404 });
  const site = await getSite(schoolCode);
  if (!site) return new Response("Not found", { status: 404 });

  const size = VARIANTS[variant as keyof typeof VARIANTS];
  const color = site.settings.primaryColor;
  // Maskable icons need the artwork inside the central ~80% safe zone
  const inner = Math.round(size * (variant === "maskable" ? 0.62 : 0.8));
  let png: Buffer;

  try {
    if (!site.settings.logoKey) throw new Error("no logo");
    const logo = await getObject(schoolKeyPrefix(site.school.id) + site.settings.logoKey);
    const art = await sharp(logo.body).resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
    png = await sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
      .composite([{ input: art, gravity: "center" }])
      .png()
      .toBuffer();
  } catch {
    const fg = contrastText(color);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <rect width="100%" height="100%" fill="${color}"/>
      <text x="50%" y="54%" font-family="Noto Sans Thai, Leelawadee UI, Tahoma, sans-serif" font-weight="700"
        font-size="${Math.round(inner * 0.62)}" fill="${fg}" text-anchor="middle" dominant-baseline="middle">${initialOf(site.school.name)}</text>
    </svg>`;
    png = await sharp(Buffer.from(svg)).png().toBuffer();
  }

  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
  });
}
