const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell,
  WidthType, ShadingType, BorderStyle, ImageRun, PageBreak, LevelFormat, TableOfContents,
  Footer, PageNumber, Header,
} = require("docx");

const OUT = process.argv[2];
const IMG = path.join(__dirname, "img");
const F = "TH Sarabun New";
const PAGE_W = 11906 - 2 * 1300; // A4 width minus margins (DXA)

const t = (s, o = {}) => new TextRun({ text: s, font: F, ...o });
const p = (s, o = {}) => new Paragraph({ children: Array.isArray(s) ? s : [t(s)], spacing: { after: 100 }, ...o });
const h1 = (s) => new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [t(s)] });
const h2 = (s) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [t(s)] });
const bullet = (s, lvl = 0) => new Paragraph({ numbering: { reference: "b", level: lvl }, children: Array.isArray(s) ? s : [t(s)], spacing: { after: 40 } });
const num = (s, ref = "n") => new Paragraph({ numbering: { reference: ref, level: 0 }, children: Array.isArray(s) ? s : [t(s)], spacing: { after: 40 } });
const brk = () => new Paragraph({ children: [new PageBreak()] });

function img(file, widthPx, caption) {
  const buf = fs.readFileSync(path.join(IMG, file));
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const width = widthPx, height = Math.round((h / w) * widthPx);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 40 },
      children: [new ImageRun({ type: "png", data: buf, transformation: { width, height } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
      children: [t(caption, { italics: true, size: 26, color: "555555" })] }),
  ];
}

const border = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
const borders = { top: border, bottom: border, left: border, right: border };
function table(headers, rows, ratios, headFill = "1D4ED8") {
  const total = ratios.reduce((a, b) => a + b, 0);
  const widths = ratios.map((r) => Math.floor((r / total) * PAGE_W));
  widths[widths.length - 1] += PAGE_W - widths.reduce((a, b) => a + b, 0);
  const cell = (text, i, head, fill) => new TableCell({
    borders, width: { size: widths[i], type: WidthType.DXA },
    shading: fill ? { fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 110, right: 110 },
    children: String(text).split("|").map((line) => new Paragraph({ children: [t(line, head ? { bold: true, color: "FFFFFF" } : {})] })),
  });
  return new Table({
    width: { size: PAGE_W, type: WidthType.DXA }, columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((x, i) => cell(x, i, true, headFill)) }),
      ...rows.map((r, ri) => new TableRow({ children: r.map((x, i) => cell(x, i, false, ri % 2 ? "F3F4F6" : undefined)) })),
    ],
  });
}

// Prompt box: shaded single-cell table holding a copyable command
function promptBox(title, text) {
  return [
    new Paragraph({ spacing: { before: 120, after: 40 }, children: [t(title, { bold: true, color: "6D28D9" })] }),
    new Table({
      width: { size: PAGE_W, type: WidthType.DXA }, columnWidths: [PAGE_W],
      rows: [new TableRow({ children: [new TableCell({
        width: { size: PAGE_W, type: WidthType.DXA },
        borders: { top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, left: { style: BorderStyle.SINGLE, size: 24, color: "8B5CF6" } },
        shading: { fill: "F5F3FF", type: ShadingType.CLEAR, color: "auto" },
        margins: { top: 100, bottom: 100, left: 180, right: 140 },
        children: text.split("\n").map((l) => new Paragraph({ children: [t(l)] })),
      })] })],
    }),
  ];
}

const C = [];

