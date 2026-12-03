/** DMC import groups and choices — client-safe (PLAN §19.3). */

export type RowKind = "INITIAL" | "NEW" | "TRANSFER_IN" | "RETURNED" | "CONTINUE" | "REPEATED" | "CHANGED" | "UNCHANGED";

export const ROW_KIND: Record<RowKind, { text: string; hint: string }> = {
  INITIAL: { text: "ข้อมูลตั้งต้น", hint: "นำเข้าครั้งแรก — บันทึกทุกคนเป็นทะเบียนเริ่มต้น ไม่นับเป็นนักเรียนใหม่หรือย้ายเข้า" },
  NEW: { text: "นักเรียนใหม่", hint: "ไม่เคยมีในระบบ และอยู่ชั้นแรกของช่วงชั้น (อ.1/ป.1/ม.1/ม.4)" },
  TRANSFER_IN: { text: "ย้ายเข้า", hint: "ไม่เคยมีในระบบ และอยู่ชั้นอื่น" },
  RETURNED: { text: "กลับเข้าเรียน", hint: "เคยย้ายออก/ลาออก/พักการเรียน แล้วกลับมามีชื่อ" },
  CONTINUE: { text: "เรียนต่อช่วงชั้นใหม่", hint: "จบช่วงชั้นเดิมแล้วเรียนต่อที่โรงเรียนเดิม (เช่น ม.3 → ม.4)" },
  REPEATED: { text: "ซ้ำชั้น", hint: "ปีการศึกษาใหม่แต่อยู่ชั้นเดิม" },
  CHANGED: { text: "มีการเปลี่ยนแปลง", hint: "ย้ายห้อง เลื่อนชั้น หรือเปลี่ยนชื่อ-สกุล" },
  UNCHANGED: { text: "เหมือนเดิม", hint: "ไม่มีการเปลี่ยนแปลงที่สำคัญ" },
};

export type MissingAction = "KEEP" | "TRANSFERRED_OUT" | "DROPPED_OUT" | "GRADUATED";
export const MISSING_ACTIONS: Record<MissingAction, string> = {
  KEEP: "ยังเรียนอยู่ (ไม่เปลี่ยนสถานะ)",
  TRANSFERRED_OUT: "ย้ายออก",
  DROPPED_OUT: "ออกกลางคัน / ลาออก",
  GRADUATED: "จบการศึกษา",
};
