import ExcelJS from "exceljs";
import { getSession } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import { byGrade, classLabel, gradeLabel } from "@/core/students/grades";
import { FIELD_GROUPS, isFieldGroup, type FieldGroup } from "@/core/students/meta";
import { decryptId } from "@/core/students/pii";
import { formatThaiDate } from "@/core/thai-date";

type Col = { header: string; width: number; get: (s: Row) => string | number | null };
type Row = Awaited<ReturnType<typeof load>>[number];

function load(schoolId: string, yearId: string, classroomId: string | null, withSnapshot: boolean) {
  return tenantDb(schoolId).studentEnrollment.findMany({
    where: { yearId, ...(classroomId && { classroomId }), student: { status: "ACTIVE" } },
    select: {
      number: true,
      classroom: { select: { id: true, grade: true, room: true } },
      student: {
        select: {
          studentCode: true,
          disadvantages: true,
          person: true,
          contacts: true,
          ...(withSnapshot && { snapshots: { orderBy: { import: { dataDate: "desc" } }, take: 1, select: { weightKg: true, heightCm: true } } }),
        },
      },
    },
  });
}

const contact = (r: Row, role: "GUARDIAN" | "FATHER" | "MOTHER") => r.student.contacts.find((c) => c.role === role);
const fullName = (c?: { firstName: string | null; lastName: string | null }) => (c ? [c.firstName, c.lastName].filter(Boolean).join(" ") || null : null);

const COLUMNS: Record<FieldGroup, Col[]> = {
  general: [
    { header: "เลขที่", width: 7, get: (r) => r.number },
    { header: "เลขประจำตัว", width: 12, get: (r) => r.student.studentCode },
    { header: "คำนำหน้า", width: 10, get: (r) => r.student.person.prefix },
    { header: "ชื่อ", width: 16, get: (r) => r.student.person.firstName },
    { header: "นามสกุล", width: 16, get: (r) => r.student.person.lastName },
    { header: "เพศ", width: 6, get: (r) => (r.student.person.gender === "MALE" ? "ชาย" : r.student.person.gender === "FEMALE" ? "หญิง" : null) },
    { header: "ชั้น", width: 7, get: (r) => gradeLabel(r.classroom.grade) },
    { header: "ห้อง", width: 6, get: (r) => r.classroom.room },
  ],
  private: [
    { header: "วันเกิด", width: 16, get: (r) => (r.student.person.birthDate ? formatThaiDate(r.student.person.birthDate) : null) },
    {
      header: "ที่อยู่",
      width: 40,
      get: (r) => {
        const p = r.student.person;
        return [p.houseNo, p.moo && `หมู่ ${p.moo}`, p.road, p.subdistrict && `ต.${p.subdistrict}`, p.district && `อ.${p.district}`, p.province && `จ.${p.province}`].filter(Boolean).join(" ") || null;
      },
    },
    { header: "ผู้ปกครอง", width: 22, get: (r) => fullName(contact(r, "GUARDIAN")) },
    { header: "ความเกี่ยวข้อง", width: 12, get: (r) => contact(r, "GUARDIAN")?.relation ?? null },
    { header: "อาชีพผู้ปกครอง", width: 14, get: (r) => contact(r, "GUARDIAN")?.occupation ?? null },
    { header: "บิดา", width: 22, get: (r) => fullName(contact(r, "FATHER")) },
    { header: "มารดา", width: 22, get: (r) => fullName(contact(r, "MOTHER")) },
  ],
  sensitive: [
    { header: "เลขประจำตัวประชาชน", width: 17, get: (r) => (r.student.person.nationalIdEnc ? decryptId(r.student.person.nationalIdEnc) : null) },
    { header: "ความด้อยโอกาส", width: 14, get: (r) => r.student.disadvantages.join(", ") || null },
    { header: "น้ำหนัก (กก.)", width: 10, get: (r) => (r.student.snapshots?.[0]?.weightKg ? Number(r.student.snapshots[0].weightKg) : null) },
    { header: "ส่วนสูง (ซม.)", width: 10, get: (r) => (r.student.snapshots?.[0]?.heightCm ? Number(r.student.snapshots[0].heightCm) : null) },
    { header: "กลุ่มเลือด", width: 8, get: (r) => r.student.person.bloodGroup },
  ],
};

