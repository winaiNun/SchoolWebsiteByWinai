import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { gradeToPoint } from "./grading";
import { classLabel } from "@/core/students/grades";
import { normalizeCourseAssessment, type ObecQualityLevel } from "./assessments";

/**
 * ผลการเรียนสะสม (ใบตรวจสอบ / ปพ.1 ฉบับไม่เป็นทางการ) for one student.
 * - final result = ผลหลังสอบแก้ตัว (remedialGrade) if any, else grade
 * - weight = หน่วยกิต; primary subjects without credits use ชั่วโมง/ปี ÷ 40 (40 ชม. = 1 หน่วยกิต)
 * - GPA / GPAX count only numeric results 0–4; ร / มส / ยังไม่มีผล are listed as pending and not counted
 * - publishedOnly: students see only terms whose results งานวัดผล has published
 */

export type TranscriptCourse = {
  code: string;
  name: string;
  kind: string; // CORE | ELECTIVE | ACTIVITY
  weight: number;
  creditsLabel: string;
  grade: string; // final result shown
  originalGrade: string | null; // set when the result came from a remedial exam
  gp: number | null;
  rtw: ObecQualityLevel | null;
  traits: ObecQualityLevel | null;
};

export type TranscriptTerm = {
  yearNum: number;
  termNumber: number;
  classLabel: string;
  rollNo: number | null;
  courses: TranscriptCourse[];
  registered: number;
  earned: number;
  gpa: number | null;
};

export type PendingItem = { yearNum: number; termNumber: number; code: string; name: string; grade: string };

export type Transcript = {
  terms: TranscriptTerm[];
  hiddenTerms: number;
  coreRegistered: number;
  coreEarned: number;
  electiveRegistered: number;
  electiveEarned: number;
  gpax: number | null;
  activityPass: number;
  activityTotal: number;
  pending: PendingItem[];
};

const KIND_ORDER: Record<string, number> = { CORE: 0, ELECTIVE: 1, ACTIVITY: 2 };
const round2 = (n: number) => Math.round(n * 100) / 100;
/** OBEC GPA: 2 decimals, truncated (not rounded) */
const gpa2 = (w: number, c: number) => (c > 0 ? Math.floor((w / c) * 100 + 1e-9) / 100 : null);

export async function buildTranscript(schoolId: string, studentId: string, opts: { publishedOnly: boolean }): Promise<Transcript> {
  const tdb = tenantDb(schoolId);
  const [rows, rooms] = await Promise.all([
    tdb.courseEnrollment.findMany({
      where: { studentId, status: "ENROLLED" },
      select: {
        grade: true,
        originalGrade: true,
        remedialGrade: true,
        assessments: true,
        offering: {
          select: {
            yearId: true,
            termNumber: true,
            year: { select: { year: true } },
            subject: { select: { code: true, nameTh: true, kind: true, credits: true, hoursPerYear: true } },
          },
        },
      },
    }),
    tdb.studentEnrollment.findMany({
      where: { studentId },
      select: { yearId: true, number: true, classroom: { select: { grade: true, room: true } } },
    }),
  ]);

  const pairs = [...new Map(rows.map((r) => [`${r.offering.yearId}:${r.offering.termNumber}`, r.offering])).values()];
  const published = new Set<string>();
  if (opts.publishedOnly && pairs.length) {
    const wins = await tdb.gradingWindow.findMany({
      where: { OR: pairs.map((p) => ({ yearId: p.yearId, termNumber: p.termNumber })), resultsPublished: true },
      select: { yearId: true, termNumber: true },
    });
    for (const w of wins) published.add(`${w.yearId}:${w.termNumber}`);
  }
  const roomOf = new Map(rooms.map((r) => [r.yearId, r]));

  const termMap = new Map<string, TranscriptTerm>();
  const hiddenKeys = new Set<string>();
  for (const r of rows) {
    const o = r.offering;
    const key = `${o.yearId}:${o.termNumber}`;
    if (opts.publishedOnly && !published.has(key)) {
      hiddenKeys.add(key);
      continue;
    }
    let t = termMap.get(key);
    if (!t) {
      const room = roomOf.get(o.yearId);
      t = {
        yearNum: o.year.year,
        termNumber: o.termNumber,
        classLabel: room ? classLabel(room.classroom.grade, room.classroom.room) : "",
        rollNo: room?.number ?? null,
        courses: [],
        registered: 0,
        earned: 0,
        gpa: null,
      };
      termMap.set(key, t);
    }
    const s = o.subject;
    const credits = s.credits !== null ? Number(s.credits) : 0;
    const weight = s.kind === "ACTIVITY" ? 0 : credits > 0 ? credits : s.hoursPerYear ? round2(s.hoursPerYear / 40) : 0;
    const final = r.remedialGrade || r.grade || "";
    const a = normalizeCourseAssessment(r.assessments);
    t.courses.push({
      code: s.code,
      name: s.nameTh,
      kind: s.kind,
      weight,
      creditsLabel: s.kind === "ACTIVITY" ? "-" : credits > 0 ? credits.toFixed(1) : s.hoursPerYear ? `${s.hoursPerYear} ชม.` : "-",
      grade: final,
      originalGrade: r.remedialGrade && r.originalGrade ? r.originalGrade : null,
      gp: s.kind === "ACTIVITY" ? null : gradeToPoint(final),
      rtw: a.rtw ?? null,
      traits: a.traitsSummary ?? null,
    });
  }

  const terms = [...termMap.values()].sort((a, b) => a.yearNum - b.yearNum || a.termNumber - b.termNumber);

  let w = 0;
  let c = 0;
  const out: Transcript = {
    terms,
    hiddenTerms: hiddenKeys.size,
    coreRegistered: 0,
    coreEarned: 0,
    electiveRegistered: 0,
    electiveEarned: 0,
    gpax: null,
    activityPass: 0,
    activityTotal: 0,
    pending: [],
  };
  for (const t of terms) {
    t.courses.sort((a, b) => (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) || a.code.localeCompare(b.code, "th"));
    let tw = 0;
    let tc = 0;
    for (const x of t.courses) {
      if (x.kind === "ACTIVITY") {
        out.activityTotal++;
        if (x.grade === "ผ") out.activityPass++;
        else out.pending.push({ yearNum: t.yearNum, termNumber: t.termNumber, code: x.code, name: x.name, grade: x.grade || "ยังไม่มีผล" });
        continue;
      }
      t.registered += x.weight;
      const passed = x.gp !== null && x.gp >= 1;
      if (passed) t.earned += x.weight;
      if (x.kind === "CORE") {
        out.coreRegistered += x.weight;
        if (passed) out.coreEarned += x.weight;
      } else {
        out.electiveRegistered += x.weight;
        if (passed) out.electiveEarned += x.weight;
      }
      if (x.gp !== null && x.weight > 0) {
        tw += x.gp * x.weight;
        tc += x.weight;
      }
      if (!passed) out.pending.push({ yearNum: t.yearNum, termNumber: t.termNumber, code: x.code, name: x.name, grade: x.grade || "ยังไม่มีผล" });
    }
    t.registered = round2(t.registered);
    t.earned = round2(t.earned);
    t.gpa = gpa2(tw, tc);
    w += tw;
    c += tc;
  }
  out.gpax = gpa2(w, c);
  for (const k of ["coreRegistered", "coreEarned", "electiveRegistered", "electiveEarned"] as const) out[k] = round2(out[k]);
  return out;
}
