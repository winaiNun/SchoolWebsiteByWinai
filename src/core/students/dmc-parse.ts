import "server-only";
import ExcelJS from "exceljs";
import { parseGrade, type GradeKey } from "./grades";
import { encryptId, idHash, validGCode, validThaiId } from "./pii";

/**
 * Read a DMC student export (PLAN §19.1). Columns are found by header name, not position;
 * the two "เลขประจำตัวนักเรียน" columns are told apart by their values (13-digit/G-code = national ID).
 * Plain national IDs never leave this module: rows carry the ciphertext + blind index + last 4.
 */

export type Person3 = { firstName: string | null; lastName: string | null; occupation: string | null; relation?: string | null };

export type DmcRow = {
  line: number;
  idEnc: string;
  idHash: string;
  idLast4: string;
  studentCode: string;
  grade: GradeKey;
  room: number;
  gender: "MALE" | "FEMALE" | null;
  prefix: string | null;
  firstName: string;
  lastName: string;
  /** ISO date (CE) */
  birthDate: string | null;
  age: number | null;
  weight: number | null;
  height: number | null;
  bloodGroup: string | null;
  religion: string | null;
  ethnicity: string | null;
  nationality: string | null;
  houseNo: string | null;
  moo: string | null;
  road: string | null;
  subdistrict: string | null;
  district: string | null;
  province: string | null;
  guardian: Person3;
  father: Person3;
  mother: Person3;
  disadvantages: string[];
};

export type DmcError = { line: number; reason: string; name?: string };

export type DmcParsed = {
  rows: DmcRow[];
  errors: DmcError[];
  fileSchoolCode: string | null;
  year: number | null;
  round: number | null;
  /** from "วันและเวลาที่สร้างรายงาน …" */
  reportDate: string | null;
};

export class DmcFileError extends Error {}

const HEADERS = {
  schoolCode: "รหัสโรงเรียน",
  studentNo: "เลขประจำตัวนักเรียน",
  grade: "ชั้น",
  room: "ห้อง",
  gender: "เพศ",
  prefix: "คำนำหน้าชื่อ",
  firstName: "ชื่อ",
  lastName: "นามสกุล",
  birthDate: "วันเกิด",
  age: "อายุ(ปี)",
  weight: "น้ำหนัก",
  height: "ส่วนสูง",
  bloodGroup: "กลุ่มเลือด",
  religion: "ศาสนา",
  ethnicity: "เชื้อชาติ",
  nationality: "สัญชาติ",
  houseNo: "บ้านเลขที่",
  moo: "หมู่",
  road: "ถนน/ซอย",
  subdistrict: "ตำบล",
  district: "อำเภอ",
  province: "จังหวัด",
  gFirst: "ชื่อผู้ปกครอง",
  gLast: "นามสกุลผู้ปกครอง",
  gJob: "อาชีพของผู้ปกครอง",
  gRel: "ความเกี่ยวข้องของผู้ปกครองกับนักเรียน",
  fFirst: "ชื่อบิดา",
  fLast: "นามสกุลบิดา",
  fJob: "อาชีพของบิดา",
  mFirst: "ชื่อมารดา",
  mLast: "นามสกุลมารดา",
  mJob: "อาชีพของมารดา",
  disadvantage: "ความด้อยโอกาส",
} as const;
type Col = keyof typeof HEADERS;
const REQUIRED: Col[] = ["studentNo", "grade", "room", "firstName", "lastName"];

/** Normalise spaces (DMC uses \xa0) and treat "-" as empty. */
function clean(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  let s: string;
  if (typeof v === "object" && v !== null && "richText" in v) s = (v as { richText: { text: string }[] }).richText.map((t) => t.text).join("");
  else if (typeof v === "object" && v !== null && "text" in v) s = String((v as { text: unknown }).text);
  else if (v instanceof Date) s = v.toISOString();
  else s = String(v);
  s = s.replace(/[\s ]+/g, " ").trim();
  return s === "" || s === "-" ? null : s;
}
const num = (v: unknown) => {
  const s = clean(v);
  const n = s === null ? NaN : Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};

