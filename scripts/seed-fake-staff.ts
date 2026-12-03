// FAKE staff for the fictional test school 1000000001: npm run db:seed:staff [-- --reset]
// 50 active people covering the whole structure (ผอ. รอง ผู้ช่วย หัวหน้ากลุ่ม ครู สนับสนุน) + 3 pending registrations.
// Names are random combinations, portraits are generated drawings (not photos). Local development only.
// Without --reset it stops if the school already has org units.
import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import sharp from "sharp";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Leadership, type OrgUnitKind, type UnitRole } from "../src/generated/prisma/client";
import { createS3Client } from "../src/lib/s3";
import { createCredentialUser, schoolUsername } from "../src/core/auth/users";
import { DEFAULT_CHART } from "../src/core/staff/meta";

const SCHOOL_CODE = "1000000001";
const reset = process.argv.includes("--reset");

// Owner connection (bypasses RLS) — local development only
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL! }) });
const s3 = createS3Client();

/* ---------- deterministic random ---------- */
let seed = 20261204;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];

const MALE = ["สมชาย", "ประเสริฐ", "วิชัย", "ธนากร", "อนุชา", "สุรเชษฐ์", "กิตติพงษ์", "ณัฐวุฒิ", "พงศกร", "ศักดิ์ชัย", "เอกชัย", "ชยพล", "ภานุวัฒน์", "วรวุฒิ", "อภิชาติ", "ธีรพงษ์", "ปิยะ", "สุทธิพงษ์"];
const FEMALE = ["สุภาพร", "วิไลวรรณ", "นันทนา", "กัญญารัตน์", "ศิริพร", "พรทิพย์", "จันทร์เพ็ญ", "อรุณี", "ปวีณา", "ธิดารัตน์", "รัตนาภรณ์", "มาลัย", "สุนิสา", "อัมพร", "เบญจวรรณ", "ณัฐธิดา", "ชลธิชา", "ปริญญา", "กาญจนา", "วาสนา"];
const LAST = ["ใจดี", "ศรีสุข", "บุญมา", "แก้วประเสริฐ", "ทองคำ", "สายสุวรรณ", "พรหมมา", "จันทร์หอม", "วงศ์ใหญ่", "ศรีวิไล", "มณีรัตน์", "รุ่งเรือง", "สมบูรณ์ชัย", "เพชรรัตน์", "อินทร์แก้ว", "พิมพ์ทอง", "ชัยมงคล", "บัวขาว", "คำแสน", "นาคสวัสดิ์", "ดวงดี", "สุขเจริญ", "ปัญญาดี", "ภูมิพัฒน์"];

type P = {
  male: boolean;
  position: string;
  standing?: string;
  leadership?: Leadership;
  title?: string;
  major?: string;
  education?: string;
  units: [string, UnitRole][];
  account?: string; // link to an existing local user id (e.g. teacher1)
};

const usedNames = new Set<string>();
function person(male: boolean) {
  for (;;) {
    const first = pick(male ? MALE : FEMALE);
    const last = pick(LAST);
    if (usedNames.has(first + last)) continue;
    usedNames.add(first + last);
    const prefix = male ? "นาย" : rnd() < 0.55 ? "นาง" : "นางสาว";
    return { prefix, firstName: first, lastName: last };
  }
}

