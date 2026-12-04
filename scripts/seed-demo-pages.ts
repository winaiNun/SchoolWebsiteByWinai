// DEMO content pages + a mega menu "ข้อมูลทั่วไป" for the fictional test school 1000000001:
//   npx tsx scripts/seed-demo-pages.ts
// All names, numbers and dates are made up (marked "ตัวอย่าง"). Re-running updates the same pages by address.
// Local development only. After running, open /manage/menu and press save (or publish any page) to refresh the site cache.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { docToText, sanitizeDoc, type DocNode } from "../src/core/content/doc";

const SCHOOL_CODE = "1000000001";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL! }) });

/* ---------- doc helpers ---------- */
const text = (t: string, marks?: DocNode["marks"]): DocNode => ({ type: "text", text: t, ...(marks ? { marks } : {}) });
const b = (t: string) => text(t, [{ type: "bold" }]);
const p = (...parts: (string | DocNode)[]): DocNode => ({ type: "paragraph", content: parts.map((x) => (typeof x === "string" ? text(x) : x)) });
const h = (level: 2 | 3, t: string): DocNode => ({ type: "heading", attrs: { level }, content: [text(t)] });
const ul = (items: string[]): DocNode => ({ type: "bulletList", content: items.map((i) => ({ type: "listItem", content: [p(i)] })) });
const ol = (items: string[]): DocNode => ({ type: "orderedList", content: items.map((i) => ({ type: "listItem", content: [p(i)] })) });
const cols = (layout: string, columns: DocNode[][]): DocNode => ({ type: "columns", attrs: { layout }, content: columns.map((c) => ({ type: "column", content: c })) });
const callout = (tone: string, content: DocNode[]): DocNode => ({ type: "callout", attrs: { tone }, content });
const faq = (q: string, a: string): DocNode => ({ type: "faq", content: [{ type: "faqQuestion", content: [text(q)] }, { type: "faqAnswer", content: [p(a)] }] });
const card = (title: string, cardText: string, href: string, icon: string): DocNode => ({ type: "linkCard", attrs: { title, text: cardText, href, icon } });
const button = (label: string, href: string): DocNode => ({ type: "button", attrs: { label, href, style: "solid", align: "center" } });
const table = (rows: string[][]): DocNode => ({
  type: "table",
  content: rows.map((r, i) => ({ type: "tableRow", content: r.map((c) => ({ type: i === 0 ? "tableHeader" : "tableCell", content: [p(c)] })) })),
});
const note = callout("info", [p("ข้อมูลในหน้านี้เป็น ", b("ข้อมูลจำลองสำหรับทดสอบ"), " — ชื่อบุคคล ตัวเลข และวันที่ไม่ใช่ข้อมูลจริง")]);

const C = `/${SCHOOL_CODE}`;