/** "15/05/2555" (BE) → "2012-05-15" (CE), checking the date exists. */
function beDate(v: unknown): string | null | "invalid" {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = clean(v);
  if (!s) return null;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return "invalid";
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ce = y > 2400 ? y - 543 : y;
  const date = new Date(Date.UTC(ce, mo - 1, d));
  if (date.getUTCFullYear() !== ce || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return "invalid";
  return date.toISOString().slice(0, 10);
}

/** "2568-1-student.xlsx" → { year: 2568, round: 1 } */
export function guessFromFileName(name: string) {
  const m = name.match(/(25\d\d)\D+([1-3])\D/);
  return m ? { year: Number(m[1]), round: Number(m[2]) } : { year: null, round: null };
}

const MAX_ROWS = 6000;

export async function parseDmc(buf: Buffer, fileName: string): Promise<DmcParsed> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
  } catch {
    throw new DmcFileError("อ่านไฟล์ไม่ได้ — ต้องเป็นไฟล์ .xlsx ที่ส่งออกจาก DMC");
  }
  const ws = wb.worksheets[0];
  if (!ws) throw new DmcFileError("ไฟล์ไม่มีแผ่นงาน");

  // Find the header row (within the first 10 rows)
  let headerRow = 0;
  let reportDate: string | null = null;
  for (let r = 1; r <= Math.min(10, ws.rowCount); r++) {
    const values = (ws.getRow(r).values as unknown[]).map(clean);
    const first = values.find(Boolean);
    const rep = first?.match(/สร้างรายงาน\s*(\d{4}-\d{2}-\d{2})/);
    if (rep) reportDate = rep[1];
    if (values.includes(HEADERS.grade) && values.includes(HEADERS.room) && values.includes(HEADERS.firstName)) {
      headerRow = r;
      break;
    }
  }
  if (!headerRow) throw new DmcFileError("ไม่พบหัวคอลัมน์ (ชั้น / ห้อง / ชื่อ) — ไฟล์นี้อาจไม่ใช่รายชื่อนักเรียนจาก DMC");

  const header = (ws.getRow(headerRow).values as unknown[]).map(clean);
  const col: Partial<Record<Col, number>> = {};
  const studentNoCols: number[] = [];
  header.forEach((h, i) => {
    if (!h) return;
    if (h === HEADERS.studentNo) studentNoCols.push(i);
    for (const [k, name] of Object.entries(HEADERS) as [Col, string][]) if (h === name && k !== "studentNo" && col[k] === undefined) col[k] = i;
  });
  if (studentNoCols.length) col.studentNo = studentNoCols[0];
  const missing = REQUIRED.filter((k) => col[k] === undefined);
  if (missing.length) throw new DmcFileError(`ไม่พบคอลัมน์: ${missing.map((k) => HEADERS[k]).join(", ")}`);

  // Which "เลขประจำตัวนักเรียน" column holds national IDs? Decide by sampling values.
  const sample = (i: number) => {
    let ids = 0;
    for (let r = headerRow + 1; r <= Math.min(headerRow + 50, ws.rowCount); r++) {
      const v = clean(ws.getRow(r).getCell(i).value);
      if (v && (/^\d{13}$/.test(v) || validGCode(v))) ids++;
    }
    return ids;
  };
  let idCol: number | undefined;
  let codeCol: number | undefined;
  if (studentNoCols.length >= 2) {
    const [a, b] = studentNoCols;
    [idCol, codeCol] = sample(a) >= sample(b) ? [a, b] : [b, a];
  } else {
    const nid = header.findIndex((h) => h === "เลขประจำตัวประชาชน");
    idCol = nid >= 0 ? nid : undefined;
    codeCol = studentNoCols[0];
  }
  if (idCol === undefined || codeCol === undefined) throw new DmcFileError("ไม่พบคอลัมน์เลขประจำตัวประชาชน / เลขประจำตัวนักเรียน");

  const rows: DmcRow[] = [];
  const errors: DmcError[] = [];
  const seenIds = new Set<string>();
  const seenCodes = new Set<string>();
  const schoolCodes = new Map<string, number>();
  const g = (row: ExcelJS.Row, k: Col) => (col[k] === undefined ? null : row.getCell(col[k]!).value);

  const last = Math.min(ws.rowCount, headerRow + MAX_ROWS);
  for (let r = headerRow + 1; r <= last; r++) {
    const row = ws.getRow(r);
    const firstName = clean(g(row, "firstName"));
    const lastName = clean(g(row, "lastName"));
    const rawId = clean(row.getCell(idCol).value)?.toUpperCase() ?? null;
    const studentCode = clean(row.getCell(codeCol).value);
    if (!firstName && !lastName && !rawId && !studentCode) continue; // blank line
    const name = [firstName, lastName].filter(Boolean).join(" ");
    const fail = (reason: string) => errors.push({ line: r, reason, name });

    if (!firstName || !lastName) { fail("ไม่มีชื่อหรือนามสกุล"); continue; }
    if (!rawId) { fail("ไม่มีเลขประจำตัวประชาชน"); continue; }
    if (!validThaiId(rawId) && !validGCode(rawId)) { fail("เลขประจำตัวประชาชนไม่ถูกต้อง (ผิดรูปแบบหรือเลขตรวจสอบไม่ตรง)"); continue; }
    if (seenIds.has(rawId)) { fail("เลขประจำตัวประชาชนซ้ำในไฟล์"); continue; }
    if (!studentCode || !/^[0-9A-Za-z-]{1,20}$/.test(studentCode)) { fail("เลขประจำตัวนักเรียนไม่ถูกต้อง"); continue; }
    if (seenCodes.has(studentCode)) { fail("เลขประจำตัวนักเรียนซ้ำในไฟล์"); continue; }
    const grade = parseGrade(g(row, "grade"));
    if (!grade) { fail(`อ่านชั้นไม่ได้ ("${clean(g(row, "grade")) ?? ""}")`); continue; }
    const room = num(g(row, "room"));
    if (room === null || !Number.isInteger(room) || room < 1 || room > 99) { fail("ห้องไม่ถูกต้อง"); continue; }
    const birth = beDate(g(row, "birthDate"));
    if (birth === "invalid") { fail("วันเกิดไม่ถูกต้อง (ต้องเป็น วว/ดด/ปปปป)"); continue; }

    seenIds.add(rawId);
    seenCodes.add(studentCode);
    const sc = clean(g(row, "schoolCode"));
    if (sc) schoolCodes.set(sc, (schoolCodes.get(sc) ?? 0) + 1);
    const sex = clean(g(row, "gender"));
    const weight = num(g(row, "weight"));
    const height = num(g(row, "height"));
    const blood = clean(g(row, "bloodGroup"))?.toUpperCase() ?? null;
    const dis = clean(g(row, "disadvantage"));

    rows.push({
      line: r,
      idEnc: encryptId(rawId),
      idHash: idHash(rawId),
      idLast4: rawId.slice(-4),
      studentCode,
      grade,
      room,
      gender: sex === "ช" || sex === "ชาย" ? "MALE" : sex === "ญ" || sex === "หญิง" ? "FEMALE" : null,
      prefix: clean(g(row, "prefix")),
      firstName,
      lastName,
      birthDate: birth,
      age: num(g(row, "age")),
      weight: weight && weight > 0 && weight < 300 ? weight : null,
      height: height && height > 30 && height < 250 ? height : null,
      bloodGroup: blood && /^(A|B|AB|O)$/.test(blood) ? blood : null,
      religion: clean(g(row, "religion")),
      ethnicity: clean(g(row, "ethnicity")),
      nationality: clean(g(row, "nationality")),
      houseNo: clean(g(row, "houseNo")),
      moo: clean(g(row, "moo")),
      road: clean(g(row, "road")),
      subdistrict: clean(g(row, "subdistrict")),
      district: clean(g(row, "district")),
      province: clean(g(row, "province")),
      guardian: { firstName: clean(g(row, "gFirst")), lastName: clean(g(row, "gLast")), occupation: clean(g(row, "gJob")), relation: clean(g(row, "gRel")) },
      father: { firstName: clean(g(row, "fFirst")), lastName: clean(g(row, "fLast")), occupation: clean(g(row, "fJob")) },
      mother: { firstName: clean(g(row, "mFirst")), lastName: clean(g(row, "mLast")), occupation: clean(g(row, "mJob")) },
      disadvantages: dis ? dis.split(/[,،]/).map((x) => x.trim()).filter(Boolean) : [],
    });
  }
  if (ws.rowCount > last) errors.push({ line: last + 1, reason: `ไฟล์ยาวเกิน ${MAX_ROWS} แถว — แถวที่เหลือไม่ได้อ่าน` });

  const fileSchoolCode = [...schoolCodes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { rows, errors, fileSchoolCode, ...guessFromFileName(fileName), reportDate };
}