/* ---------- units ---------- */
const UNITS: { key: string; name: string; kind: OrgUnitKind; description?: string }[] = [
  { key: "acad", name: "กลุ่มบริหารวิชาการ", kind: "ADMIN", description: "หลักสูตร การวัดผล ทะเบียน และพัฒนาคุณภาพการศึกษา" },
  { key: "budget", name: "กลุ่มบริหารงบประมาณ", kind: "ADMIN", description: "แผนงาน การเงิน บัญชี และพัสดุ" },
  { key: "hr", name: "กลุ่มบริหารงานบุคคล", kind: "ADMIN", description: "บุคลากร วินัย และกิจการนักเรียน" },
  { key: "general", name: "กลุ่มบริหารทั่วไป", kind: "ADMIN", description: "อาคารสถานที่ สารสนเทศ ประชาสัมพันธ์ และชุมชนสัมพันธ์" },
  { key: "thai", name: "กลุ่มสาระการเรียนรู้ภาษาไทย", kind: "SUBJECT" },
  { key: "math", name: "กลุ่มสาระการเรียนรู้คณิตศาสตร์", kind: "SUBJECT" },
  { key: "sci", name: "กลุ่มสาระการเรียนรู้วิทยาศาสตร์และเทคโนโลยี", kind: "SUBJECT" },
  { key: "social", name: "กลุ่มสาระการเรียนรู้สังคมศึกษา ศาสนา และวัฒนธรรม", kind: "SUBJECT" },
  { key: "health", name: "กลุ่มสาระการเรียนรู้สุขศึกษาและพลศึกษา", kind: "SUBJECT" },
  { key: "art", name: "กลุ่มสาระการเรียนรู้ศิลปะ", kind: "SUBJECT" },
  { key: "career", name: "กลุ่มสาระการเรียนรู้การงานอาชีพ", kind: "SUBJECT" },
  { key: "lang", name: "กลุ่มสาระการเรียนรู้ภาษาต่างประเทศ", kind: "SUBJECT" },
  { key: "support", name: "งานธุรการและบริการ", kind: "SUPPORT", description: "ธุรการ การเงิน อาคารสถานที่" },
];
const MAJOR: Record<string, string[]> = {
  thai: ["ภาษาไทย"],
  math: ["คณิตศาสตร์"],
  sci: ["วิทยาศาสตร์ทั่วไป", "ฟิสิกส์", "เคมี", "ชีววิทยา", "คอมพิวเตอร์"],
  social: ["สังคมศึกษา", "ประวัติศาสตร์"],
  health: ["พลศึกษา", "สุขศึกษา"],
  art: ["ดนตรี", "ทัศนศิลป์", "นาฏศิลป์"],
  career: ["เกษตรกรรม", "คหกรรม", "อุตสาหกรรมศิลป์"],
  lang: ["ภาษาอังกฤษ", "ภาษาจีน"],
};
const DEGREE: Record<string, string> = { ภาษาไทย: "ค.บ. ภาษาไทย", คณิตศาสตร์: "ค.บ. คณิตศาสตร์", ภาษาอังกฤษ: "ศศ.บ. ภาษาอังกฤษ", คอมพิวเตอร์: "วท.บ. วิทยาการคอมพิวเตอร์" };
const degreeOf = (m: string) => DEGREE[m] ?? `ค.บ. ${m}`;
const ADMIN_KEYS = ["acad", "budget", "hr", "general"];

/* ---------- people ---------- */
const people: P[] = [
  { male: true, position: "ผู้อำนวยการโรงเรียน", standing: "ชำนาญการพิเศษ", leadership: "DIRECTOR", education: "ศษ.ม. การบริหารการศึกษา", units: [] },
  { male: false, position: "รองผู้อำนวยการโรงเรียน", standing: "ชำนาญการพิเศษ", leadership: "DEPUTY", title: "รองผู้อำนวยการกลุ่มบริหารวิชาการ", education: "ค.ม. การบริหารการศึกษา", units: [["acad", "MEMBER"]] },
  { male: true, position: "รองผู้อำนวยการโรงเรียน", standing: "ชำนาญการ", leadership: "DEPUTY", title: "รองผู้อำนวยการกลุ่มบริหารงานบุคคลและทั่วไป", education: "ศษ.ม. การบริหารการศึกษา", units: [["hr", "MEMBER"], ["general", "MEMBER"]] },
  { male: false, position: "ครู", standing: "ชำนาญการพิเศษ", leadership: "ASSISTANT", title: "ผู้ช่วยผู้อำนวยการกลุ่มบริหารงบประมาณ", major: "คณิตศาสตร์", units: [["budget", "DEPUTY"], ["math", "MEMBER"]] },
  { male: true, position: "ครู", standing: "ชำนาญการพิเศษ", leadership: "ASSISTANT", title: "ผู้ช่วยผู้อำนวยการฝ่ายกิจการนักเรียน", major: "พลศึกษา", units: [["hr", "DEPUTY"], ["health", "MEMBER"]] },
  { male: false, position: "ครู", standing: "ชำนาญการ", leadership: "ASSISTANT", title: "ผู้ช่วยผู้อำนวยการกลุ่มบริหารทั่วไป", major: "สังคมศึกษา", units: [["general", "DEPUTY"], ["social", "MEMBER"]] },
];
// heads of the 4 admin groups
for (const k of ADMIN_KEYS) {
  const subj = pick(Object.keys(MAJOR));
  people.push({ male: rnd() < 0.45, position: "ครู", standing: "ชำนาญการพิเศษ", major: pick(MAJOR[subj]), units: [[k, "HEAD"], [subj, "MEMBER"]] });
}
// subject groups: a head + members (27 members in all)
const SIZES: Record<string, number> = { thai: 3, math: 4, sci: 5, social: 3, health: 3, art: 3, career: 2, lang: 4 };
for (const [k, n] of Object.entries(SIZES)) {
  people.push({ male: rnd() < 0.4, position: "ครู", standing: pick(["ชำนาญการพิเศษ", "ชำนาญการ"]), major: pick(MAJOR[k]), units: [[k, "HEAD"], [pick(ADMIN_KEYS), "MEMBER"]] });
  for (let i = 0; i < n; i++) {
    const r = rnd();
    const position = r < 0.55 ? "ครู" : r < 0.75 ? "ครูผู้ช่วย" : r < 0.88 ? "พนักงานราชการ (ครู)" : "ครูอัตราจ้าง";
    people.push({
      male: rnd() < 0.38,
      position,
      standing: position === "ครู" ? pick(["ชำนาญการ", "ชำนาญการ", "ชำนาญการพิเศษ", ""]) || undefined : undefined,
      major: pick(MAJOR[k]),
      units: [[k, i === 0 && n >= 4 ? "DEPUTY" : "MEMBER"], [pick(ADMIN_KEYS), "MEMBER"]],
    });
  }
}
// support staff
people.push({ male: false, position: "เจ้าหน้าที่ธุรการ", education: "บธ.บ. การจัดการ", units: [["support", "HEAD"], ["general", "MEMBER"]] });
people.push({ male: false, position: "เจ้าหน้าที่การเงิน", education: "บช.บ. การบัญชี", units: [["support", "MEMBER"], ["budget", "MEMBER"]] });
people.push({ male: true, position: "ลูกจ้างประจำ", units: [["support", "MEMBER"]] });
people.push({ male: true, position: "นักการภารโรง", units: [["support", "MEMBER"]] });
people.push({ male: false, position: "แม่บ้าน", units: [["support", "MEMBER"]] });
for (const p of people) if (p.major && !p.education) p.education = degreeOf(p.major);

