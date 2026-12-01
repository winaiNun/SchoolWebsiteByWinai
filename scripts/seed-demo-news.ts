// Demo content for the fictional test school 1000000001: npm run db:seed:news
// 8 published news posts with generated (illustrated, not photographic) cover cards.
// Safe to re-run: posts whose title already exists are skipped.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { createS3Client } from "../src/lib/s3";

const SCHOOL_CODE = "1000000001";

// Owner connection (bypasses RLS) — local development only
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL! }),
});
const s3 = createS3Client();

type Demo = {
  title: string;
  body: string;
  date: string; // ISO, Asia/Bangkok morning
  tag: string;
  lines: [string, string?]; // headline on the card (Thai has no spaces, so lines are set by hand)
  palette: [string, string, string]; // gradient start, end, accent
  motif: "stars" | "people" | "medal" | "lantern" | "cross" | "bus" | "tooth" | "flags";
  author: "admin" | "teacher1";
};

const POSTS: Demo[] = [
  {
    title: "เปิดรับสมัครนักเรียนใหม่ ปีการศึกษา 2570",
    tag: "ประกาศ",
    lines: ["รับสมัครนักเรียนใหม่", "ปีการศึกษา 2570"],
    palette: ["#1d4ed8", "#38bdf8", "#fde047"],
    motif: "stars",
    date: "2026-11-28T09:00:00+07:00",
    author: "admin",
    body: `โรงเรียนตัวอย่าง (ทดสอบ) เปิดรับสมัครนักเรียนใหม่ ปีการศึกษา 2570 ระดับชั้นอนุบาล 2 และประถมศึกษาปีที่ 1

กำหนดการรับสมัคร: วันที่ 5–16 มกราคม 2570 เวลา 08.30–16.00 น. ณ ห้องธุรการ

เอกสารประกอบการสมัคร
- สำเนาสูติบัตร
- สำเนาทะเบียนบ้านของนักเรียนและผู้ปกครอง
- รูปถ่ายขนาด 1 นิ้ว จำนวน 2 รูป

สอบถามเพิ่มเติมได้ที่ห้องธุรการ ในวันและเวลาราชการ`,
  },
  {
    title: "ประชุมผู้ปกครองนักเรียน ภาคเรียนที่ 2/2569",
    tag: "ประชุม",
    lines: ["ประชุมผู้ปกครองนักเรียน", "ภาคเรียนที่ 2/2569"],
    palette: ["#047857", "#34d399", "#fef08a"],
    motif: "people",
    date: "2026-11-21T10:00:00+07:00",
    author: "admin",
    body: `โรงเรียนจัดประชุมผู้ปกครองนักเรียนประจำภาคเรียนที่ 2 ปีการศึกษา 2569 โดยมีผู้ปกครองเข้าร่วมกว่า 300 คน

ผู้อำนวยการโรงเรียนชี้แจงแนวทางการจัดการเรียนการสอน การดูแลความปลอดภัยของนักเรียน และปฏิทินกิจกรรมตลอดภาคเรียน

หลังการประชุมใหญ่ ผู้ปกครองได้พบครูประจำชั้นเพื่อรับทราบผลการเรียนและพัฒนาการของนักเรียนเป็นรายบุคคล โรงเรียนขอขอบคุณผู้ปกครองทุกท่านที่สละเวลามาร่วมประชุม`,
  },
  {
    title: "นักเรียนคว้าเหรียญทองการแข่งขันคัดลายมือภาษาไทย ระดับเขตพื้นที่",
    tag: "ผลงานนักเรียน",
    lines: ["เหรียญทองคัดลายมือ", "ระดับเขตพื้นที่"],
    palette: ["#b45309", "#f59e0b", "#fff7ed"],
    motif: "medal",
    date: "2026-11-14T13:00:00+07:00",
    author: "teacher1",
    body: `ขอแสดงความยินดีกับ เด็กหญิงตัวอย่าง ใจงาม นักเรียนชั้นประถมศึกษาปีที่ 5 ที่ได้รับรางวัลเหรียญทอง การแข่งขันคัดลายมือภาษาไทย ระดับชั้น ป.4–6 ในการแข่งขันระดับเขตพื้นที่การศึกษา

ผลงานนี้เกิดจากความตั้งใจฝึกซ้อมอย่างสม่ำเสมอ และการดูแลของครูผู้ฝึกสอนกลุ่มสาระการเรียนรู้ภาษาไทย

นักเรียนจะเป็นตัวแทนเขตพื้นที่เข้าร่วมการแข่งขันในระดับภาคต่อไป`,
  },
  {
    title: "สืบสานประเพณีลอยกระทง ประจำปี 2569",
    tag: "กิจกรรม",
    lines: ["สืบสานประเพณี", "ลอยกระทง 2569"],
    palette: ["#312e81", "#7c3aed", "#fcd34d"],
    motif: "lantern",
    date: "2026-11-24T15:00:00+07:00",
    author: "teacher1",
    body: `นักเรียนทุกระดับชั้นร่วมกิจกรรมสืบสานประเพณีลอยกระทง โดยเรียนรู้การประดิษฐ์กระทงจากใบตองและวัสดุธรรมชาติที่ย่อยสลายได้

ภายในงานมีการประกวดกระทงสวยงาม การแสดงรำวงลอยกระทงของนักเรียนชั้นประถมศึกษา และการเล่านิทานเกี่ยวกับที่มาของประเพณี

กิจกรรมนี้ช่วยปลูกฝังให้นักเรียนรักษ์วัฒนธรรมไทยและใส่ใจสิ่งแวดล้อมไปพร้อมกัน`,
  },
  {
    title: "อบรมการปฐมพยาบาลเบื้องต้นสำหรับนักเรียนแกนนำ",
    tag: "อบรม",
    lines: ["อบรมปฐมพยาบาลเบื้องต้น", "นักเรียนแกนนำ"],
    palette: ["#be123c", "#fb7185", "#ffffff"],
    motif: "cross",
    date: "2026-11-07T09:30:00+07:00",
    author: "admin",
    body: `โรงเรียนร่วมกับโรงพยาบาลส่งเสริมสุขภาพตำบลในพื้นที่ จัดอบรมการปฐมพยาบาลเบื้องต้นให้นักเรียนแกนนำชั้น ป.5–6 จำนวน 40 คน

เนื้อหาการอบรมประกอบด้วยการทำแผล การห้ามเลือด การดูแลผู้ที่เป็นลม และการขอความช่วยเหลือผ่านสายด่วน 1669

นักเรียนแกนนำจะช่วยดูแลเพื่อนในห้องพยาบาลของโรงเรียนร่วมกับครูอนามัย`,
  },
  {
    title: "ทัศนศึกษาแหล่งเรียนรู้วิทยาศาสตร์ ชั้นประถมศึกษาปีที่ 4–6",
    tag: "ทัศนศึกษา",
    lines: ["ทัศนศึกษาแหล่งเรียนรู้", "วิทยาศาสตร์ ป.4–6"],
    palette: ["#0e7490", "#22d3ee", "#fef9c3"],
    motif: "bus",
    date: "2026-10-30T08:00:00+07:00",
    author: "teacher1",
    body: `นักเรียนชั้นประถมศึกษาปีที่ 4–6 เดินทางไปทัศนศึกษาที่ศูนย์วิทยาศาสตร์เพื่อการศึกษา เพื่อเรียนรู้นอกห้องเรียนผ่านนิทรรศการและการทดลองจริง

นักเรียนได้ชมการแสดงท้องฟ้าจำลอง ทดลองเรื่องแสงและเสียง และร่วมกิจกรรมฐานการเรียนรู้กับวิทยากร

เมื่อกลับมา นักเรียนแต่ละกลุ่มจะนำเสนอสิ่งที่ได้เรียนรู้ในคาบวิทยาศาสตร์`,
  },
  {
    title: "ตรวจสุขภาพช่องปากและเคลือบฟลูออไรด์ นักเรียนชั้น ป.1–3",
    tag: "สุขภาพ",
    lines: ["ตรวจสุขภาพช่องปาก", "นักเรียน ป.1–3"],
    palette: ["#0369a1", "#7dd3fc", "#ffffff"],
    motif: "tooth",
    date: "2026-10-22T10:30:00+07:00",
    author: "admin",
    body: `ทีมทันตบุคลากรจากโรงพยาบาลชุมชนเข้าตรวจสุขภาพช่องปากและเคลือบฟลูออไรด์ให้นักเรียนชั้นประถมศึกษาปีที่ 1–3

นักเรียนได้เรียนรู้วิธีแปรงฟันที่ถูกต้องแบบขยับปัดและได้รับแปรงสีฟันพร้อมยาสีฟันคนละ 1 ชุด

โรงเรียนจะแจ้งผลการตรวจให้ผู้ปกครองทราบผ่านครูประจำชั้น`,
  },
  {
    title: "การแข่งขันกีฬาสีภายใน ประจำปีการศึกษา 2569",
    tag: "กีฬา",
    lines: ["กีฬาสีภายใน", "ประจำปีการศึกษา 2569"],
    palette: ["#c2410c", "#facc15", "#ffffff"],
    motif: "flags",
    date: "2026-11-30T16:00:00+07:00",
    author: "teacher1",
    body: `โรงเรียนจัดการแข่งขันกีฬาสีภายใน 4 สี ได้แก่ สีแดง สีเหลือง สีเขียว และสีฟ้า ตลอด 2 วันที่ผ่านมา

การแข่งขันประกอบด้วยกรีฑา ฟุตบอล วอลเลย์บอล และกีฬาพื้นบ้าน พร้อมขบวนพาเหรดและกองเชียร์ที่สร้างสีสันให้ทั้งงาน

ผลการแข่งขัน สีฟ้าได้คะแนนรวมอันดับ 1 โรงเรียนขอขอบคุณผู้ปกครองและชุมชนที่มาร่วมเชียร์`,
  },
];