// GET ?year=2569&class=<id>&groups=private&groups=sensitive → .xlsx (PLAN §19.6)
export async function GET(req: Request, ctx: RouteContext<"/[schoolCode]/manage/students/export">) {
  const { schoolCode } = await ctx.params;
  const school = await getSchoolByCode(schoolCode);
  const session = await getSession();
  if (!school || !session) return new Response("กรุณาเข้าสู่ระบบ", { status: 401 });
  const tdb = tenantDb(school.id);
  const [member, settings, mod] = await Promise.all([
    tdb.membership.findUnique({ where: { userId_schoolId: { userId: session.user.id, schoolId: school.id } }, select: { role: true } }),
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { studentExportGroups: true } }),
    tdb.schoolModule.findUnique({ where: { schoolId_module: { schoolId: school.id, module: "students" } }, select: { enabled: true } }),
  ]);
  if (!member || member.role === "STUDENT") return new Response("ไม่มีสิทธิ์", { status: 403 });
  if (!mod?.enabled) return new Response("ยังไม่ได้เปิดระบบนักเรียน", { status: 404 });

  const url = new URL(req.url);
  const allowed = member.role === "SCHOOL_ADMIN" ? (Object.keys(FIELD_GROUPS) as FieldGroup[]) : (settings?.studentExportGroups ?? ["general"]).filter(isFieldGroup);
  const asked = ["general", ...url.searchParams.getAll("groups")].filter(isFieldGroup);
  if (asked.some((g) => !allowed.includes(g))) return new Response("ไม่มีสิทธิ์ส่งออกข้อมูลกลุ่มนี้", { status: 403 });
  const groups = (Object.keys(FIELD_GROUPS) as FieldGroup[]).filter((g) => asked.includes(g));

  const year = await tdb.academicYear.findFirst({ where: { year: Number(url.searchParams.get("year")) || undefined }, orderBy: { year: "desc" }, select: { id: true, year: true } });
  if (!year) return new Response("ไม่พบปีการศึกษา", { status: 404 });
  const classParam = url.searchParams.get("class");
  const classroomId = classParam && /^[0-9a-f-]{36}$/i.test(classParam) ? classParam : null;

  const rows = await load(school.id, year.id, classroomId, groups.includes("sensitive"));
  rows.sort((a, b) => byGrade(a.classroom.grade, b.classroom.grade) || a.classroom.room - b.classroom.room || (a.number ?? 999) - (b.number ?? 999));
  const cols = groups.flatMap((g) => COLUMNS[g]);

  const wb = new ExcelJS.Workbook();
  wb.creator = school.name;
  const sheets = new Map<string, Row[]>();
  for (const r of rows) {
    const k = classLabel(r.classroom.grade, r.classroom.room);
    sheets.set(k, [...(sheets.get(k) ?? []), r]);
  }
  if (sheets.size === 0) sheets.set("ไม่มีข้อมูล", []);
  for (const [name, list] of sheets) {
    const ws = wb.addWorksheet(name.replace(/[\\/?*[\]:]/g, "-"), { views: [{ state: "frozen", ySplit: 2 }] });
    ws.addRow([`รายชื่อนักเรียน ${name} ปีการศึกษา ${year.year} — ${school.name}`]).font = { bold: true, size: 14 };
    const head = ws.addRow(cols.map((c) => c.header));
    head.font = { bold: true };
    head.eachCell((c) => {
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E7FF" } };
      c.border = { bottom: { style: "thin" } };
    });
    cols.forEach((c, i) => (ws.getColumn(i + 1).width = c.width));
    for (const r of list) ws.addRow(cols.map((c) => c.get(r)));
    ws.addRow([]);
    ws.addRow([`ข้อมูลส่วนบุคคล ใช้เพื่องานของโรงเรียนเท่านั้น · ส่งออกโดย ${session.user.name} ${formatThaiDate(new Date(), { time: true })}`]).font = { italic: true, color: { argb: "FF888888" } };
  }

  await tdb.auditLog.create({
    data: { schoolId: school.id, userId: session.user.id, action: "student.export", detail: { year: year.year, classroomId, groups, rows: rows.length } },
  });

  const buf = await wb.xlsx.writeBuffer();
  const label = classroomId && rows[0] ? classLabel(rows[0].classroom.grade, rows[0].classroom.room).replace("/", "-") : "ทุกห้อง";
  const name = `รายชื่อนักเรียน-${label}-${year.year}.xlsx`;
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="students-${year.year}.xlsx"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
