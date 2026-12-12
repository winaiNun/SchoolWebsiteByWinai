// FAKE daily line-up attendance for the fictional test school 1000000001: npm run db:seed:daily [-- --reset] [-- --days=30]
// Turns the module on, assigns 1–2 homeroom advisors per room (staff with a login first), and fills the
// last N school days: most students come, a few are often late, a few miss many days, two are absent
// several days in a row. On the latest school day some rooms are left unchecked (to show the reminder).
// Local development only — writes through the owner connection.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { bangkokToday, countCodes, dateValue, dayOfMonth, lastSchoolDays, monthStartIso } from "../src/core/attendance/daily-codes";

const SCHOOL_CODE = "1000000001";
const reset = process.argv.includes("--reset");
const days = Number(process.argv.find((a) => a.startsWith("--days="))?.split("=")[1] ?? 30);

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL! }) });

let seed = 20261212;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

const NOTES_SICK = ["ไข้หวัด ผู้ปกครองโทรแจ้ง", "ปวดท้อง ไปโรงพยาบาล", "ไม่สบาย มีใบรับรองแพทย์", "ตาแดง พักที่บ้าน"];
const NOTES_LEAVE = ["ไปงานบวชญาติ", "ไปธุระกับผู้ปกครองต่างจังหวัด", "งานศพญาติ", "ไปทำบัตรประชาชน"];

type Profile = { late: number; absent: number; sick: number; leave: number; activity: number };
const NORMAL: Profile = { late: 0.02, absent: 0.006, sick: 0.008, leave: 0.005, activity: 0.004 };
const OFTEN_LATE: Profile = { late: 0.18, absent: 0.01, sick: 0.01, leave: 0.005, activity: 0.004 };
const AT_RISK: Profile = { late: 0.06, absent: 0.14, sick: 0.02, leave: 0.02, activity: 0 };

function pickCode(p: Profile): string {
  const r = rnd();
  let acc = p.late;
  if (r < acc) return "L";
  if (r < (acc += p.absent)) return "A";
  if (r < (acc += p.sick)) return "S";
  if (r < (acc += p.leave)) return "K";
  if (r < (acc += p.activity)) return "E";
  return "P";
}

