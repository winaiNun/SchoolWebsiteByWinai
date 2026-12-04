/**
 * Ready-made page templates (PLAN §21.4) — the starting content of a new page, built from the same
 * blocks the editor offers. Client-safe (the create form lists them; the action builds the doc).
 * Texts are placeholders the school replaces; nothing here is shown to visitors until published.
 */
import type { Doc, DocNode } from "@/core/content/doc";

const text = (t: string, marks?: DocNode["marks"]): DocNode => ({ type: "text", text: t, ...(marks ? { marks } : {}) });
const p = (t = ""): DocNode => ({ type: "paragraph", content: t ? [text(t)] : [] });
const h = (level: 2 | 3, t: string): DocNode => ({ type: "heading", attrs: { level }, content: [text(t)] });
const list = (kind: "bulletList" | "orderedList", items: string[]): DocNode => ({ type: kind, content: items.map((i) => ({ type: "listItem", content: [p(i)] })) });
const cols = (layout: string, columns: DocNode[][]): DocNode => ({ type: "columns", attrs: { layout }, content: columns.map((c) => ({ type: "column", content: c })) });
const callout = (tone: string, content: DocNode[]): DocNode => ({ type: "callout", attrs: { tone }, content });
const faq = (q: string, a: string): DocNode => ({ type: "faq", content: [{ type: "faqQuestion", content: [text(q)] }, { type: "faqAnswer", content: [p(a)] }] });
const card = (title: string, cardText: string, href: string, icon: string): DocNode => ({ type: "linkCard", attrs: { title, text: cardText, href, icon } });
const table = (rows: string[][]): DocNode => ({
  type: "table",
  content: rows.map((r, i) => ({ type: "tableRow", content: r.map((c) => ({ type: i === 0 ? "tableHeader" : "tableCell", content: [p(c)] })) })),
});

export const PAGE_TEMPLATES = {
  blank: {
    label: "หน้าว่าง",
    hint: "เริ่มเขียนเอง",
    icon: "document",
    doc: (): DocNode[] => [],
  },
  history: {
    label: "ประวัติโรงเรียน",
    hint: "ความเป็นมา + ภาพคู่ข้อความ + สัญลักษณ์ 3 คอลัมน์",
    icon: "school",
    doc: (): DocNode[] => [
      h(2, "ประวัติความเป็นมา"),
      p("โรงเรียนก่อตั้งขึ้นเมื่อ พ.ศ. … โดย … (แก้ไขข้อความนี้)"),
      cols("1-1", [[p("← คลิกบรรทัดนี้แล้วกด “อัปโหลดรูป” เพื่อใส่ภาพอาคาร/ภาพเก่า (ลบข้อความนี้ทิ้ง)")], [h(3, "จากอดีตถึงปัจจุบัน"), p("เล่าเหตุการณ์สำคัญ…")]]),
      h(2, "สัญลักษณ์ประจำโรงเรียน"),
      cols("1-1-1", [
        [h(3, "ตราโรงเรียน"), p("ความหมายของตรา…")],
        [h(3, "สีประจำโรงเรียน"), p("สี … หมายถึง …")],
        [h(3, "ต้นไม้ประจำโรงเรียน"), p("ต้น … หมายถึง …")],
      ]),
    ],
  },
  vision: {
    label: "วิสัยทัศน์ พันธกิจ",
    hint: "กล่องเน้นวิสัยทัศน์ + รายการพันธกิจ/เป้าประสงค์",
    icon: "flag",
    doc: (): DocNode[] => [
      callout("brand", [h(3, "วิสัยทัศน์"), p("ภายในปี … โรงเรียน … (แก้ไขข้อความนี้)")]),
      h(2, "พันธกิจ"),
      list("orderedList", ["พัฒนาผู้เรียนให้…", "พัฒนาครูและบุคลากรให้…", "บริหารจัดการโดยใช้…"]),
      h(2, "เป้าประสงค์"),
      list("bulletList", ["ผู้เรียนมีคุณภาพตามมาตรฐาน…", "ครูจัดการเรียนรู้…"]),
      cols("1-1", [
        [h(3, "อัตลักษณ์"), p("…")],
        [h(3, "เอกลักษณ์"), p("…")],
      ]),
    ],
  },
  admission: {
    label: "รับสมัครนักเรียน",
    hint: "กำหนดการ ตาราง ปุ่มสมัคร และคำถามพบบ่อย",
    icon: "student",
    doc: (code: string): DocNode[] => [
      callout("warning", [p("รับสมัครนักเรียนปีการศึกษา … ตั้งแต่วันที่ … ถึง … (แก้ไขข้อความนี้)")]),
      h(2, "กำหนดการ"),
      table([
        ["รายการ", "วันที่", "สถานที่"],
        ["รับสมัคร", "…", "…"],
        ["ประกาศผล", "…", "…"],
        ["มอบตัว", "…", "…"],
      ]),
      h(2, "คุณสมบัติผู้สมัคร"),
      list("bulletList", ["…", "…"]),
      { type: "button", attrs: { label: "สอบถามการรับสมัคร", href: `/${code}/contact`, style: "solid", align: "center" } },
      h(2, "คำถามพบบ่อย"),
      faq("ต้องใช้เอกสารอะไรบ้าง?", "สำเนาทะเบียนบ้าน … (แก้ไขคำตอบ)"),
      faq("สมัครออนไลน์ได้ไหม?", "…"),
      faq("ติดต่อสอบถามได้ที่ไหน?", "…"),
    ],
  },
  services: {
    label: "รวมลิงก์ / บริการ",
    hint: "การ์ดลิงก์มีไอคอน เรียงเป็นตาราง",
    icon: "grid",
    doc: (code: string): DocNode[] => [
      p("รวมช่องทางและบริการของโรงเรียน (แก้ไขข้อความนี้ — แต่ละการ์ดกด “แก้ไข” เพื่อเปลี่ยนชื่อ ไอคอน และลิงก์)"),
      card("ข่าวประชาสัมพันธ์", "ข่าวและกิจกรรมล่าสุด", `/${code}/news`, "news"),
      card("ติดต่อโรงเรียน", "ที่อยู่ เบอร์โทร แผนที่", `/${code}/contact`, "phone"),
      card("ปฏิทินการศึกษา", "กำหนดการตลอดปีการศึกษา", `/${code}`, "calendar"),
      card("เอกสารดาวน์โหลด", "แบบฟอร์มและคำร้องต่าง ๆ", `/${code}`, "download"),
    ],
  },
} as const;
export type PageTemplate = keyof typeof PAGE_TEMPLATES;
export const isPageTemplate = (v: unknown): v is PageTemplate => typeof v === "string" && v in PAGE_TEMPLATES;

export function templateDoc(key: PageTemplate, code: string): Doc {
  return { type: "doc", content: PAGE_TEMPLATES[key].doc(code) };
}