// ---------------------------------------------------------------------------
// Cover cards: 1600x900 illustrated SVG -> WebP
// ---------------------------------------------------------------------------

function motifSvg(m: Demo["motif"], accent: string) {
  const c = accent;
  switch (m) {
    case "stars":
      return [[1250, 230, 60], [1420, 380, 34], [1180, 470, 26], [1400, 160, 22]]
        .map(([x, y, r]) => star(x, y, r, c))
        .join("");
    case "people":
      return [1150, 1290, 1430]
        .map((x, i) => `<circle cx="${x}" cy="${330 - (i % 2) * 30}" r="58" fill="${c}"/><rect x="${x - 80}" y="${400 - (i % 2) * 30}" width="160" height="200" rx="80" fill="${c}" opacity=".85"/>`)
        .join("");
    case "medal":
      return `<path d="M1220 120 L1300 330 L1380 120" stroke="#ffffff" stroke-width="44" fill="none" opacity=".7"/>
        <circle cx="1300" cy="430" r="150" fill="${c}"/><circle cx="1300" cy="430" r="110" fill="none" stroke="#b45309" stroke-width="10"/>
        ${star(1300, 430, 62, "#b45309")}`;
    case "lantern":
      return `<circle cx="1360" cy="210" r="90" fill="${c}" opacity=".95"/>
        <path d="M1130 560 Q1300 420 1470 560 Z" fill="#22c55e"/><path d="M1170 560 L1430 560 L1390 610 L1210 610 Z" fill="#a3e635"/>
        <rect x="1292" y="430" width="16" height="70" fill="${c}"/><ellipse cx="1300" cy="425" rx="14" ry="22" fill="#fb923c"/>
        ${[0, 1, 2].map((i) => `<path d="M${1060 + i * 60} ${680 + i * 25} q60 -20 120 0 t120 0" stroke="#ffffff" stroke-width="6" fill="none" opacity=".35"/>`).join("")}`;
    case "cross":
      return `<rect x="1150" y="180" width="300" height="300" rx="60" fill="${c}"/>
        <rect x="1265" y="225" width="70" height="210" rx="12" fill="#be123c"/><rect x="1195" y="295" width="210" height="70" rx="12" fill="#be123c"/>`;
    case "bus":
      return `<rect x="1080" y="270" width="440" height="230" rx="40" fill="${c}"/>
        ${[0, 1, 2, 3].map((i) => `<rect x="${1110 + i * 100}" y="300" width="80" height="80" rx="12" fill="#0e7490" opacity=".8"/>`).join("")}
        <circle cx="1170" cy="510" r="44" fill="#1f2937"/><circle cx="1430" cy="510" r="44" fill="#1f2937"/>
        <circle cx="1170" cy="510" r="18" fill="#e5e7eb"/><circle cx="1430" cy="510" r="18" fill="#e5e7eb"/>`;
    case "tooth":
      return `<path d="M1300 200 C1210 150 1130 200 1140 300 C1150 400 1190 430 1200 560 C1210 640 1270 640 1280 560 L1300 470 L1320 560 C1330 640 1390 640 1400 560 C1410 430 1450 400 1460 300 C1470 200 1390 150 1300 200 Z" fill="${c}"/>
        ${star(1450, 190, 30, "#fde047")}${star(1130, 520, 20, "#fde047")}`;
    case "flags":
      return ["#ef4444", "#facc15", "#22c55e", "#3b82f6"]
        .map((f, i) => `<rect x="${1110 + i * 105}" y="${170 + (i % 2) * 40}" width="10" height="360" fill="#ffffff" opacity=".8"/><path d="M${1120 + i * 105} ${170 + (i % 2) * 40} h90 l-25 45 l25 45 h-90 z" fill="${f}"/>`)
        .join("");
  }
}