/* ---------- drawn portrait (not a photo) ---------- */
const SKIN = ["#f1c9a5", "#e0ac84", "#c98e66", "#f5d6bc"];
const HAIR = ["#1f1a17", "#2b211c", "#3b2a20", "#151515"];
const SHIRT_MALE = ["#b59a6a", "#f8fafc", "#a8865a", "#1e3a8a", "#f8fafc"];
const SHIRT_FEMALE = ["#b59a6a", "#f8fafc", "#a8865a", "#9d174d", "#0f766e"];
const BG = [["#dbeafe", "#93c5fd"], ["#dcfce7", "#86efac"], ["#fef3c7", "#fcd34d"], ["#fce7f3", "#f9a8d4"], ["#e0e7ff", "#a5b4fc"], ["#ccfbf1", "#5eead4"]];

function portrait(male: boolean) {
  const skin = pick(SKIN);
  const hair = pick(HAIR);
  const shirt = pick(male ? SHIRT_MALE : SHIRT_FEMALE);
  const [b1, b2] = pick(BG);
  const glasses = rnd() < 0.25;
  const longHair = !male && rnd() < 0.6;
  const back = longHair ? `<path d="M88 150 Q80 260 96 300 L204 300 Q220 260 212 150 Z" fill="${hair}"/>` : "";
  const top = male
    ? `<path d="M94 150 Q96 88 150 86 Q206 88 206 150 Q200 118 150 116 Q104 116 94 150 Z" fill="${hair}"/>`
    : longHair
      ? `<path d="M92 160 Q90 86 150 84 Q212 86 208 160 Q196 112 150 112 Q108 112 92 160 Z" fill="${hair}"/>`
      : `<circle cx="150" cy="84" r="26" fill="${hair}"/><path d="M94 152 Q94 92 150 90 Q206 92 206 152 Q198 118 150 116 Q104 118 94 152 Z" fill="${hair}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></linearGradient></defs>
  <rect width="300" height="400" fill="url(#g)"/>
  ${back}
  <path d="M40 400 Q44 300 150 286 Q256 300 260 400 Z" fill="${shirt}"/>
  <path d="M122 290 L150 330 L178 290 Z" fill="${shirt === "#f8fafc" ? "#e2e8f0" : "#ffffff"}" opacity="0.85"/>
  ${shirt === "#f8fafc" ? `<path d="M146 300 L154 300 L158 380 L150 392 L142 380 Z" fill="#1e3a8a"/>` : ""}
  <rect x="130" y="230" width="40" height="64" rx="16" fill="${skin}"/>
  <ellipse cx="150" cy="168" rx="56" ry="68" fill="${skin}"/>
  <ellipse cx="94" cy="172" rx="9" ry="14" fill="${skin}"/><ellipse cx="206" cy="172" rx="9" ry="14" fill="${skin}"/>
  ${top}
  <circle cx="128" cy="170" r="5" fill="#1f2937"/><circle cx="172" cy="170" r="5" fill="#1f2937"/>
  <path d="M118 154 Q128 148 138 154" stroke="${hair}" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M162 154 Q172 148 182 154" stroke="${hair}" stroke-width="4" fill="none" stroke-linecap="round"/>
  ${glasses ? `<g fill="none" stroke="#374151" stroke-width="3"><circle cx="128" cy="170" r="15"/><circle cx="172" cy="170" r="15"/><path d="M143 170 L157 170"/></g>` : ""}
  <path d="M150 178 Q146 192 152 196" stroke="#00000033" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M132 208 Q150 222 168 208" stroke="#9f1239" stroke-width="4" fill="none" stroke-linecap="round"/>
  ${male ? "" : `<circle cx="120" cy="196" r="9" fill="#fb7185" opacity="0.25"/><circle cx="180" cy="196" r="9" fill="#fb7185" opacity="0.25"/>`}
</svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 82 }).toBuffer();
}

async function main() {
  const school = await prisma.school.findUnique({ where: { code: SCHOOL_CODE } });
  if (!school) throw new Error(`school ${SCHOOL_CODE} not found`);
  const schoolId = school.id;

  if (reset) {
    const staff = await prisma.staff.findMany({ where: { schoolId }, select: { personId: true, userId: true, status: true } });
    await prisma.person.deleteMany({ where: { id: { in: staff.map((s) => s.personId) } } });
    // accounts created by earlier runs for pending registrations
    await prisma.user.deleteMany({ where: { username: { startsWith: `${SCHOOL_CODE}_demo.pending` } } });
    await prisma.orgUnit.deleteMany({ where: { schoolId } });
    console.log(`removed ${staff.length} staff and all units`);
  } else if (await prisma.orgUnit.count({ where: { schoolId } })) {
    console.log("school already has org units — run with --reset to rebuild");
    return;
  }

  const unitId = new Map<string, string>();
  for (const [i, u] of UNITS.entries()) {
    const row = await prisma.orgUnit.create({ data: { schoolId, name: u.name, kind: u.kind, description: u.description ?? null, sortOrder: i + 1 } });
    unitId.set(u.key, row.id);
  }

  const teacher1 = await prisma.user.findUnique({ where: { username: schoolUsername(SCHOOL_CODE, "teacher1") }, select: { id: true } });
  const linkTeacherAt = people.findIndex((p) => p.units.some(([k, r]) => k === "sci" && r === "MEMBER"));

  for (const [i, p] of people.entries()) {
    const name = person(p.male);
    const key = `people/${randomUUID()}.webp`;
    await s3.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: `schools/${schoolId}/${key}`, Body: await portrait(p.male), ContentType: "image/webp" }));
    const per = await prisma.person.create({ data: { schoolId, ...name, gender: p.male ? "MALE" : "FEMALE" } });
    const phone = `08${Math.floor(rnd() * 1e8).toString().padStart(8, "0")}`.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3");
    const staff = await prisma.staff.create({
      data: {
        schoolId,
        personId: per.id,
        userId: i === linkTeacherAt && teacher1 ? teacher1.id : null,
        position: p.position,
        standing: p.standing ?? null,
        leadership: p.leadership ?? "NONE",
        leadershipTitle: p.title ?? null,
        major: p.major ?? null,
        education: p.education ?? null,
        phone,
        email: p.leadership ? `demo.staff${i + 1}@school.invalid` : null,
        showContact: Boolean(p.leadership),
        photoKey: key,
        sortOrder: i + 1,
        status: "ACTIVE",
      },
    });
    for (const [k, role] of p.units) {
      await prisma.staffAssignment.create({ data: { schoolId, staffId: staff.id, unitId: unitId.get(k)!, role } });
    }
  }

  // pending self-registrations (accounts with random passwords; no membership until approved)
  for (let i = 1; i <= 3; i++) {
    const male = i === 2;
    const name = person(male);
    const user = await createCredentialUser(prisma, { name: `${name.prefix}${name.firstName} ${name.lastName}`, username: schoolUsername(SCHOOL_CODE, `demo.pending${i}`), password: randomBytes(18).toString("base64url") });
    const per = await prisma.person.create({ data: { schoolId, ...name, gender: male ? "MALE" : "FEMALE" } });
    await prisma.staff.create({ data: { schoolId, personId: per.id, userId: user.id, position: pick(["ครูผู้ช่วย", "ครูอัตราจ้าง", "พนักงานราชการ (ครู)"]), status: "PENDING", registeredAt: new Date(Date.now() - i * 36e5) } });
  }

  const chart = DEFAULT_CHART.map((r) => ({ ...r, enabled: true }));
  await prisma.schoolSettings.upsert({
    where: { schoolId },
    create: { schoolId, staffJoinCode: "DEMO2569", staffJoinApproval: true, orgChart: chart },
    update: { staffJoinCode: "DEMO2569", staffJoinApproval: true, orgChart: chart },
  });
  await prisma.schoolModule.upsert({ where: { schoolId_module: { schoolId, module: "staff" } }, create: { schoolId, module: "staff", enabled: true }, update: { enabled: true } });
  console.log(`seeded ${people.length} active staff + 3 pending, ${UNITS.length} units; join code set; module on`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