/* ---------- pages ---------- */
type Demo = { slug: string; title: string; summary: string; content: DocNode[] };
const PAGES: Demo[] = [
  {
    slug: "history",
    title: "ประวัติโรงเรียน",
    summary: "ความเป็นมาตั้งแต่ก่อตั้งจนถึงปัจจุบัน",
    content: [
      note,
      h(2, "ความเป็นมา"),
      p("โรงเรียนตัวอย่าง (ทดสอบ) ก่อตั้งขึ้นเมื่อ พ.ศ. 2515 โดยความร่วมมือของชุมชนบ้านตัวอย่าง ซึ่งบริจาคที่ดินจำนวน 12 ไร่ เริ่มเปิดสอนชั้นประถมศึกษาปีที่ 1–4 มีนักเรียน 86 คน ครู 3 คน อาคารเรียนหลังแรกเป็นอาคารไม้ชั้นเดียว"),
      p("ต่อมาได้ขยายการเปิดสอนจนถึงระดับมัธยมศึกษาตอนต้น (โรงเรียนขยายโอกาส) และได้รับการพัฒนาอาคารสถานที่อย่างต่อเนื่องจากหน่วยงานต้นสังกัดและศิษย์เก่า"),
      h(2, "เหตุการณ์สำคัญ"),
      table([
        ["ปี พ.ศ.", "เหตุการณ์"],
        ["2515", "ก่อตั้งโรงเรียน เปิดสอน ป.1–ป.4"],
        ["2528", "สร้างอาคารเรียนแบบ 105/29 หลังที่ 1"],
        ["2540", "ขยายโอกาสทางการศึกษา เปิดสอน ม.1–ม.3"],
        ["2555", "ได้รับรางวัลโรงเรียนพระราชทาน (ตัวอย่าง)"],
        ["2568", "เปิดห้องเรียนคอมพิวเตอร์และห้องสมุดดิจิทัล"],
      ]),
      h(2, "จากอดีตถึงปัจจุบัน"),
      cols("1-1", [
        [h(3, "เมื่อแรกก่อตั้ง"), p("อาคารไม้ 1 หลัง 4 ห้องเรียน นักเรียนเดินเท้ามาเรียนจากหมู่บ้านใกล้เคียง")],
        [h(3, "ปัจจุบัน"), p("อาคารเรียน 4 หลัง ห้องปฏิบัติการวิทยาศาสตร์ ห้องคอมพิวเตอร์ สนามกีฬา และโรงอาหาร")],
      ]),
    ],
  },
  {
    slug: "vision",
    title: "วิสัยทัศน์ พันธกิจ",
    summary: "ทิศทางการพัฒนาโรงเรียน",
    content: [
      note,
      callout("brand", [h(3, "วิสัยทัศน์"), p("ภายในปี 2572 โรงเรียนตัวอย่างเป็นแหล่งเรียนรู้ที่มีคุณภาพ ผู้เรียนเก่ง ดี มีความสุข ก้าวทันเทคโนโลยี บนพื้นฐานความเป็นไทย")]),
      h(2, "พันธกิจ"),
      ol(["พัฒนาผู้เรียนให้มีคุณภาพตามมาตรฐานการศึกษา", "พัฒนาครูและบุคลากรให้มีความเชี่ยวชาญในวิชาชีพ", "บริหารจัดการโดยใช้หลักธรรมาภิบาลและการมีส่วนร่วม", "จัดสภาพแวดล้อมที่เอื้อต่อการเรียนรู้และปลอดภัย"]),
      h(2, "เป้าประสงค์"),
      ul(["ผู้เรียนมีผลสัมฤทธิ์ทางการเรียนสูงขึ้นทุกกลุ่มสาระ", "ผู้เรียนมีคุณธรรม จริยธรรม และทักษะชีวิต", "ครูจัดการเรียนรู้แบบ Active Learning", "ชุมชนมีส่วนร่วมในการจัดการศึกษา"]),
      h(2, "อัตลักษณ์และเอกลักษณ์"),
      cols("1-1", [
        [h(3, "อัตลักษณ์"), p("ยิ้ม ไหว้ ทักทาย มีจิตอาสา")],
        [h(3, "เอกลักษณ์"), p("โรงเรียนสะอาด ร่มรื่น เป็นมิตรกับสิ่งแวดล้อม")],
      ]),
    ],
  },
  {
    slug: "symbols",
    title: "สัญลักษณ์ประจำโรงเรียน",
    summary: "ตรา สี ต้นไม้ และคำขวัญ",
    content: [
      note,
      callout("success", [p(b("คำขวัญ: "), "เรียนดี มีวินัย ใส่ใจสิ่งแวดล้อม")]),
      h(2, "สัญลักษณ์"),
      cols("1-1-1", [
        [h(3, "ตราโรงเรียน"), p("รูปคบเพลิงบนหนังสือเปิด หมายถึง ปัญญาที่นำทางชีวิต")],
        [h(3, "สีประจำโรงเรียน"), p("น้ำเงิน–เหลือง: น้ำเงินคือความมั่นคง เหลืองคือคุณธรรม")],
        [h(3, "ต้นไม้ประจำโรงเรียน"), p("ต้นราชพฤกษ์ หมายถึง ความรุ่งเรือง")],
      ]),
      h(2, "ปรัชญาโรงเรียน"),
      p("“การศึกษาคือรากฐานของชีวิต” (ตัวอย่าง)"),
    ],
  },
  {
    slug: "basic-info",
    title: "ข้อมูลพื้นฐาน",
    summary: "ที่ตั้ง สังกัด จำนวนนักเรียนและบุคลากร",
    content: [
      note,
      h(2, "ข้อมูลทั่วไป"),
      table([
        ["รายการ", "ข้อมูล"],
        ["ชื่อโรงเรียน", "โรงเรียนตัวอย่าง (ทดสอบ)"],
        ["สังกัด", "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาตัวอย่าง เขต 1"],
        ["ที่ตั้ง", "99 หมู่ 1 ต.ตัวอย่าง อ.เมือง จ.ตัวอย่าง"],
        ["ระดับที่เปิดสอน", "อนุบาล 2 – มัธยมศึกษาปีที่ 3"],
        ["เนื้อที่", "12 ไร่ 2 งาน"],
      ]),
      h(2, "จำนวนนักเรียน ปีการศึกษา 2570"),
      table([
        ["ระดับชั้น", "ชาย", "หญิง", "รวม", "ห้อง"],
        ["อนุบาล 2–3", "18", "21", "39", "2"],
        ["ประถมศึกษา 1–3", "42", "38", "80", "3"],
        ["ประถมศึกษา 4–6", "45", "40", "85", "3"],
        ["มัธยมศึกษา 1–3", "51", "47", "98", "3"],
        ["รวม", "156", "146", "302", "11"],
      ]),
      h(2, "จำนวนบุคลากร"),
      cols("1-1-1", [
        [h(3, "ผู้บริหาร"), p("2 คน")],
        [h(3, "ครู"), p("18 คน")],
        [h(3, "บุคลากรสนับสนุน"), p("5 คน")],
      ]),
    ],
  },
  {
    slug: "executives",
    title: "ทำเนียบผู้บริหาร",
    summary: "ผู้บริหารโรงเรียนตั้งแต่อดีตถึงปัจจุบัน",
    content: [
      note,
      h(2, "ผู้บริหารคนปัจจุบัน"),
      callout("brand", [p(b("นายสมชาย ตัวอย่างดี"), " ผู้อำนวยการโรงเรียน (พ.ศ. 2566 – ปัจจุบัน)")]),
      h(2, "ทำเนียบผู้บริหาร"),
      table([
        ["ลำดับ", "ชื่อ–สกุล (ตัวอย่าง)", "ตำแหน่ง", "ช่วงปี พ.ศ."],
        ["1", "นายประเสริฐ ใจดี", "ครูใหญ่", "2515–2530"],
        ["2", "นางวิไลวรรณ ศรีสุข", "อาจารย์ใหญ่", "2530–2545"],
        ["3", "นายวิชัย บุญมา", "ผู้อำนวยการ", "2545–2558"],
        ["4", "นางสุภาพร แก้วประเสริฐ", "ผู้อำนวยการ", "2558–2566"],
        ["5", "นายสมชาย ตัวอย่างดี", "ผู้อำนวยการ", "2566–ปัจจุบัน"],
      ]),
    ],
  },
  {
    slug: "calendar",
    title: "ปฏิทินการศึกษา 2570",
    summary: "กำหนดการสำคัญตลอดปีการศึกษา",
    content: [
      note,
      h(2, "ภาคเรียนที่ 1"),
      table([
        ["วันที่", "กิจกรรม"],
        ["16 พ.ค. 2570", "เปิดภาคเรียนที่ 1"],
        ["11 มิ.ย. 2570", "พิธีไหว้ครู"],
        ["29 ก.ค. 2570", "สอบกลางภาค"],
        ["30 ก.ย. 2570", "สอบปลายภาค / ปิดภาคเรียน"],
      ]),
      h(2, "ภาคเรียนที่ 2"),
      table([
        ["วันที่", "กิจกรรม"],
        ["1 พ.ย. 2570", "เปิดภาคเรียนที่ 2"],
        ["15 ธ.ค. 2570", "กีฬาสีภายใน"],
        ["14 ม.ค. 2571", "งานวันเด็ก"],
        ["15 มี.ค. 2571", "ปิดภาคเรียน"],
      ]),
      h(2, "คำถามพบบ่อย"),
      faq("ปฏิทินเปลี่ยนแปลงได้ไหม?", "อาจมีการเปลี่ยนแปลงตามประกาศของต้นสังกัด โรงเรียนจะแจ้งในหน้าข่าวประชาสัมพันธ์"),
      faq("วันหยุดชดเชยดูได้ที่ไหน?", "ดูได้จากประกาศของโรงเรียนในแต่ละภาคเรียน"),
    ],
  },
  {
    slug: "ita",
    title: "ITA / OIT การเปิดเผยข้อมูลสาธารณะ",
    summary: "ข้อมูลตามเกณฑ์การประเมินคุณธรรมและความโปร่งใส",
    content: [
      note,
      p("รวมข้อมูลเผยแพร่ตามตัวชี้วัด OIT (ตัวอย่างการจัดหน้าแบบการ์ดลิงก์)"),
      card("O1 โครงสร้างหน่วยงาน", "แผนผังโครงสร้างการบริหาร", `${C}/staff/structure`, "directory"),
      card("O2 ข้อมูลผู้บริหาร", "รายชื่อและช่องทางติดต่อ", `${C}/staff`, "director"),
      card("O3 อำนาจหน้าที่", "ภารกิจของโรงเรียน", `${C}/about`, "law"),
      card("O4 แผนปฏิบัติการประจำปี", "แผนและรายงานผล", `${C}`, "report"),
      card("O5 ข้อมูลการติดต่อ", "ที่อยู่ เบอร์โทร แผนที่", `${C}/contact`, "phone"),
      card("O6 ข่าวประชาสัมพันธ์", "ข่าวและกิจกรรม", `${C}/news`, "news"),
    ],
  },
  {
    slug: "admission",
    title: "รับสมัครนักเรียน ปีการศึกษา 2570",
    summary: "กำหนดการ คุณสมบัติ และเอกสารการสมัคร",
    content: [
      note,
      callout("warning", [p(b("เปิดรับสมัคร 1–15 มีนาคม 2570"), " ณ ห้องธุรการ ในวันและเวลาราชการ")]),
      h(2, "กำหนดการ"),
      table([
        ["รายการ", "วันที่", "สถานที่"],
        ["รับสมัคร", "1–15 มี.ค. 2570", "ห้องธุรการ"],
        ["ประกาศรายชื่อ", "20 มี.ค. 2570", "หน้าเว็บไซต์ / บอร์ดหน้าโรงเรียน"],
        ["มอบตัว", "25 มี.ค. 2570", "หอประชุม"],
      ]),
      h(2, "คุณสมบัติผู้สมัคร"),
      ul(["อนุบาล 2: อายุ 4 ปีบริบูรณ์ (เกิดปี 2566)", "ประถมศึกษาปีที่ 1: อายุ 6 ปีบริบูรณ์ (เกิดปี 2564)", "มัธยมศึกษาปีที่ 1: จบชั้นประถมศึกษาปีที่ 6"]),
      button("สอบถามการรับสมัคร", `${C}/contact`),
      h(2, "คำถามพบบ่อย"),
      faq("ต้องใช้เอกสารอะไรบ้าง?", "สำเนาสูติบัตร สำเนาทะเบียนบ้าน รูปถ่าย 1 นิ้ว 3 รูป (ตัวอย่าง)"),
      faq("สมัครออนไลน์ได้ไหม?", "ปีการศึกษานี้รับสมัครที่โรงเรียนเท่านั้น (ตัวอย่าง)"),
    ],
  },
];