function star(cx: number, cy: number, r: number, fill: string) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${fill}"/>`;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

async function coverCard(p: Demo, schoolName: string) {
  const [a, b, accent] = p.palette;
  const font = "Noto Sans Thai, Leelawadee UI, Tahoma, sans-serif";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect width="1600" height="900" fill="url(#g)"/>
    <circle cx="1500" cy="820" r="320" fill="#ffffff" opacity=".08"/><circle cx="80" cy="60" r="220" fill="#ffffff" opacity=".07"/>
    ${motifSvg(p.motif, accent)}
    <rect x="96" y="150" rx="30" width="${80 + p.tag.length * 25}" height="64" fill="#ffffff" opacity=".95"/>
    <text x="${136}" y="194" font-family="${font}" font-size="36" font-weight="700" fill="${a}">${esc(p.tag)}</text>
    <text x="96" y="400" font-family="${font}" font-size="88" font-weight="700" fill="#ffffff">${esc(p.lines[0])}</text>
    ${p.lines[1] ? `<text x="96" y="510" font-family="${font}" font-size="72" font-weight="700" fill="#ffffff" opacity=".92">${esc(p.lines[1])}</text>` : ""}
    <rect x="96" y="740" width="90" height="8" rx="4" fill="${accent}"/>
    <text x="96" y="810" font-family="${font}" font-size="36" fill="#ffffff" opacity=".9">${esc(schoolName)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 84 }).toBuffer();
}