async function main() {
  const school = await prisma.school.findUnique({ where: { code: SCHOOL_CODE }, select: { id: true } });
  if (!school) throw new Error(`ไม่พบโรงเรียน ${SCHOOL_CODE}`);
  const schoolId = school.id;

  const existing = await prisma.dailyRoomCheck.count({ where: { schoolId } });
  if (existing > 0 && !reset) {
    console.log(`มีข้อมูลเช็คชื่อรายวันอยู่แล้ว ${existing} ห้อง-วัน — ใช้ --reset เพื่อสร้างใหม่`);
    return;
  }
  if (reset) {
    await prisma.dailyAttendanceNote.deleteMany({ where: { schoolId } });
    await prisma.dailyRoomCheck.deleteMany({ where: { schoolId } });
    await prisma.dailyAttendanceMonth.deleteMany({ where: { schoolId } });
    await prisma.classroomAdvisor.deleteMany({ where: { schoolId } });
  }

  // module on (depends on students) + default settings
  for (const key of ["students", "dailyAttendance"]) {
    await prisma.schoolModule.upsert({ where: { schoolId_module: { schoolId, module: key } }, create: { schoolId, module: key, enabled: true }, update: { enabled: true } });
  }
  const settings = await prisma.dailyAttendanceSettings.upsert({ where: { schoolId }, create: { schoolId }, update: {} });

  const year = (await prisma.academicYear.findFirst({ where: { schoolId, isCurrent: true } })) ?? (await prisma.academicYear.findFirst({ where: { schoolId }, orderBy: { year: "desc" } }));
  if (!year) throw new Error("ยังไม่มีปีการศึกษา");
  const rooms = await prisma.classroom.findMany({ where: { yearId: year.id }, orderBy: [{ grade: "asc" }, { room: "asc" }], select: { id: true } });

  // advisors: staff with a login first, then the rest; every room gets one, every other room a second
  const staff = await prisma.staff.findMany({ where: { schoolId, status: "ACTIVE" }, select: { id: true, userId: true }, orderBy: { createdAt: "asc" } });
  staff.sort((a, b) => Number(Boolean(b.userId)) - Number(Boolean(a.userId)));
  if (staff.length === 0) throw new Error("ยังไม่มีบุคลากร (npm run db:seed:staff)");
  const advisorRows: { schoolId: string; classroomId: string; staffId: string; slot: number }[] = [];
  let si = 0;
  rooms.forEach((r, i) => {
    const a1 = staff[si++ % staff.length];
    advisorRows.push({ schoolId, classroomId: r.id, staffId: a1.id, slot: 1 });
    if (i % 2 === 0) {
      const a2 = staff[si++ % staff.length];
      if (a2.id !== a1.id) advisorRows.push({ schoolId, classroomId: r.id, staffId: a2.id, slot: 2 });
    }
  });
  await prisma.classroomAdvisor.createMany({ data: advisorRows, skipDuplicates: true });
  const firstAdvisorUser = new Map(advisorRows.filter((a) => a.slot === 1).map((a) => [a.classroomId, staff.find((s) => s.id === a.staffId)?.userId ?? null]));

  // school days to fill (latest first is the "today" of the demo)
  const today = bangkokToday();
  const dates = lastSchoolDays(today, days, settings.schoolDays);
  const latest = dates.at(-1)!;
  const uncheckedOnLatest = new Set(rooms.filter(() => rnd() < 0.12).map((r) => r.id));

  const enrollments = await prisma.studentEnrollment.findMany({
    where: { yearId: year.id, student: { status: "ACTIVE" } },
    select: { studentId: true, classroomId: true },
  });
  const profileOf = new Map<string, Profile>();
  const streakStudents = new Set<string>();
  for (const e of enrollments) {
    const r = rnd();
    profileOf.set(e.studentId, r < 0.06 ? OFTEN_LATE : r < 0.09 ? AT_RISK : NORMAL);
  }
  enrollments.filter(() => rnd() < 0.002).forEach((e) => streakStudents.add(e.studentId));

  // build the month strings in memory
  const monthStr = new Map<string, string[]>(); // key studentId|month → chars
  const roomDay = new Map<string, string[]>(); // key classroomId|date → codes
  const notes: { schoolId: string; studentId: string; date: Date; note: string }[] = [];
  for (const d of dates) {
    const month = monthStartIso(d);
    const pos = dayOfMonth(d) - 1;
    for (const e of enrollments) {
      if (d === latest && uncheckedOnLatest.has(e.classroomId)) continue;
      let code = pickCode(profileOf.get(e.studentId)!);
      if (streakStudents.has(e.studentId) && dates.indexOf(d) >= dates.length - 4) code = "A";
      const k = `${e.studentId}|${month}`;
      const arr = monthStr.get(k) ?? Array.from({ length: 31 }, () => ".");
      arr[pos] = code;
      monthStr.set(k, arr);
      const rk = `${e.classroomId}|${d}`;
      roomDay.set(rk, [...(roomDay.get(rk) ?? []), code]);
      if ((code === "S" || code === "K") && rnd() < 0.6) {
        const list = code === "S" ? NOTES_SICK : NOTES_LEAVE;
        notes.push({ schoolId, studentId: e.studentId, date: dateValue(d), note: list[Math.floor(rnd() * list.length)] });
      }
    }
  }

  const monthRows = [...monthStr.entries()].map(([k, arr]) => {
    const [studentId, month] = k.split("|");
    return { schoolId, studentId, month: dateValue(month), days: arr.join("") };
  });
  for (let i = 0; i < monthRows.length; i += 2000) await prisma.dailyAttendanceMonth.createMany({ data: monthRows.slice(i, i + 2000), skipDuplicates: true });

  const checkRows = [...roomDay.entries()].map(([k, codes]) => {
    const [classroomId, d] = k.split("|");
    const c = countCodes(codes);
    const hh = 7 + Math.floor(rnd() * 2);
    const mm = Math.floor(rnd() * 60);
    // checkedAt in UTC: Bangkok time − 7h
    const checkedAt = new Date(`${d}T${String(hh - 7).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00Z`);
    return { schoolId, classroomId, date: dateValue(d), ...c, method: "TEACHER", checkedById: firstAdvisorUser.get(classroomId) ?? null, checkedAt };
  });
  for (let i = 0; i < checkRows.length; i += 2000) await prisma.dailyRoomCheck.createMany({ data: checkRows.slice(i, i + 2000), skipDuplicates: true });
  for (let i = 0; i < notes.length; i += 2000) await prisma.dailyAttendanceNote.createMany({ data: notes.slice(i, i + 2000), skipDuplicates: true });

  console.log(
    `✓ ครูที่ปรึกษา ${advisorRows.length} คน-ห้อง (${rooms.length} ห้อง) · ${dates.length} วันเรียน (${dates[0]} – ${latest}) · ` +
      `${monthRows.length.toLocaleString()} แถวรายเดือน (แทน ${(enrollments.length * dates.length).toLocaleString()} แถวรายวัน) · ` +
      `${checkRows.length.toLocaleString()} สรุปห้อง-วัน · หมายเหตุ ${notes.length} · วันล่าสุดยังไม่เช็ค ${uncheckedOnLatest.size} ห้อง`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
