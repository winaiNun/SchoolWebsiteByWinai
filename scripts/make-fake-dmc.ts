/**
 * Fake DMC student file (PLAN §19.7) — same layout as the real export, made-up people.
 * Never use real student data in development.
 *
 *   npx tsx scripts/make-fake-dmc.ts --year 2569 --round 1 [--size 600] [--school 99999999]
 *   → data/samples/2569-1-student.xlsx
 *
 * The same population is simulated across years/rounds, so consecutive files contain promotions,
 * graduations (ม.3/ม.6 leave), transfers in/out, dropouts and room changes — every import case.
 */
import ExcelJS from "exceljs";
import { mkdirSync } from "node:fs";
import path from "node:path";

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const YEAR = Number(arg("year", "2569"));
const ROUND = Number(arg("round", "1"));
const SIZE = Number(arg("size", "600"));
const SCHOOL = arg("school", "99999999");
const SCHOOL_NAME = arg("name", "โรงเรียนตัวอย่าง (ข้อมูลปลอม)");

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, a: readonly T[]) => a[Math.floor(r() * a.length)];

const BOY = ["ธนกร", "ภูมิ", "ณัฐวุฒิ", "กิตติพัฒน์", "ปกรณ์", "ศุภชัย", "อนุชา", "วีรภัทร", "จิรายุ", "ธีรเดช", "พงศกร", "สิทธิชัย", "ชยพล", "ภาณุวัฒน์", "รัชพล", "อภิสิทธิ์"];
const GIRL = ["ณัฐธิดา", "กัญญาณัฐ", "พิมพ์ชนก", "ศิริพร", "ปวีณา", "อรอุมา", "ชนิดา", "ธัญญารัตน์", "สุภาวดี", "วรรณิศา", "จิราพร", "กมลชนก", "พัชราภา", "นภัสสร", "ภัทรวดี", "มณีรัตน์"];
const ADULT_M = ["สมชาย", "ประเสริฐ", "บุญมี", "สมศักดิ์", "วิชัย", "ทองดี", "สุรชัย", "มานพ"];
const ADULT_F = ["สมใจ", "บุญเรือน", "สุภาพ", "มาลี", "ทองใบ", "ประไพ", "วันเพ็ญ", "สมหญิง"];
const LAST = ["ใจดี", "ทองคำ", "ศรีสุข", "บุญมา", "แก้วกล้า", "สายทอง", "พรหมมา", "จันทร์เพ็ญ", "มั่นคง", "ดวงแก้ว", "สุขสวัสดิ์", "ทองมา", "ชัยมงคล", "ศรีวงศ์", "นามวงศ์", "ปัญญาดี"];
const JOBS = ["รับจ้าง", "เกษตรกร", "ค้าขาย", "ไม่มีอาชีพ", "รับราชการ", "ธุรกิจส่วนตัว", "พนักงานบริษัท", "อื่น ๆ"];
const PLACES = [
  ["ในเมือง", "เมืองตัวอย่าง"],
  ["หนองบัว", "เมืองตัวอย่าง"],
  ["โคกสูง", "บ้านทดสอบ"],
  ["ดอนแก้ว", "บ้านทดสอบ"],
  ["หัวทะเล", "เมืองตัวอย่าง"],
] as const;
const GUARD = ["มารดา", "มารดา", "มารดา", "บิดา", "ยาย", "ย่า", "ป้า", "ตา", "น้า"];

/** Valid-checksum fake Thai ID starting with 1 (people born after 1984). */
function fakeId(r: () => number) {
  const d = [1, ...Array.from({ length: 11 }, () => Math.floor(r() * 10))];
  const sum = d.reduce((s, x, i) => s + x * (13 - i), 0);
  return d.join("") + String((11 - (sum % 11)) % 10);
}

type Kid = {
  n: number;
  entryYear: number;
  entryGrade: number; // 1..6
  entryRound: number;
  leaveAt: number | null; // year*10+round when they leave early
  continues: boolean; // ม.3 → ม.4 in the same school
  male: boolean;
  id: string;
  code: string;
  first: string;
  last: string;
  birth: [number, number, number]; // d, m, BE year
  place: (typeof PLACES)[number];
  house: string;
  moo: string;
  guardian: string;
  jobs: [string, string, string];
  poor: boolean;
  blood: string;
  roomSeed: number;
};

// Population: cohorts entering ม.1 and ม.4 every year, a few transfer-ins in other grades
const kids: Kid[] = [];
const perGrade = Math.max(10, Math.round(SIZE / 6));
let n = 0;
// Fixed window (not relative to --year) so the same kid keeps the same entry year in every file
const FIRST_YEAR = 2560;
const LAST_YEAR = 2580;
if (YEAR < FIRST_YEAR + 6 || YEAR > LAST_YEAR) throw new Error(`--year must be ${FIRST_YEAR + 6}–${LAST_YEAR}`);
for (let y = FIRST_YEAR; y <= LAST_YEAR; y++) {
  const plan: [number, number, number][] = [
    [1, 1, perGrade],
    [4, 1, Math.round(perGrade * 0.25)], // new ม.4 from other schools
    [2, 2, Math.round(perGrade * 0.03)],
    [5, 1, Math.round(perGrade * 0.03)],
  ];
  for (const [grade, round, count] of plan) {
    for (let i = 0; i < count; i++) {
      const r = rng(1000 + n * 7919);
      const male = r() < 0.42;
      const birthBE = y - (grade + 11) - (r() < 0.7 ? 0 : 1);
      const roll = r();
      kids.push({
        n,
        entryYear: y,
        entryGrade: grade,
        entryRound: round,
        // ~4% leave early at a random later round
        leaveAt: roll < 0.04 ? (y + Math.floor(r() * 3)) * 10 + (r() < 0.5 ? 1 : 2) : null,
        continues: r() < 0.75,
        male,
        id: r() < 0.004 ? `G${String(Math.floor(r() * 1e12)).padStart(12, "0")}` : fakeId(r),
        code: String(10000 + n),
        first: pick(r, male ? BOY : GIRL),
        last: pick(r, LAST),
        birth: [1 + Math.floor(r() * 28), 1 + Math.floor(r() * 12), birthBE],
        place: pick(r, PLACES),
        house: `${1 + Math.floor(r() * 300)}${r() < 0.2 ? `/${1 + Math.floor(r() * 9)}` : ""}`,
        moo: String(1 + Math.floor(r() * 15)),
        guardian: pick(r, GUARD),
        jobs: [pick(r, JOBS), pick(r, JOBS), pick(r, JOBS)],
        poor: r() < 0.6,
        blood: r() < 0.9 ? "-" : pick(r, ["A", "B", "O", "O", "AB"]),
        roomSeed: Math.floor(r() * 1000),
      });
      n++;
    }
  }
}

