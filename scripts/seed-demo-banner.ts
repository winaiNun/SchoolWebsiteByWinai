// Demo banner content for the fictional test school 1000000001:
//   npx tsx scripts/seed-demo-banner.ts [path/to/logo.png]
// - optional logo (transparent PNG kept, 512×512 like the upload pipeline's "logo" preset)
// - replaces the school's slideshows with one demo slideshow of 3 generated (illustrated, not
//   photographic) slides: a picture with an internal link, an animated picture, a picture with an
//   external link — and places it under the home banner. A video slide is added through the UI.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { createS3Client } from "../src/lib/s3";

const SCHOOL_CODE = "1000000001";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL! }) });
const s3 = createS3Client();
const Bucket = process.env.S3_BUCKET!;
const W = 1920;
const H = 1080;

async function put(prefix: string, rel: string, body: Buffer, type: string) {
  await s3.send(new PutObjectCommand({ Bucket, Key: prefix + rel, Body: body, ContentType: type }));
  return rel;
}
async function del(prefix: string, rel: string | null) {
  if (rel) await s3.send(new DeleteObjectCommand({ Bucket, Key: prefix + rel })).catch(() => {});
}

const bubbles = (seed: number, n: number, color: string) =>
  Array.from({ length: n }, (_, i) => {
    const r = (Math.sin(seed * 97 + i * 13.7) + 1) / 2;
    const x = Math.round(((Math.sin(seed + i * 2.3) + 1) / 2) * W);
    const y = Math.round(((Math.cos(seed * 3 + i * 1.7) + 1) / 2) * H);
    return `<circle cx="${x}" cy="${y}" r="${Math.round(30 + r * 140)}" fill="${color}" opacity="${(0.06 + r * 0.12).toFixed(2)}"/>`;
  }).join("");

function frame(c1: string, c2: string, art: string, seed = 1) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>${bubbles(seed, 26, "#fff")}${art}</svg>`;
}

// 1) Sports day: flags + trophy (right side, so the caption on the left stays readable)
const sports = frame(
  "#1e3a8a",
  "#7c3aed",
  `<g transform="translate(1180,170)">
     <rect x="160" y="420" width="260" height="60" rx="10" fill="#fde68a"/>
     <rect x="215" y="330" width="150" height="100" rx="8" fill="#fbbf24"/>
     <path d="M120 60 h340 v80 c0 140 -90 210 -170 210 s-170 -70 -170 -210z" fill="#facc15" stroke="#fff7" stroke-width="8"/>
     <circle cx="290" cy="170" r="60" fill="#fff" opacity="0.35"/>
     <text x="290" y="200" font-family="Leelawadee UI" font-size="90" font-weight="700" fill="#92400e" text-anchor="middle">1</text>
   </g>
   ${["#ef4444", "#22c55e", "#3b82f6", "#eab308"].map((c, i) => `<g transform="translate(${1080 + i * 150},${740 - (i % 2) * 40})"><rect x="0" y="0" width="10" height="220" fill="#e5e7eb"/><path d="M10 0 h120 l-30 45 l30 45 h-120z" fill="${c}"/></g>`).join("")}`,
  2,
);

// 2) Admission (animated): twinkling stars + an open door, 12 frames
const admissionFrames = Array.from({ length: 12 }, (_, f) =>
  frame(
    "#065f46",
    "#0ea5e9",
    `<g transform="translate(1250,250)">
       <rect x="0" y="0" width="420" height="600" rx="20" fill="#ecfeff" opacity="0.95"/>
       <rect x="40" y="40" width="340" height="560" rx="10" fill="#0e7490"/>
       <path d="M40 40 L${300 - f * 6} ${90 + f * 2} L${300 - f * 6} ${560 - f * 2} L40 600z" fill="#22d3ee" opacity="0.9"/>
       <circle cx="${260 - f * 5}" cy="330" r="14" fill="#fde047"/>
     </g>
     ${Array.from({ length: 9 }, (_, i) => {
       const x = 1050 + ((i * 173) % 820);
       const y = 120 + ((i * 251) % 760);
       const s = 0.5 + 0.5 * Math.abs(Math.sin((f + i * 2) * 0.52));
       return `<path transform="translate(${x},${y}) scale(${s.toFixed(2)})" d="M0 -40 L10 -10 L40 0 L10 10 L0 40 L-10 10 L-40 0 L-10 -10z" fill="#fde047"/>`;
     }).join("")}`,
    3,
  ),
);

// 3) Ministry/area news (external link): documents + globe
const office = frame(
  "#9a3412",
  "#f59e0b",
  `<g transform="translate(1180,220)">
     <rect x="60" y="40" width="360" height="460" rx="18" fill="#fff" opacity="0.95" transform="rotate(-6 240 270)"/>
     <rect x="120" y="80" width="360" height="460" rx="18" fill="#fffbeb"/>
     ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="160" y="${150 + i * 55}" width="${i % 2 ? 220 : 280}" height="18" rx="9" fill="#fdba74"/>`).join("")}
     <circle cx="470" cy="520" r="110" fill="#1d4ed8" stroke="#fff" stroke-width="10"/>
     <path d="M360 520 h220 M470 410 v220 M400 450 c40 40 100 40 140 0 M400 590 c40 -40 100 -40 140 0" stroke="#bfdbfe" stroke-width="8" fill="none"/>
   </g>`,
  4,
);