async function main() {
  const school = await prisma.school.findUniqueOrThrow({ where: { code: SCHOOL_CODE }, select: { id: true } });
  const admin = await prisma.membership.findFirst({ where: { schoolId: school.id, role: "SCHOOL_ADMIN" }, select: { userId: true } });
  const cover = await prisma.post.findFirst({ where: { schoolId: school.id, coverKey: { startsWith: "posts/covers/" } }, orderBy: { createdAt: "desc" }, select: { coverKey: true } });
  const ids: Record<string, string> = {};

  for (const d of PAGES) {
    const doc = sanitizeDoc({ type: "doc", content: d.content }, SCHOOL_CODE);
    const working = { title: d.title, summary: d.summary, coverKey: null, content: doc as unknown as Prisma.InputJsonValue, body: docToText(doc), layout: "sidebar", header: "plain", showUpdated: true, toc: true };
    const snapshot = { ...working, content: doc } as unknown as Prisma.InputJsonValue;
    const now = new Date();
    const existing = await prisma.page.findFirst({ where: { schoolId: school.id, slug: d.slug }, select: { id: true } });
    const page = existing
      ? await prisma.page.update({ where: { id: existing.id }, data: { ...working, published: snapshot, publishedAt: now, dirty: false }, select: { id: true } })
      : await prisma.page.create({ data: { schoolId: school.id, slug: d.slug, ...working, published: snapshot, publishedAt: now, dirty: false, ownerId: admin?.userId ?? null, updatedById: admin?.userId ?? null }, select: { id: true } });
    await prisma.pageRevision.create({ data: { schoolId: school.id, pageId: page.id, snapshot, createdById: admin?.userId ?? null } });
    ids[d.slug] = page.id;
  }

  const pg = (slug: string) => `page:${ids[slug]}`;
  const navMenu = {
    v: 1,
    items: [
      { id: "sys-home", kind: "link", label: "", target: "system:home", footer: true },
      {
        id: "info",
        kind: "mega",
        label: "ข้อมูลทั่วไป",
        icon: "school",
        columns: [
          {
            id: "about",
            title: "เกี่ยวกับโรงเรียน",
            links: [
              { id: "l-history", label: "", target: pg("history"), icon: "landmark", description: "ความเป็นมาและเหตุการณ์สำคัญ", footer: true },
              { id: "l-vision", label: "", target: pg("vision"), icon: "flag", description: "วิสัยทัศน์ พันธกิจ เป้าประสงค์" },
              { id: "l-symbols", label: "", target: pg("symbols"), icon: "star", description: "ตรา สี ต้นไม้ คำขวัญ" },
              { id: "l-basic", label: "", target: pg("basic-info"), icon: "stats", description: "ที่ตั้ง จำนวนนักเรียนและบุคลากร" },
            ],
          },
          {
            id: "people",
            title: "บุคลากร",
            links: [
              { id: "l-exec", label: "", target: pg("executives"), icon: "director", description: "ผู้บริหารตั้งแต่อดีตถึงปัจจุบัน" },
              { id: "l-staff", label: "", target: "system:staff", icon: "staff", description: "ครูและบุคลากรทั้งหมด" },
              { id: "l-struct", label: "", target: "system:staffStructure", icon: "directory", description: "แผนผังการบริหาร" },
            ],
          },
          {
            id: "services",
            title: "บริการและข้อมูล",
            links: [
              { id: "l-cal", label: "", target: pg("calendar"), icon: "calendar", description: "กำหนดการตลอดปีการศึกษา" },
              { id: "l-ita", label: "ITA / OIT", target: pg("ita"), icon: "ita", description: "การเปิดเผยข้อมูลสาธารณะ" },
              { id: "l-stats", label: "", target: "system:studentStats", icon: "stats", description: "สถิติจำนวนนักเรียน" },
              { id: "l-contact", label: "", target: "system:contact", icon: "phone", description: "ที่อยู่ เบอร์โทร แผนที่" },
            ],
          },
        ],
        feature: {
          title: "รับสมัครนักเรียน ปีการศึกษา 2570",
          text: "เปิดรับสมัคร 1–15 มีนาคม 2570 อนุบาล 2, ป.1 และ ม.1 (ข้อมูลจำลอง)",
          button: "ดูรายละเอียด",
          target: pg("admission"),
          ...(cover?.coverKey ? { imageKey: cover.coverKey } : {}),
        },
      },
      ...["news", "gallery", "about", "staff", "contact"].map((k) => ({ id: `sys-${k}`, kind: "link", label: "", target: `system:${k}`, footer: true })),
    ],
  };
  await prisma.schoolSettings.upsert({ where: { schoolId: school.id }, create: { schoolId: school.id, navMenu }, update: { navMenu } });
  console.log(`✓ ${PAGES.length} demo pages published + mega menu "ข้อมูลทั่วไป" (feature image: ${cover?.coverKey ?? "none"})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