const now = YEAR * 10 + ROUND;
const rooms = Math.max(1, Math.round(perGrade / 40));
const present = kids
  .map((k) => {
    const grade = k.entryGrade + (YEAR - k.entryYear);
    if (YEAR * 10 + ROUND < k.entryYear * 10 + k.entryRound) return null; // not yet enrolled
    if (grade < 1 || grade > 6) return null;
    if (k.entryGrade <= 3 && grade > 3 && !k.continues) return null; // finished ม.3 and went elsewhere
    if (k.leaveAt !== null && k.leaveAt <= now) return null;
    // room: stable within a stage, ~8% move each year
    const r = rng(k.roomSeed * 31 + YEAR);
    const room = 1 + ((k.roomSeed + (r() < 0.08 ? 1 : 0)) % rooms);
    return { k, grade, room };
  })
  .filter((x): x is { k: Kid; grade: number; room: number } => x !== null)
  .sort((a, b) => a.grade - b.grade || a.room - b.room || Number(a.k.code) - Number(b.k.code));

const HEAD = [
  "รหัสโรงเรียน", "ชื่อโรงเรียน", "เลขประจำตัวนักเรียน", "ชั้น", "ห้อง", "เลขประจำตัวนักเรียน", "เพศ", "คำนำหน้าชื่อ", "ชื่อ", "นามสกุล",
  "วันเกิด", "อายุ(ปี)", "น้ำหนัก", "ส่วนสูง", "กลุ่มเลือด", "ศาสนา", "เชื้อชาติ", "สัญชาติ", "บ้านเลขที่", "หมู่", "ถนน/ซอย", "ตำบล", "อำเภอ",
  "จังหวัด", "ชื่อผู้ปกครอง", "นามสกุลผู้ปกครอง", "อาชีพของผู้ปกครอง", "ความเกี่ยวข้องของผู้ปกครองกับนักเรียน", "ชื่อบิดา", "นามสกุลบิดา",
  "อาชีพของบิดา", "ชื่อมารดา", "นามสกุลมารดา", "อาชีพของมารดา", "ความด้อยโอกาส", "ยังไม่สามารถจำหน่ายได้ (3.1.8)",
];

async function main() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sheet1");
  const ce = YEAR - 543;
  const stamp = ROUND === 1 ? `${ce}-06-10` : ROUND === 2 ? `${ce}-11-10` : `${ce + 1}-03-31`;
  ws.addRow([`วันและเวลาที่สร้างรายงาน ${stamp} 08:30:00.000`]);
  ws.addRow(HEAD);
  for (const { k, grade, room } of present) {
    const r = rng(k.n * 13 + YEAR * 7 + ROUND);
    const age = YEAR - k.birth[2] - (ROUND === 1 && k.birth[1] > 6 ? 1 : 0);
    const big = grade >= 4 ? 1 : 0;
    const w = 30 + grade * 4 + r() * 18 + (k.male ? 4 : 0);
    const weight = r() < 0.1 ? Math.round(w * 10) / 10 : Math.round(w);
    const height = Math.round(138 + grade * 4 + r() * 14 + (k.male ? 5 : 0));
    const [gf, gl] = k.guardian === "บิดา" ? [pick(r, ADULT_M), k.last] : k.guardian === "มารดา" ? [pick(r, ADULT_F), k.last] : [pick(r, ADULT_F), pick(r, LAST)];
    ws.addRow([
      SCHOOL, SCHOOL_NAME, k.id, `ม.${grade}`, room, k.code, k.male ? "ช" : "ญ",
      k.male ? (big || age >= 15 ? "นาย" : "เด็กชาย") : big || age >= 15 ? "นางสาว" : "เด็กหญิง",
      k.first, k.last, `${String(k.birth[0]).padStart(2, "0")}/${String(k.birth[1]).padStart(2, "0")}/${k.birth[2]}`, age,
      weight, height, k.blood, "พุทธ", "ไทย", k.id.startsWith("G") ? "กัมพูชา" : "ไทย",
      k.house, k.moo, "-", k.place[0], k.place[1], "จังหวัดตัวอย่าง",
      gf, gl, k.jobs[0], k.guardian, pick(r, ADULT_M), k.last, k.jobs[1], pick(r, ADULT_F), k.last, k.jobs[2],
      k.poor ? "เด็กยากจน" : "-", "-",
    ]);
  }
  const dir = path.join(process.cwd(), "data", "samples");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${YEAR}-${ROUND}-student.xlsx`);
  await wb.xlsx.writeFile(file);
  console.log(`✓ ${path.relative(process.cwd(), file)} — ${present.length} นักเรียนปลอม (${rooms} ห้อง/ชั้น)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