// ---------- Cover ----------
C.push(
  new Paragraph({ spacing: { before: 2400 }, alignment: AlignmentType.CENTER, children: [t("แผนการพัฒนาระบบ", { size: 44, color: "1D4ED8", bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [t("เว็บไซต์โรงเรียน (School Website)", { size: 64, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 }, children: [t("เอกสารวิเคราะห์โครงการ ไดอะแกรม และคำสั่งสำหรับคุยปรับแผน", { size: 36, color: "555555" })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 8, color: "1D4ED8", space: 12 } }, children: [t("ฉบับร่าง v0.1  ·  1 ธันวาคม 2569", { size: 32 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [t("โฟลเดอร์โครงการ: D:\\SchoolWebsiteByWinai", { size: 28, color: "777777" })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 800 }, children: [t("สถานะ: รอเจ้าของโครงการยืนยันข้อสมมติฐานในบทที่ 9", { size: 30, color: "B45309", bold: true })] }),

);

// ---------- TOC ----------
C.push(
  new Paragraph({ pageBreakBefore: true, children: [t("สารบัญ", { size: 40, bold: true })], spacing: { after: 200 } }),
  new TableOfContents("สารบัญ", { hyperlink: true, headingStyleRange: "1-2" }),
  p([t("(ถ้าสารบัญยังว่าง: คลิกขวาที่สารบัญแล้วเลือก “อัปเดตเขตข้อมูล” ใน Word)", { italics: true, color: "777777", size: 26 })]),

);

// ---------- 1 Overview ----------
C.push(
  h1("1. ภาพรวมโครงการ"),
  h2("1.1 ที่มาและสภาพปัจจุบัน"),
  p("โฟลเดอร์โครงการยังว่างอยู่ (เริ่มจากศูนย์) เอกสารนี้จึงเป็นแผนตั้งต้นที่สร้างจากข้อสมมติฐานของเว็บไซต์โรงเรียนในสังกัด สพฐ. ทั่วไป ทุกข้อที่เป็นสมมติฐานจะระบุไว้ในบทที่ 9 เพื่อให้คุยปรับต่อได้ทีละประเด็น"),
  h2("1.2 วัตถุประสงค์"),
  num("เป็นช่องทางประชาสัมพันธ์ข่าวสาร กิจกรรม และประกาศของโรงเรียนที่อัปเดตได้ง่าย"),
  num("รองรับการเผยแพร่ข้อมูลสาธารณะตามเกณฑ์ ITA Online (OIT) ได้ครบและค้นหาง่าย"),
  num("ให้ครูหลายคนช่วยกันลงข่าวได้เอง โดยไม่ต้องเขียนโค้ด และมีขั้นตอนอนุมัติก่อนเผยแพร่"),
  num("ใช้งานได้ดีบนมือถือ โหลดเร็ว และมีค่าใช้จ่ายรายปีต่ำ (เป้าหมาย: ฟรีถึงหลักร้อยบาท/เดือน)"),
  h2("1.3 กลุ่มผู้ใช้"),
  table(["กลุ่มผู้ใช้", "สิ่งที่ต้องการ", "ความถี่การใช้"], [
    ["ผู้ปกครอง / นักเรียน", "ข่าว ประกาศ ปฏิทิน รับสมัคร ช่องทางติดต่อ", "สัปดาห์ละหลายครั้ง"],
    ["ชุมชน / ผู้สนใจ", "ข้อมูลโรงเรียน ผลงาน กิจกรรม", "เป็นครั้งคราว"],
    ["ผู้ประเมิน ITA / หน่วยงานต้นสังกัด", "เอกสาร O1–O45 จัดหมวดชัดเจน ลิงก์ไม่เสีย", "ช่วงประเมินประจำปี"],
    ["ครู (ผู้เขียนข่าว)", "ลงข่าวพร้อมรูปได้เร็ว ใช้งานบนมือถือได้", "สัปดาห์ละ 1–3 ครั้ง"],
    ["ผู้ดูแลระบบ", "อนุมัติข่าว จัดการผู้ใช้ ตั้งค่าเว็บ", "ทุกวัน/ตามข่าวที่เข้ามา"],
  ], [3, 5, 2.4]),

);

// ---------- 2 Requirements ----------
C.push(
  h1("2. วิเคราะห์ความต้องการ"),
  h2("2.1 ความต้องการด้านฟังก์ชัน (Functional)"),
  p("จัดลำดับความสำคัญแบบ MoSCoW: M = ต้องมี, S = ควรมี, C = มีก็ดี, W = ยังไม่ทำรอบนี้"),
  table(["รหัส", "ฟังก์ชัน", "รายละเอียด", "ลำดับ"], [
    ["F01", "หน้าแรก", "แบนเนอร์/สไลด์, ข่าวล่าสุด, ประกาศด่วน, ลิงก์ด่วน", "M"],
    ["F02", "ข่าวประชาสัมพันธ์", "รายการข่าว แบ่งหมวด ค้นหา หน้าอ่านข่าวพร้อมรูป", "M"],
    ["F03", "เกี่ยวกับโรงเรียน", "ประวัติ วิสัยทัศน์ พันธกิจ โครงสร้างการบริหาร", "M"],
    ["F04", "บุคลากร", "ทำเนียบผู้บริหาร/ครู แยกกลุ่มสาระ พร้อมรูป", "M"],
    ["F05", "ITA / OIT", "หน้ารวมหัวข้อ O1–O45 แต่ละข้อแนบไฟล์/ลิงก์ แยกปีงบประมาณ", "M"],
    ["F06", "ระบบหลังบ้าน (CMS)", "ล็อกอิน เขียน/แก้ข่าวด้วย editor อัปโหลดรูป", "M"],
    ["F07", "สิทธิ์ผู้ใช้", "admin / editor และขั้นตอนอนุมัติข่าว", "M"],
    ["F08", "ดาวน์โหลดเอกสาร", "คลังเอกสาร ค้นหาได้ แสดงวันที่และจำนวนดาวน์โหลด", "S"],
    ["F09", "แกลเลอรีกิจกรรม", "อัลบั้มรูป ย่อขนาดภาพอัตโนมัติ", "S"],
    ["F10", "ปฏิทินกิจกรรม", "ปฏิทินการศึกษา/กิจกรรม (อาจเชื่อม Google Calendar)", "S"],
    ["F11", "ติดต่อเรา", "ที่อยู่ แผนที่ Google Maps เบอร์โทร Facebook/LINE", "M"],
    ["F12", "รับสมัครนักเรียน", "ประกาศ + แบบฟอร์มสมัครออนไลน์", "C"],
    ["F13", "แชร์อัตโนมัติ", "เผยแพร่ข่าวแล้วโพสต์ไป Facebook/LINE OA", "C"],
    ["F14", "สองภาษา (TH/EN)", "หน้าเว็บภาษาอังกฤษ", "W"],
  ], [1.1, 2.6, 6, 1]),
  h2("2.2 ความต้องการที่ไม่ใช่ฟังก์ชัน (Non-functional)"),
  bullet([t("รองรับมือถือ: ", { bold: true }), t("ออกแบบ mobile-first เพราะผู้ปกครองส่วนใหญ่เข้าจากโทรศัพท์")]),
  bullet([t("ความเร็ว: ", { bold: true }), t("หน้าแรกโหลดไม่เกิน 2–3 วินาทีบน 4G, ย่อรูปอัตโนมัติ (WebP)")]),
  bullet([t("ความปลอดภัย: ", { bold: true }), t("HTTPS, รหัสผ่านเข้มแข็ง, จำกัดสิทธิ์ด้วย Row Level Security, สำรองข้อมูลรายสัปดาห์")]),
  bullet([t("PDPA: ", { bold: true }), t("ประกาศนโยบายความเป็นส่วนตัว, แจ้งเรื่องคุกกี้, ระวังรูปนักเรียน/ข้อมูลส่วนบุคคลในเอกสาร")]),
  bullet([t("การเข้าถึง: ", { bold: true }), t("ตัวอักษรอ่านง่าย คอนทราสต์เพียงพอ มีข้อความแทนรูป (alt)")]),
  bullet([t("SEO: ", { bold: true }), t("URL ภาษาอ่านง่าย, meta/OG image สำหรับแชร์ Facebook/LINE")]),
  bullet([t("ดูแลง่าย: ", { bold: true }), t("ครูที่ไม่ใช่สาย IT ใช้หลังบ้านได้หลังอบรม 1 ชั่วโมง")]),

);

// ---------- 3 SWOT & risk ----------
C.push(
  h1("3. วิเคราะห์สถานการณ์และความเสี่ยง"),
  h2("3.1 SWOT"),
  table(["จุดแข็ง (S)", "จุดอ่อน (W)"], [[
    "สร้างใหม่ ออกแบบได้ตรงความต้องการ|ควบคุมโค้ดและข้อมูลเองทั้งหมด|ค่าโฮสต์ต่ำ (ใช้ free tier ได้)",
    "ผู้ดูแลหลักอาจมีคนเดียว (single point)|ครูบางส่วนไม่ถนัดเทคโนโลยี|ต้องดูแลอัปเดตระบบเอง",
  ]], [1, 1], "15803D"),
  new Paragraph({ spacing: { after: 80 }, children: [] }),
  table(["โอกาส (O)", "อุปสรรค (T)"], [[
    "ITA ให้คะแนนการเปิดเผยข้อมูลบนเว็บ|ผู้ปกครองใช้ LINE/Facebook มาก เชื่อมได้|ใช้เป็นผลงาน/แฟ้มนวัตกรรมได้",
    "free tier อาจเปลี่ยนเงื่อนไข|ความเสี่ยงโดนแฮ็ก/สแปม|ผู้ดูแลย้ายโรงเรียนแล้วไม่มีคนสานต่อ",
  ]], [1, 1], "B45309"),
  h2("3.2 ทะเบียนความเสี่ยง"),
  table(["ความเสี่ยง", "โอกาส", "ผลกระทบ", "แนวทางรับมือ"], [
    ["ไม่มีคนลงข่าวต่อเนื่อง", "สูง", "สูง", "หลังบ้านใช้ง่ายบนมือถือ + อบรม + กำหนดผู้รับผิดชอบรายฝ่าย"],
    ["ผู้ดูแลระบบย้าย/ไม่ว่าง", "กลาง", "สูง", "ทำคู่มือ, เก็บโค้ดบน GitHub, มี admin อย่างน้อย 2 คน"],
    ["พื้นที่ฟรีเต็ม (รูปเยอะ)", "กลาง", "กลาง", "ย่อรูปก่อนเก็บ, จำกัดขนาดไฟล์, แผนย้ายไปแพ็กเกจเสียเงิน"],
    ["ข้อมูลส่วนบุคคลรั่ว", "ต่ำ", "สูง", "RLS, ตรวจเอกสารก่อนเผยแพร่, เปิด 2FA ให้ admin"],
    ["ขอบเขตงานบานปลาย", "สูง", "กลาง", "ยึด MoSCoW, ทำ M ให้เสร็จก่อนเปิดใช้"],
  ], [3.2, 1, 1.2, 5.2], "B91C1C"),

);

// ---------- 4 Tech ----------
C.push(
  h1("4. ทางเลือกเทคโนโลยี"),
  table(["เกณฑ์", "A. Next.js + Supabase", "B. WordPress", "C. Google Sites"], [
    ["ความยืดหยุ่น/ออกแบบเอง", "สูงมาก", "สูง (ธีม/ปลั๊กอิน)", "ต่ำ"],
    ["ค่าใช้จ่าย/ปี", "0–1,500 บ. (โดเมน)", "1,500–5,000 บ. (โฮสต์)", "0 บ."],
    ["ความง่ายของหลังบ้าน", "ทำเองให้ง่ายตามต้องการ", "คุ้นเคย แต่เมนูเยอะ", "ง่ายมาก"],
    ["ความปลอดภัย", "ดี (ไม่มีปลั๊กอินเก่า)", "ต้องอัปเดตปลั๊กอินสม่ำเสมอ", "ดี (Google ดูแล)"],
    ["ขั้นตอนอนุมัติข่าว / ITA", "ทำได้ตรงความต้องการ", "ต้องหาปลั๊กอิน", "ทำไม่ได้"],
    ["ทักษะผู้พัฒนา", "ต้องเขียนโค้ด (Claude ช่วยได้)", "ปานกลาง", "ไม่ต้อง"],
  ], [2.6, 3, 2.8, 2.2]),
  p([t("ข้อเสนอ: ", { bold: true }), t("เลือกทาง A (Next.js + Supabase + Vercel) เพราะได้ขั้นตอนอนุมัติข่าวและหน้า ITA ตรงตามที่ต้องการ ค่าใช้จ่ายต่ำ และในเครื่องมี Supabase CLI อยู่แล้ว — ถ้าต้องการให้ครูดูแลเองโดยไม่มีคนเขียนโค้ดเลย ให้พิจารณาทาง B แทน")], { spacing: { before: 160, after: 100 } }),
  h2("4.1 รายละเอียดเทคโนโลยีที่เสนอ (ทาง A)"),
  bullet("Frontend + Backend: Next.js (App Router) + TypeScript + Tailwind CSS"),
  bullet("ฐานข้อมูล/ล็อกอิน/ไฟล์: Supabase (Postgres, Auth, Storage, Row Level Security)"),
  bullet("Editor เขียนข่าว: Tiptap (WYSIWYG ภาษาไทยได้ดี)"),
  bullet("โฮสต์: Vercel (ฟรีสำหรับเว็บขนาดโรงเรียน) + โดเมน .ac.th หรือ .com"),
  bullet("เก็บโค้ด: GitHub (ส่วนตัว) เพื่อสำรองและส่งต่องาน"),

);

// ---------- 5 Diagrams ----------
C.push(
  h1("5. ไดอะแกรมระบบ"),
  h2("5.1 สถาปัตยกรรมระบบ"),
  ...img("01_architecture.png", 600, "รูปที่ 1  สถาปัตยกรรมระบบ"),
  h2("5.2 Use Case Diagram"),
  ...img("02_usecase.png", 580, "รูปที่ 2  ผู้ใช้แต่ละกลุ่มและสิ่งที่ทำได้"),
  h2("5.3 Sitemap"),
  ...img("03_sitemap.png", 610, "รูปที่ 3  โครงสร้างเมนูและหน้าเว็บ"),
  h2("5.4 ER Diagram"),
  ...img("04_er.png", 600, "รูปที่ 4  ตารางหลักในฐานข้อมูลและความสัมพันธ์"),
  h2("5.5 Workflow การเผยแพร่ข่าว"),
  ...img("05_workflow.png", 610, "รูปที่ 5  ขั้นตอนตั้งแต่เขียนข่าวจนเผยแพร่"),

);

// ---------- 6 Roles ----------
C.push(
  h1("6. สิทธิ์การใช้งาน (Role & Permission)"),
  table(["การกระทำ", "ผู้เยี่ยมชม", "Editor (ครู)", "Admin"], [
    ["อ่านข่าว/ดูหน้าเว็บ", "✓", "✓", "✓"],
    ["เขียน/แก้ข่าวของตัวเอง", "–", "✓", "✓"],
    ["ส่งข่าวขออนุมัติ", "–", "✓", "✓"],
    ["อนุมัติ/เผยแพร่ข่าว", "–", "–", "✓"],
    ["อัปโหลดเอกสาร ITA", "–", "ตามที่กำหนด", "✓"],
    ["จัดการบุคลากร/หน้าเกี่ยวกับ", "–", "–", "✓"],
    ["จัดการผู้ใช้/ตั้งค่าเว็บ", "–", "–", "✓"],
  ], [4.4, 2, 2, 2]),

);

// ---------- 7 Plan ----------
C.push(
  h1("7. แผนการดำเนินงาน"),
  ...img("06_gantt.png", 600, "รูปที่ 6  แผนเวลาโดยประมาณ"),
  table(["ระยะ", "งานหลัก", "ผลลัพธ์ที่ส่งมอบ"], [
    ["0 วางแผน", "เก็บความต้องการ ยืนยันข้อสมมติฐาน รวบรวมเนื้อหา/โลโก้/รูป", "แผนฉบับยืนยัน (v1.0)"],
    ["1 ออกแบบ", "โทนสี ฟอนต์ หน้าตาหน้าแรก/หน้าข่าว ฐานข้อมูล", "Mockup + schema"],
    ["2 หน้าเว็บสาธารณะ", "หน้าแรก ข่าว เกี่ยวกับ บุคลากร ติดต่อ", "เว็บดูได้บน URL ทดสอบ"],
    ["3 ระบบหลังบ้าน", "ล็อกอิน เขียนข่าว อัปโหลด อนุมัติ จัดการผู้ใช้", "CMS ใช้งานได้"],
    ["4 ITA/เอกสาร/แกลเลอรี", "หน้า O1–O45 คลังเอกสาร อัลบั้มรูป", "ครบฟังก์ชัน M + S"],
    ["5 ทดสอบ + ย้ายข้อมูล", "ทดสอบบนมือถือ/คอม ย้ายข่าวเก่า ตรวจ PDPA", "รายงานทดสอบ"],
    ["6 เปิดใช้งาน", "ผูกโดเมน อบรมครู ส่งมอบคู่มือ", "เว็บจริง + คู่มือ"],
  ], [2.4, 5.4, 2.8]),
  h2("7.1 เกณฑ์ว่า “เสร็จ” (Definition of Done)"),
  bullet("ฟังก์ชันระดับ M ใช้งานได้ครบ ทั้งบนมือถือและคอมพิวเตอร์"),
  bullet("ครูอย่างน้อย 3 คนลองลงข่าวเองได้สำเร็จโดยไม่ต้องมีคนช่วย"),
  bullet("หน้า ITA มีลิงก์ครบทุกหัวข้อของปีปัจจุบันและไม่มีลิงก์เสีย"),
  bullet("มีการสำรองข้อมูล และมี admin อย่างน้อย 2 บัญชี"),

);

// ---------- 8 Budget ----------
C.push(
  h1("8. งบประมาณโดยประมาณ (ต่อปี)"),
  table(["รายการ", "ทางเลือกประหยัด", "ทางเลือกมาตรฐาน"], [
    ["โดเมน (.com / .ac.th)", "~400 บ. (.com)", "ขอผ่านต้นสังกัด/ THNIC"],
    ["โฮสต์เว็บ (Vercel)", "0 บ. (Hobby)", "~7,000 บ. (Pro)"],
    ["ฐานข้อมูล + ไฟล์ (Supabase)", "0 บ. (Free 500MB DB / 1GB ไฟล์)", "~9,000 บ. (Pro)"],
    ["รวม", "ประมาณ 400 บ./ปี", "ประมาณ 16,000 บ./ปี"],
  ], [3.6, 3.6, 3.4]),
  p([t("หมายเหตุ: ราคาเป็นค่าประมาณ ณ วันที่จัดทำ ควรตรวจสอบกับผู้ให้บริการอีกครั้งก่อนตัดสินใจ และ Vercel Hobby ระบุไว้สำหรับการใช้งานที่ไม่ใช่เชิงพาณิชย์", { italics: true, color: "555555" })], { spacing: { before: 120 } }),

);

// ---------- 9 Open questions ----------
C.push(
  h1("9. ข้อสมมติฐานและคำถามที่ต้องตัดสินใจ"),
  p("ตอบทีละข้อในแชตได้เลย แล้ว Claude จะปรับแผนและออกเอกสารเวอร์ชันใหม่"),
  table(["ข้อ", "คำถาม", "สมมติฐานปัจจุบัน"], [
    ["Q1", "ชื่อโรงเรียน ระดับชั้น จำนวนครู/นักเรียน", "โรงเรียนขนาดกลาง สังกัด สพฐ."],
    ["Q2", "มีเว็บเดิมไหม ต้องย้ายข่าวเก่าหรือไม่", "ไม่มี / ไม่ต้องย้าย"],
    ["Q3", "ใครเป็นผู้ดูแลระบบหลัก มีกี่คน", "ผู้เขียนแผน 1 คน + สำรอง 1 คน"],
    ["Q4", "เลือกเทคโนโลยีทาง A, B หรือ C", "ทาง A Next.js + Supabase"],
    ["Q5", "ต้องการขั้นตอนอนุมัติข่าวหรือให้ครูเผยแพร่ได้ทันที", "ต้องอนุมัติก่อน"],
    ["Q6", "หัวข้อ ITA ใช้เกณฑ์ปีไหน (จำนวนข้อ O)", "O1–O45 ตามเกณฑ์ล่าสุด (ต้องตรวจสอบ)"],
    ["Q7", "โทนสี/โลโก้/สีประจำโรงเรียน", "ใช้สีประจำโรงเรียน"],
    ["Q8", "ต้องการรับสมัครนักเรียนออนไลน์ไหม", "ยังไม่ทำรอบแรก (C)"],
    ["Q9", "โดเมนที่ต้องการ", "ยังไม่กำหนด"],
    ["Q10", "กำหนดเปิดใช้งาน", "ภายใน 12 สัปดาห์"],
  ], [1, 5, 4.6]),

);

// ---------- 10 Prompts ----------
C.push(
  h1("10. คำสั่งสำหรับคุยปรับแผนกับ Claude"),
  p("คัดลอกคำสั่งด้านล่างไปวางในแชต แก้ข้อความใน [วงเล็บเหลี่ยม] ให้ตรงกับของจริง แต่ละครั้งที่ปรับ ให้ Claude ออกไฟล์เวอร์ชันใหม่และบันทึกในบทที่ 11"),
  h2("10.1 ปรับข้อมูลพื้นฐาน"),
  ...promptBox("ตอบคำถามบทที่ 9", "ตอบคำถามในแผนดังนี้: Q1 = [ชื่อโรงเรียน, ระดับ อนุบาล–ม.3, ครู 25 คน, นักเรียน 400 คน]\nQ4 = [ทาง A] Q5 = [ต้องอนุมัติ] ... แล้วปรับแผนทั้งฉบับให้สอดคล้อง ออกเป็น v0.2"),
  ...promptBox("เพิ่ม/ตัดฟังก์ชัน", "เพิ่มฟังก์ชัน [ระบบจองห้องประชุม] ระดับ [S] และตัด [แกลเลอรี] ออก\nปรับตารางฟังก์ชัน ไดอะแกรม use case/sitemap/ER และแผนเวลาให้ตรงกัน"),
  ...promptBox("เปลี่ยนลำดับความสำคัญ", "ย้าย [F12 รับสมัครนักเรียน] จาก C เป็น M เพราะ [ต้องใช้ช่วงมีนาคม] แล้วปรับแผนเวลาให้เสร็จก่อน [15 กุมภาพันธ์]"),
  h2("10.2 ปรับไดอะแกรมและเทคนิค"),
  ...promptBox("ปรับเมนู / Sitemap", "ปรับ sitemap ให้มีเมนูหลักดังนี้: [หน้าแรก, เกี่ยวกับเรา, ข่าว, ITA, งานวิชาการ, ติดต่อ]\nและเมนูย่อย [ระบุ] แล้ววาดไดอะแกรมใหม่"),
  ...promptBox("ปรับฐานข้อมูล", "เพิ่มตาราง [events: id, title, start_date, end_date, location] ใน ER diagram\nอธิบายความสัมพันธ์กับตารางเดิม และสิทธิ์ใครแก้ได้"),
  ...promptBox("เปรียบเทียบเทคโนโลยีเพิ่ม", "เปรียบเทียบทาง A กับ [Astro + Decap CMS] ในด้านค่าใช้จ่าย ความง่ายสำหรับครู และการดูแลระยะยาว\nแล้วให้คำแนะนำว่าควรเลือกอะไรสำหรับโรงเรียนที่ [ไม่มีครูคอมโดยตรง]"),
  h2("10.3 ทบทวนและเริ่มสร้าง"),
  ...promptBox("ให้ช่วยหาช่องโหว่", "ทบทวนแผนนี้ในมุมของ [ผู้ประเมิน ITA / ผู้อำนวยการ / ผู้ปกครอง]\nบอกสิ่งที่ขาด ความเสี่ยงที่มองข้าม และสิ่งที่ควรตัดทิ้ง"),
  ...promptBox("ออกเอกสารฉบับนำเสนอ", "สรุปแผนนี้เป็นสไลด์นำเสนอผู้อำนวยการ [8] หน้า เน้นประโยชน์ งบประมาณ และกำหนดการ"),
  ...promptBox("เริ่มสร้างระยะที่ 1", "แผนยืนยันแล้ว (v1.0) เริ่มระยะที่ 1: สร้างโปรเจกต์ Next.js + Supabase ในโฟลเดอร์นี้\nตั้งค่าโครงสร้างโฟลเดอร์ ฐานข้อมูลตาม ER และหน้าแรกเบื้องต้น"),

);

// ---------- 11 Revision log ----------
C.push(
  h1("11. บันทึกการปรับแก้แผน"),
  table(["เวอร์ชัน", "วันที่", "สิ่งที่เปลี่ยน", "ผู้ตัดสินใจ"], [
    ["v0.1", "1 ธ.ค. 2569", "ร่างแรก: วิเคราะห์ ไดอะแกรม 6 ภาพ แผน 12 สัปดาห์ คำสั่งคุยปรับ", "–"],
    ["v0.2", "", "", ""],
    ["v0.3", "", "", ""],
    ["v1.0", "", "ยืนยันแผน พร้อมเริ่มสร้าง", ""],
  ], [1.4, 2, 5.2, 2]),
);

const doc = new Document({
  creator: "Claude",
  title: "แผนการพัฒนาระบบเว็บไซต์โรงเรียน",
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: F, size: 32 }, paragraph: { spacing: { line: 252 } } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: F, size: 44, bold: true, color: "1D4ED8" },
        paragraph: { spacing: { before: 240, after: 160 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: F, size: 36, bold: true, color: "111827" },
        paragraph: { spacing: { before: 220, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [
    { reference: "b", levels: [
      { level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } },
      { level: 1, format: LevelFormat.BULLET, text: "◦", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1080, hanging: 300 } } } },
    ] },
    { reference: "n", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 340 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1200, left: 1300, right: 1300 } }, titlePage: true },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [t("แผนการพัฒนาระบบเว็บไซต์โรงเรียน · ร่าง v0.1", { size: 24, color: "888888" })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [t("หน้า ", { size: 26, color: "888888" }), new TextRun({ children: [PageNumber.CURRENT], font: F, size: 26, color: "888888" })] })] }) },
    children: C,
  }],
});

Packer.toBuffer(doc).then((b) => { fs.writeFileSync(OUT, b); console.log("written", OUT); });