async function svgToWebp(svg: string) {
  return sharp(Buffer.from(svg)).webp({ quality: 82 }).toBuffer();
}

async function main() {
  const school = await prisma.school.findUnique({ where: { code: SCHOOL_CODE } });
  if (!school) throw new Error(`school ${SCHOOL_CODE} not found`);
  const prefix = `schools/${school.id}/`;
  const settings = await prisma.schoolSettings.findUnique({ where: { schoolId: school.id } });

  // Logo (optional): same processing as the "logo" preset — square, transparent padding, PNG
  const logoPath = process.argv[2];
  if (logoPath) {
    const png = await sharp(readFileSync(logoPath))
      .resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9 })
      .toBuffer();
    const key = await put(prefix, `branding/${randomUUID()}.png`, png, "image/png");
    await prisma.schoolSettings.update({ where: { schoolId: school.id }, data: { logoKey: key } });
    await del(prefix, settings?.logoKey ?? null);
    console.log("logo set:", key);
  }

  // Replace the school's slideshows (and their files)
  const old = await prisma.slide.findMany({ where: { schoolId: school.id } });
  for (const s of old) {
    await del(prefix, s.imageKey);
    await del(prefix, s.mobileImageKey);
    await del(prefix, s.videoKey);
  }
  await prisma.slideshow.deleteMany({ where: { schoolId: school.id } });

  const latest = await prisma.post.findFirst({ where: { schoolId: school.id, status: "PUBLISHED" }, orderBy: { publishedAt: "desc" }, select: { id: true } });
  const show = await prisma.slideshow.create({ data: { schoolId: school.id, name: "แบนเนอร์หน้าแรก", aspect: "16/9", intervalSec: 5 } });

  const sportsKey = await put(prefix, `slides/${randomUUID()}.webp`, await svgToWebp(sports), "image/webp");
  const animated = await sharp(await Promise.all(admissionFrames.map((f) => sharp(Buffer.from(f)).png().toBuffer())), { join: { animated: true } })
    .webp({ quality: 72, loop: 0, delay: Array(admissionFrames.length).fill(120) })
    .toBuffer();
  const admissionKey = await put(prefix, `slides/${randomUUID()}.webp`, animated, "image/webp");
  const officeKey = await put(prefix, `slides/${randomUUID()}.webp`, await svgToWebp(office), "image/webp");

  await prisma.slide.createMany({
    data: [
      {
        schoolId: school.id,
        slideshowId: show.id,
        imageKey: sportsKey,
        focusX: 75,
        focusY: 50,
        title: "กีฬาสีประจำปี 2569",
        caption: "ขอเชิญผู้ปกครองร่วมเชียร์ 15–16 ธันวาคม ณ สนามโรงเรียน",
        linkUrl: latest ? `/${SCHOOL_CODE}/news/${latest.id}` : `/${SCHOOL_CODE}/news`,
        buttonText: "อ่านข่าว",
        sortOrder: 0,
      },
      {
        schoolId: school.id,
        slideshowId: show.id,
        imageKey: admissionKey,
        focusX: 75,
        focusY: 50,
        title: "เปิดรับสมัครนักเรียน ปีการศึกษา 2570",
        caption: "ภาพเคลื่อนไหว (GIF → WebP) ตัวอย่าง",
        linkUrl: `/${SCHOOL_CODE}/news`,
        buttonText: "ดูรายละเอียด",
        sortOrder: 1,
      },
      {
        schoolId: school.id,
        slideshowId: show.id,
        imageKey: officeKey,
        focusX: 75,
        focusY: 50,
        title: "ข่าวสารจาก สพฐ.",
        caption: "ลิงก์ภายนอก เปิดในแท็บใหม่",
        linkUrl: "https://www.obec.go.th",
        linkNewTab: true,
        buttonText: "ไปที่เว็บไซต์ สพฐ.",
        sortOrder: 2,
      },
    ],
  });

  // Home: banner, then this slideshow (both full width); other pages: their own content only
  const ps = (settings?.pageSections ?? {}) as Record<string, { type: string }[]>;
  const homeRest = (ps.home ?? []).filter((s) => s.type !== "hero" && s.type !== "slideshow");
  const home = [
    { id: "hero", type: "hero", enabled: true, fullBleed: true },
    { id: "s-demo", type: "slideshow", enabled: true, fullBleed: true, slideshowId: show.id },
    ...(homeRest.length
      ? homeRest
      : [
          { id: "news", type: "news", enabled: true },
          { id: "gallery", type: "gallery", enabled: true },
          { id: "about", type: "about", enabled: true },
          { id: "contact", type: "contact", enabled: true },
        ]),
  ];
  const pageSections = { ...ps, home, news: [{ id: "main", type: "main", enabled: true }] };
  await prisma.schoolSettings.update({ where: { schoolId: school.id }, data: { pageSections } });
  console.log(`slideshow ${show.id} with 3 slides placed under the home banner`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