async function main() {
  const school = await prisma.school.findUniqueOrThrow({ where: { code: SCHOOL_CODE } });

  // `--preview <dir>`: only render the cards to files, touch nothing else
  const previewDir = process.argv[process.argv.indexOf("--preview") + 1];
  if (process.argv.includes("--preview") && previewDir) {
    const { mkdir, writeFile } = await import("node:fs/promises");
    await mkdir(previewDir, { recursive: true });
    for (const [i, p] of POSTS.entries()) await writeFile(`${previewDir}/card-${i + 1}.webp`, await coverCard(p, school.name));
    console.log(`wrote ${POSTS.length} cards to ${previewDir}`);
    return;
  }

  const authors = Object.fromEntries(
    await Promise.all(
      (["admin", "teacher1"] as const).map(async (u) => {
        const user = await prisma.user.findUnique({ where: { username: `${SCHOOL_CODE}_${u}` } });
        return [u, user?.id] as const;
      }),
    ),
  );
  const fallbackAuthor = authors.admin;
  if (!fallbackAuthor) throw new Error("Run `npm run db:seed` first (school admin missing)");

  let created = 0;
  for (const p of POSTS) {
    if (await prisma.post.findFirst({ where: { schoolId: school.id, title: p.title } })) continue;
    const coverKey = `posts/${randomUUID()}.webp`;
    const img = await coverCard(p, school.name);
    await s3.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: `schools/${school.id}/${coverKey}`, Body: img, ContentType: "image/webp" }));
    await prisma.post.create({
      data: {
        schoolId: school.id,
        authorId: authors[p.author] ?? fallbackAuthor,
        title: p.title,
        body: p.body,
        coverKey,
        status: "PUBLISHED",
        publishedAt: new Date(p.date),
      },
    });
    created++;
  }
  console.log(`demo news: ${created} created, ${POSTS.length - created} already existed`);
}

main().finally(() => prisma.$disconnect());
