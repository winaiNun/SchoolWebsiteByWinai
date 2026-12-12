"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { ATTENDANCE_STATUS_META, computeObecGrade, GRADE_CHOICES, gradeToPoint, type AttendanceStatus } from "@/core/academic/grading";
import { computeRemedialGrade, REMEDIAL_ELIGIBLE_GRADES, resolveEffectiveGradingAccess } from "@/core/academic/grading-window";
import { normalizeCourseAssessment } from "@/core/academic/assessments";
import {
  evaluateActivity,
  guessActivityTemplate,
  normalizeActivityChecks,
  normalizeActivityConfig,
  normalizeActivityTemplates,
} from "@/core/academic/activity";
import {
  normalizeScoringConfig,
  normalizeUnitScores,
  sumUnitScores,
  validateScoringConfig,
  type ScoringConfig,
} from "@/core/academic/scoring";
import {
  parseAndValidateGradebookExcel,
  type ExcelValidationReport,
  type ExcelValidatedRow,
} from "@/core/academic/gradebook-excel";
import { Prisma } from "@/generated/prisma/client";

export type GradebookState = { ok?: string; error?: string };
export type ExcelPreviewState = { report?: ExcelValidationReport; error?: string };
const UUID = /^[0-9a-f-]{36}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function requireOfferingTeacherOrAcademic(schoolCode: string, offeringId: string) {
  const ctx = await requireSchoolMember(schoolCode);
  const access = await getAcademicAccess(ctx.school.id);
  if (!access.any) throw new Error("ยังไม่ได้เปิดสิทธิ์ใช้งานฝ่ายบริหารวิชาการ");
  if (canManageAcademic(ctx.membership)) return ctx;

  // Normal teacher: allowed only if they are the assigned teacher of this offering
  const allowed = await tenantTx(ctx.school.id, async (tx) => {
    const staff = await tx.staff.findUnique({ where: { userId: ctx.session.user.id }, select: { id: true } });
    if (!staff) return false;
    const off = await tx.courseOffering.findUnique({ where: { id: offeringId }, select: { teacherId: true } });
    return Boolean(off && off.teacherId === staff.id);
  });
  if (!allowed) throw new Error("คุณไม่มีสิทธิ์บันทึกคะแนนหรือเช็คชื่อในรายวิชานี้ (เฉพาะครูผู้สอนที่ได้รับมอบหมาย)");
  return ctx;
}

/**
 * 1-click Bulk Course Enrollment:
 * Links all ACTIVE students in each classroom (StudentEnrollment) to all CourseOfferings for that classroom in the given year & term.
 * Safe to run repeatedly — uses skipDuplicates so existing grades/scores are never overwritten.
 */
export async function syncCourseEnrollments(
  schoolCode: string,
  _prev: GradebookState,
  form: FormData,
): Promise<GradebookState> {
  const ctx = await requireSchoolMember(schoolCode);
  if (!canManageAcademic(ctx.membership)) {
    return { error: "เฉพาะผู้ดูแลระบบหรือฝ่ายวิชาการที่ได้รับมอบหมายเท่านั้นที่สั่งลงทะเบียนทั้งโรงเรียนได้" };
  }
  const access = await getAcademicAccess(ctx.school.id);
  if (!access.any) return { error: "ยังไม่ได้เปิดสิทธิ์ใช้งานฝ่ายบริหารวิชาการ" };
  const { school } = ctx;
  const yearId = String(form.get("yearId") ?? "");
  const termNumber = Number(form.get("termNumber") ?? 1);
  const classroomId = String(form.get("classroomId") ?? "").trim() || null;

  if (!UUID.test(yearId) || ![0, 1, 2].includes(termNumber)) {
    return { error: "กรุณาเลือกปีการศึกษาและภาคเรียนให้ถูกต้อง" };
  }
  if (classroomId && !UUID.test(classroomId)) return { error: "ห้องเรียนไม่ถูกต้อง" };

  const res = await tenantTx(
    school.id,
    async (tx) => {
      const offerings = await tx.courseOffering.findMany({
        where: { yearId, termNumber, ...(classroomId ? { classroomId } : {}) },
        select: { id: true, classroomId: true },
      });
      if (offerings.length === 0) {
        return { error: "ยังไม่มีรายวิชาที่เปิดสอนในภาคเรียนนี้ กรุณาเปิดรายวิชาในงานหลักสูตรก่อน" };
      }

      const roomIds = [...new Set(offerings.map((o) => o.classroomId))];
      const studentEnrollments = await tx.studentEnrollment.findMany({
        where: { yearId, classroomId: { in: roomIds }, student: { status: "ACTIVE" } },
        select: { studentId: true, classroomId: true },
      });
      if (studentEnrollments.length === 0) {
        return { error: "ยังไม่มีรายชื่อนักเรียนในห้องเรียนของปีการศึกษานี้" };
      }

      const studentsByRoom = new Map<string, string[]>();
      for (const se of studentEnrollments) {
        const list = studentsByRoom.get(se.classroomId) ?? [];
        list.push(se.studentId);
        studentsByRoom.set(se.classroomId, list);
      }

      const rows: {
        schoolId: string;
        yearId: string;
        termNumber: number;
        offeringId: string;
        studentId: string;
      }[] = [];
      for (const o of offerings) {
        const sids = studentsByRoom.get(o.classroomId) ?? [];
        for (const studentId of sids) {
          rows.push({ schoolId: school.id, yearId, termNumber, offeringId: o.id, studentId });
        }
      }

      // Insert in chunks of 2000 for large schools (e.g. 2,600 students × 14 subjects = 36,400 rows)
      let inserted = 0;
      const CHUNK = 2000;
      for (let i = 0; i < rows.length; i += CHUNK) {
        const batch = rows.slice(i, i + CHUNK);
        const r = await tx.courseEnrollment.createMany({ data: batch, skipDuplicates: true });
        inserted += r.count;
      }

      return {
        ok: `ลงทะเบียนเรียนสำเร็จ: เพิ่มใหม่ ${inserted.toLocaleString("th-TH")} รายการ (ครอบคลุม ${offerings.length.toLocaleString("th-TH")} วิชา × ${studentEnrollments.length.toLocaleString("th-TH")} นักเรียน)`,
      };
    },
    { timeoutMs: 60_000 },
  );

  if (res.error) return res;
  revalidatePath(`/${schoolCode}/manage/academic`, "layout");
  return res;
}

/** Save daily/period attendance for a course offering in one transaction. */
export async function saveAttendanceBatch(
  schoolCode: string,
  _prev: GradebookState,
  form: FormData,
): Promise<GradebookState> {
  const offeringId = String(form.get("offeringId") ?? "");
  if (!UUID.test(offeringId)) return { error: "ไม่พบรายวิชาที่เลือก" };
  const { school, session } = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);
  const dateStr = String(form.get("date") ?? "");
  const fallbackPeriod = Math.max(0, Math.min(12, Math.floor(Number(form.get("periodNo") ?? 0))));
  let periodNos: number[] = [fallbackPeriod];
  const periodNosRaw = String(form.get("periodNos") ?? "").trim();
  if (periodNosRaw) {
    try {
      const parsed = JSON.parse(periodNosRaw);
      if (Array.isArray(parsed)) {
        const clean = [...new Set(parsed.map((n) => Math.floor(Number(n))).filter((n) => Number.isFinite(n) && n >= 0 && n <= 12))];
        if (clean.length > 0) periodNos = clean;
      }
    } catch {
      // fallback to single periodNo
    }
  }
  const payloadRaw = String(form.get("entries") ?? "[]");

  if (!DATE_RE.test(dateStr)) return { error: "กรุณาเลือกวันที่เช็คชื่อให้ถูกต้อง" };

  let entries: { studentId: string; status: string; note?: string }[];
  try {
    entries = JSON.parse(payloadRaw);
    if (!Array.isArray(entries) || entries.length === 0) return { error: "ไม่มีรายชื่อนักเรียนให้เช็คชื่อ" };
  } catch {
    return { error: "ข้อมูลเช็คชื่อไม่ถูกต้อง" };
  }

  const date = new Date(`${dateStr}T00:00:00Z`);
  await tenantTx(school.id, async (tx) => {
    const offering = await tx.courseOffering.findUnique({ where: { id: offeringId }, select: { id: true } });
    if (!offering) throw new Error("ไม่พบรายวิชา");

    for (const periodNo of periodNos) {
      for (const e of entries) {
        if (!UUID.test(e.studentId)) continue;
        const status: AttendanceStatus = e.status in ATTENDANCE_STATUS_META ? (e.status as AttendanceStatus) : "PRESENT";
        const note = e.note ? String(e.note).trim().slice(0, 120) : null;
        await tx.attendanceRecord.upsert({
          where: { offeringId_studentId_date_periodNo: { offeringId, studentId: e.studentId, date, periodNo } },
          create: {
            schoolId: school.id,
            offeringId,
            studentId: e.studentId,
            date,
            periodNo,
            status,
            note,
            recordedById: session.user.id,
          },
          update: {
            status,
            note,
            recordedById: session.user.id,
          },
        });
      }
    }
  });

  revalidatePath(`/${schoolCode}/manage/academic/gradebook`);
  const periodLabel = periodNos.length === 1 && periodNos[0] === 0 ? "รายวัน" : `คาบ ${periodNos.join(", ")}`;
  return { ok: `บันทึกเช็คชื่อ (${periodLabel} · ${entries.length} คน) เรียบร้อยแล้ว` };
}

/** Save ปพ.5 scores & OBEC grades for a course offering in one transaction. */
export async function saveGradesBatch(
  schoolCode: string,
  _prev: GradebookState,
  form: FormData,
): Promise<GradebookState> {
  const offeringId = String(form.get("offeringId") ?? "");
  if (!UUID.test(offeringId)) return { error: "ไม่พบรายวิชาที่เลือก" };
  const { school } = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);
  const payloadRaw = String(form.get("grades") ?? "[]");

  let items: {
    enrollmentId: string;
    unitScores?: Record<string, string>;
    collect: string;
    midterm: string;
    final: string;
    overrideGrade: string;
    note: string;
  }[];
  try {
    items = JSON.parse(payloadRaw);
    if (!Array.isArray(items) || items.length === 0) return { error: "ไม่มีรายการคะแนนให้บันทึก" };
  } catch {
    return { error: "ข้อมูลคะแนนไม่ถูกต้อง" };
  }

  // A score outside 0..full mark used to be saved as empty (silently wiping the cell).
  // Now any bad cell rejects the whole save and says which student / column.
  type ScoreIssue = { enrollmentId: string; column: string; value: string; max: number };
  const issues: ScoreIssue[] = [];
  const parseScore = (raw: string, max: number, enrollmentId: string, column: string): number | null => {
    const s = String(raw ?? "").trim();
    if (!s) return null;
    const n = Number(s);
    if (!Number.isFinite(n) || n < 0 || n > max) {
      issues.push({ enrollmentId, column, value: s, max });
      return null;
    }
    return Math.round(n * 100) / 100;
  };
  class ScoreRangeError extends Error {}
  class ActivitySheetError extends Error {}

  let saved = 0;
  const ctx = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);
  const isAdmin = canManageAcademic(ctx.membership);
  try {
    await tenantTx(school.id, async (tx) => {
      const offering = await tx.courseOffering.findUnique({
        where: { id: offeringId },
        include: { subject: { select: { kind: true } } },
      });
      if (!offering) throw new Error("ไม่พบรายวิชา");
      const isActivity = offering.subject.kind === "ACTIVITY";
      if (isActivity && offering.activityConfig) throw new ActivitySheetError();
      const cfg = normalizeScoringConfig(offering.scoringConfig);

      // Server-side enforcement of Measurement Open/Close Windows (+ Per-Teacher/Offering Override)
      const [globalWin, teacherOv, offeringOv] = await Promise.all([
        tx.gradingWindow.findUnique({ where: { yearId_termNumber: { yearId: offering.yearId, termNumber: offering.termNumber } } }),
        offering.teacherId
          ? tx.gradingOverride.findFirst({
              where: { yearId: offering.yearId, termNumber: offering.termNumber, staffId: offering.teacherId, offeringId: null },
              orderBy: { createdAt: "desc" },
            })
          : Promise.resolve(null),
        tx.gradingOverride.findFirst({
          where: { yearId: offering.yearId, termNumber: offering.termNumber, offeringId: offering.id },
          orderBy: { createdAt: "desc" },
        }),
      ]);
      const eff = resolveEffectiveGradingAccess({ globalWindow: globalWin, teacherOverride: teacherOv, offeringOverride: offeringOv });
      const allowCollect = isAdmin || eff.collectOpen;
      const allowMidterm = isAdmin || eff.midtermOpen;
      const allowFinal = isAdmin || eff.finalOpen;

      const existingRows = await tx.courseEnrollment.findMany({
        where: { offeringId },
        select: {
          id: true,
          unitScores: true,
          scoreCollect: true,
          scoreMidterm: true,
          scoreFinal: true,
          locked: true,
          student: { select: { studentCode: true, person: { select: { firstName: true, lastName: true } } } },
        },
      });
      const existingMap = new Map(existingRows.map((r) => [r.id, r]));
      const pending: (() => Promise<unknown>)[] = [];

      for (const item of items) {
        if (!UUID.test(item.enrollmentId)) continue;
        const prev = existingMap.get(item.enrollmentId);
        if (!prev || prev.locked) continue;

        let cleanUnitScores: Record<string, number | null> | undefined;
        let collect: number | null;
        if (allowCollect) {
          if (item.unitScores && cfg.units.length > 0) {
            cleanUnitScores = {};
            for (const u of cfg.units) {
              cleanUnitScores[u.id] = parseScore(item.unitScores[u.id] ?? "", u.maxScore, item.enrollmentId, u.name);
            }
            collect = sumUnitScores(cfg.units, cleanUnitScores);
          } else {
            collect = parseScore(item.collect, cfg.collectMax, item.enrollmentId, "คะแนนเก็บ");
          }
        } else {
          collect = prev.scoreCollect !== null ? Number(prev.scoreCollect) : null;
        }

        const midterm = allowMidterm ? parseScore(item.midterm, cfg.midtermMax, item.enrollmentId, "กลางภาค") : prev.scoreMidterm !== null ? Number(prev.scoreMidterm) : null;
        const final = allowFinal ? parseScore(item.final, cfg.finalMax, item.enrollmentId, "ปลายภาค") : prev.scoreFinal !== null ? Number(prev.scoreFinal) : null;
        const hasAnyScore = collect !== null || midterm !== null || final !== null;
        const total = hasAnyScore ? Math.min(100, Math.round(((collect ?? 0) + (midterm ?? 0) + (final ?? 0)) * 100) / 100) : null;

        let grade: string | null = null;
        let gradePoint: number | null = null;
        const override = String(item.overrideGrade ?? "").trim();
        if (override && (GRADE_CHOICES as readonly string[]).includes(override)) {
          grade = override;
          gradePoint = gradeToPoint(override);
        } else if (total !== null) {
          const computed = computeObecGrade(total, isActivity);
          grade = computed.grade;
          gradePoint = computed.gradePoint;
        }

        pending.push(() =>
          tx.courseEnrollment.updateMany({
            where: { id: item.enrollmentId, offeringId, locked: false },
            data: {
              ...(allowCollect && cleanUnitScores ? { unitScores: cleanUnitScores as Prisma.InputJsonValue } : {}),
              scoreCollect: collect,
              scoreMidterm: midterm,
              scoreFinal: final,
              scoreTotal: total,
              grade,
              gradePoint,
              note: item.note ? String(item.note).trim().slice(0, 120) : null,
            },
          }),
        );
      }

      // validate every row first, write only when all scores are within range
      if (issues.length) {
        const lines = issues.slice(0, 5).map((i) => {
          const st = existingMap.get(i.enrollmentId)?.student;
          const who = st ? `${st.studentCode} ${st.person.firstName} ${st.person.lastName}` : "นักเรียน";
          return `${who} · ${i.column} = ${i.value} (เต็ม ${i.max})`;
        });
        throw new ScoreRangeError(
          `ยังไม่บันทึก — มีคะแนนไม่ถูกต้อง ${issues.length} ช่อง (ต้องอยู่ระหว่าง 0 ถึงคะแนนเต็ม): ${lines.join(" | ")}${issues.length > 5 ? ` และอีก ${issues.length - 5} ช่อง` : ""}`,
        );
      }
      for (const write of pending) {
        await write();
        saved++;
      }
    });
  } catch (e) {
    if (e instanceof ScoreRangeError) return { error: e.message };
    if (e instanceof ActivitySheetError) return { error: "วิชากิจกรรมนี้ใช้ตารางเกณฑ์ ผ/มผ แล้ว — บันทึกจากตารางเกณฑ์แทน" };
    throw e;
  }

  revalidatePath(`/${schoolCode}/manage/academic/gradebook`);
  return { ok: `บันทึกคะแนนและเกรด ปพ.5 เรียบร้อยแล้ว (${saved} คน)` };
}

/**
 * Save per-unit scoring structure for a CourseOffering.
 * - Regular Teacher: can freely edit units (sum must equal current collectMax), CANNOT alter midtermMax/finalMax directly.
 * - Academic Admin / Measurement: can edit both overall ratio (collectMax/midtermMax/finalMax = 100) AND units.
 */
export async function saveScoringStructure(
  schoolCode: string,
  _prev: GradebookState,
  form: FormData,
): Promise<GradebookState> {
  const offeringId = String(form.get("offeringId") ?? "");
  if (!UUID.test(offeringId)) return { error: "ไม่พบรายวิชา" };
  const ctx = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);
  const isAcademicAdmin = canManageAcademic(ctx.membership);

  let incoming: ScoringConfig;
  try {
    incoming = normalizeScoringConfig(JSON.parse(String(form.get("scoringConfig") ?? "{}")));
  } catch {
    return { error: "ข้อมูลโครงสร้างคะแนนไม่ถูกต้อง" };
  }

  const res = await tenantTx(ctx.school.id, async (tx) => {
    const offering = await tx.courseOffering.findUnique({ where: { id: offeringId }, select: { scoringConfig: true } });
    if (!offering) return { error: "ไม่พบรายวิชา" };
    const current = normalizeScoringConfig(offering.scoringConfig);

    // Non-admin teachers keep the registrar-approved collectMax / midtermMax / finalMax
    const effective: ScoringConfig = isAcademicAdmin
      ? incoming
      : {
          collectMax: current.collectMax,
          midtermMax: current.midtermMax,
          finalMax: current.finalMax,
          units: incoming.units,
        };

    const check = validateScoringConfig(effective);
    if (!check.ok) return { error: check.error };

    await tx.courseOffering.update({
      where: { id: offeringId },
      data: { scoringConfig: effective as unknown as Prisma.InputJsonValue },
    });
    return {
      ok: `บันทึกโครงสร้างคะแนนแล้ว (${effective.units.length} หน่วย = ${effective.collectMax} · กลางภาค ${effective.midtermMax} · ปลายภาค ${effective.finalMax})`,
    };
  });

  if (res.error) return res;
  revalidatePath(`/${schoolCode}/manage/academic/gradebook`);
  return res;
}

/** Copy this offering's unit structure to all other classrooms of the same subject in the same year & term (for this teacher). */
export async function copyScoringUnitsToSameSubject(
  schoolCode: string,
  _prev: GradebookState,
  form: FormData,
): Promise<GradebookState> {
  const offeringId = String(form.get("offeringId") ?? "");
  if (!UUID.test(offeringId)) return { error: "ไม่พบรายวิชา" };
  const ctx = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);
  const isAcademicAdmin = canManageAcademic(ctx.membership);

  const res = await tenantTx(ctx.school.id, async (tx) => {
    const src = await tx.courseOffering.findUnique({
      where: { id: offeringId },
      select: { id: true, yearId: true, termNumber: true, subjectId: true, teacherId: true, scoringConfig: true },
    });
    if (!src) return { error: "ไม่พบรายวิชาต้นทาง" };
    const cfg = normalizeScoringConfig(src.scoringConfig);
    const check = validateScoringConfig(cfg);
    if (!check.ok) return { error: check.error };

    const updated = await tx.courseOffering.updateMany({
      where: {
        yearId: src.yearId,
        termNumber: src.termNumber,
        subjectId: src.subjectId,
        id: { not: src.id },
        ...(!isAcademicAdmin && src.teacherId ? { teacherId: src.teacherId } : {}),
      },
      data: { scoringConfig: cfg as unknown as Prisma.InputJsonValue },
    });
    return { ok: `คัดลอกโครงสร้างหน่วยไปยังห้องเรียนอื่นที่สอนวิชาเดียวกันแล้ว ${updated.count} ห้อง` };
  });

  if (res.error) return res;
  revalidatePath(`/${schoolCode}/manage/academic/gradebook`);
  return res;
}

/** Teacher submits a request to Measurement/Registrar to change Midterm/Final scoring ratio. */
export async function requestRatioChange(
  schoolCode: string,
  _prev: GradebookState,
  form: FormData,
): Promise<GradebookState> {
  const offeringId = String(form.get("offeringId") ?? "");
  if (!UUID.test(offeringId)) return { error: "ไม่พบรายวิชา" };
  const ctx = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);

  const collectMax = Math.round(Number(form.get("collectMax") ?? 60));
  const midtermMax = Math.round(Number(form.get("midtermMax") ?? 20));
  const finalMax = Math.round(Number(form.get("finalMax") ?? 20));
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300) || null;

  if (collectMax < 0 || midtermMax < 0 || finalMax < 0 || collectMax + midtermMax + finalMax !== 100) {
    return { error: `สัดส่วนคะแนนรวมต้องเท่ากับ 100 พอดี (ขณะนี้ ${collectMax + midtermMax + finalMax})` };
  }

  await tenantTx(ctx.school.id, async (tx) => {
    await tx.scoreRatioRequest.create({
      data: {
        schoolId: ctx.school.id,
        offeringId,
        requestedByUserId: ctx.session.user.id,
        collectMax,
        midtermMax,
        finalMax,
        reason,
      },
    });
  });

  revalidatePath(`/${schoolCode}/manage/academic/gradebook`);
  return { ok: `ส่งคำขอปรับสัดส่วน (${collectMax}:${midtermMax}:${finalMax}) แจ้งงานวัดผล/ทะเบียนแล้ว` };
}

/** Academic Admin / Measurement approves or rejects a teacher's Midterm/Final ratio change request. */
export async function reviewRatioRequest(
  schoolCode: string,
  _prev: GradebookState,
  form: FormData,
): Promise<GradebookState> {
  const ctx = await requireSchoolMember(schoolCode);
  if (!canManageAcademic(ctx.membership)) return { error: "เฉพาะงานวัดผล/ฝ่ายวิชาการเท่านั้นที่อนุมัติได้" };
  const requestId = String(form.get("requestId") ?? "");
  const decision = String(form.get("decision") ?? "");
  if (!UUID.test(requestId) || !["APPROVED", "REJECTED"].includes(decision)) {
    return { error: "คำสั่งไม่ถูกต้อง" };
  }

  const res = await tenantTx(ctx.school.id, async (tx) => {
    const req = await tx.scoreRatioRequest.findUnique({
      where: { id: requestId },
      include: { offering: { select: { id: true, scoringConfig: true } } },
    });
    if (!req || req.status !== "PENDING") return { error: "คำขอนี้ถูกดำเนินการไปแล้ว" };

    await tx.scoreRatioRequest.update({
      where: { id: requestId },
      data: { status: decision, reviewedByUserId: ctx.session.user.id, reviewedAt: new Date() },
    });

    if (decision === "APPROVED") {
      const cur = normalizeScoringConfig(req.offering.scoringConfig);
      // Adjust units gracefully if sum no longer matches new collectMax
      const curUnitSum = cur.units.reduce((a, u) => a + u.maxScore, 0);
      const units =
        Math.abs(curUnitSum - req.collectMax) < 0.001
          ? cur.units
          : req.collectMax > 0
            ? [{ id: "u1", name: "หน่วยที่ 1 (ปรับตามสัดส่วนใหม่)", maxScore: req.collectMax }]
            : [];
      const nextCfg: ScoringConfig = {
        collectMax: req.collectMax,
        midtermMax: req.midtermMax,
        finalMax: req.finalMax,
        units,
      };
      await tx.courseOffering.update({
        where: { id: req.offeringId },
        data: { scoringConfig: nextCfg as unknown as Prisma.InputJsonValue },
      });
    }
    return { ok: decision === "APPROVED" ? "อนุมัติและปรับสัดส่วนคะแนนเรียบร้อยแล้ว" : "ปฏิเสธคำขอแล้ว" };
  });

  if (res.error) return res;
  revalidatePath(`/${schoolCode}/manage/academic/gradebook`);
  return res;
}

/** Step 1 of Excel Score Import: Upload .xlsx → run 5-gate validator → return report WITHOUT writing to DB. */
export async function previewGradebookExcel(
  schoolCode: string,
  _prev: ExcelPreviewState,
  form: FormData,
): Promise<ExcelPreviewState> {
  const offeringId = String(form.get("offeringId") ?? "");
  if (!UUID.test(offeringId)) return { error: "ไม่พบรายวิชาที่เลือก" };
  const ctx = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "กรุณาเลือกไฟล์ Excel (.xlsx) ที่ต้องการนำเข้า" };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { error: "ไฟล์มีขนาดใหญ่เกิน 5 MB" };
  }

  const tdb = tenantDb(ctx.school.id);
  const offering = await tdb.courseOffering.findUnique({
    where: { id: offeringId },
    include: { subject: { select: { kind: true } } },
  });
  if (!offering) return { error: "ไม่พบรายวิชา" };

  const [enrollments, roomNumbers] = await Promise.all([
    tdb.courseEnrollment.findMany({
      where: { offeringId, status: "ENROLLED" },
      include: {
        student: {
          select: { id: true, studentCode: true, person: { select: { prefix: true, firstName: true, lastName: true } } },
        },
      },
    }),
    tdb.studentEnrollment.findMany({
      where: { yearId: offering.yearId, classroomId: offering.classroomId },
      select: { studentId: true, number: true },
    }),
  ]);
  const numMap = new Map(roomNumbers.map((r) => [r.studentId, r.number]));
  const students = enrollments.map((e) => ({
    enrollmentId: e.id,
    studentId: e.studentId,
    number: numMap.get(e.studentId) ?? null,
    studentCode: e.student.studentCode,
    fullName: `${e.student.person.prefix ?? ""}${e.student.person.firstName} ${e.student.person.lastName}`,
    unitScores: normalizeUnitScores(e.unitScores),
    scoreMidterm: e.scoreMidterm !== null ? Number(e.scoreMidterm) : null,
    scoreFinal: e.scoreFinal !== null ? Number(e.scoreFinal) : null,
    grade: e.grade,
  }));

  const buffer = Buffer.from(await file.arrayBuffer());
  const report = await parseAndValidateGradebookExcel({
    buffer,
    offeringId,
    isActivity: offering.subject.kind === "ACTIVITY",
    config: normalizeScoringConfig(offering.scoringConfig),
    students,
  });

  return { report };
}

/** Step 2 of Excel Score Import: Commit validated rows in one transaction. */
export async function confirmGradebookExcel(
  schoolCode: string,
  _prev: GradebookState,
  form: FormData,
): Promise<GradebookState> {
  const offeringId = String(form.get("offeringId") ?? "");
  if (!UUID.test(offeringId)) return { error: "ไม่พบรายวิชา" };
  const ctx = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);

  let rows: ExcelValidatedRow[];
  try {
    rows = JSON.parse(String(form.get("validRows") ?? "[]"));
    if (!Array.isArray(rows) || rows.length === 0) return { error: "ไม่มีข้อมูลที่ผ่านการตรวจสอบ" };
  } catch {
    return { error: "ข้อมูลนำเข้าไม่ถูกต้อง" };
  }

  let updated = 0;
  await tenantTx(ctx.school.id, async (tx) => {
    for (const r of rows) {
      if (!UUID.test(r.enrollmentId)) continue;
      const res = await tx.courseEnrollment.updateMany({
        where: { id: r.enrollmentId, offeringId, locked: false },
        data: {
          unitScores: r.unitScores as Prisma.InputJsonValue,
          scoreCollect: r.scoreCollect,
          scoreMidterm: r.scoreMidterm,
          scoreFinal: r.scoreFinal,
          scoreTotal: r.scoreTotal,
          grade: r.newGrade,
          gradePoint: r.newGradePoint,
        },
      });
      updated += res.count;
    }
  });

  revalidatePath(`/${schoolCode}/manage/academic/gradebook`);
  return { ok: `นำเข้าคะแนนจาก Excel สำเร็จแล้ว ${updated} คน` };
}

/** Record Remedial / Re-exam score for a student with 0 / ร / มส / มผ (OBEC rules: 0/มส capped at 1, ร earns full grade). */
export async function saveRemedialGrade(
  schoolCode: string,
  _prev: GradebookState,
  form: FormData,
): Promise<GradebookState> {
  const offeringId = String(form.get("offeringId") ?? "");
  const enrollmentId = String(form.get("enrollmentId") ?? "");
  const scoreRaw = Number(form.get("remedialScore"));
  const note = String(form.get("remedialNote") ?? "").trim().slice(0, 160) || null;

  if (!UUID.test(offeringId) || !UUID.test(enrollmentId)) return { error: "ข้อมูลรายวิชาหรือนักเรียนไม่ถูกต้อง" };
  if (!Number.isFinite(scoreRaw) || scoreRaw < 0 || scoreRaw > 100) return { error: "คะแนนสอบแก้ตัวต้องอยู่ระหว่าง 0–100" };

  const ctx = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);
  const isAdmin = canManageAcademic(ctx.membership);

  const res = await tenantTx(ctx.school.id, async (tx) => {
    const offering = await tx.courseOffering.findUnique({
      where: { id: offeringId },
      include: { subject: { select: { kind: true } } },
    });
    if (!offering) return { error: "ไม่พบรายวิชา" };

    if (!isAdmin) {
      const [globalWin, teacherOv, offeringOv] = await Promise.all([
        tx.gradingWindow.findUnique({ where: { yearId_termNumber: { yearId: offering.yearId, termNumber: offering.termNumber } } }),
        offering.teacherId
          ? tx.gradingOverride.findFirst({
              where: { yearId: offering.yearId, termNumber: offering.termNumber, staffId: offering.teacherId, offeringId: null },
              orderBy: { createdAt: "desc" },
            })
          : Promise.resolve(null),
        tx.gradingOverride.findFirst({
          where: { yearId: offering.yearId, termNumber: offering.termNumber, offeringId: offering.id },
          orderBy: { createdAt: "desc" },
        }),
      ]);
      const eff = resolveEffectiveGradingAccess({ globalWindow: globalWin, teacherOverride: teacherOv, offeringOverride: offeringOv });
      if (!eff.remedialOpen) return { error: "งานวัดผลยังไม่เปิดช่วงบันทึกผลสอบแก้ตัว (0 / ร / มส)" };
    }

    const enr = await tx.courseEnrollment.findUnique({ where: { id: enrollmentId } });
    if (!enr || enr.offeringId !== offeringId) return { error: "ไม่พบข้อมูลลงทะเบียนนักเรียน" };
    const orig = enr.originalGrade ?? enr.grade ?? "";
    if (!REMEDIAL_ELIGIBLE_GRADES.has(orig)) {
      return { error: "นักเรียนคนนี้ไม่ได้อยู่ในเกณฑ์สอบแก้ตัว (0 / ร / มส / มผ)" };
    }

    const computed = computeRemedialGrade({
      originalGrade: orig,
      newTotalScore: Math.round(scoreRaw * 100) / 100,
      isActivity: offering.subject.kind === "ACTIVITY",
    });

    await tx.courseEnrollment.update({
      where: { id: enrollmentId },
      data: {
        originalGrade: orig,
        remedialScore: Math.round(scoreRaw * 100) / 100,
        remedialGrade: computed.grade,
        remedialRound: enr.remedialRound + 1,
        remedialNote: note,
        remedialAt: new Date(),
        grade: computed.grade,
        gradePoint: computed.gradePoint,
      },
    });
    return { ok: `บันทึกผลแก้ตัวแล้ว: ${orig} → ${computed.grade} (คะแนน ${scoreRaw})` };
  });

  if (res.error) return res;
  revalidatePath(`/${schoolCode}/manage/academic`, "layout");
  return res;
}

/** Save OBEC 2551 (RTW + 8 desirable traits) or Primary 2568 Competency assessments per student in a course offering. */
export async function saveAssessmentsBatch(
  schoolCode: string,
  _prev: GradebookState,
  form: FormData,
): Promise<GradebookState> {
  const offeringId = String(form.get("offeringId") ?? "");
  if (!UUID.test(offeringId)) return { error: "ไม่พบรายวิชาที่เลือก" };
  const ctx = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);

  let entries: { enrollmentId: string; data: unknown }[];
  try {
    entries = JSON.parse(String(form.get("entries") ?? "[]"));
    if (!Array.isArray(entries) || entries.length === 0) return { error: "ไม่มีรายการให้บันทึก" };
  } catch {
    return { error: "ข้อมูลประเมินไม่ถูกต้อง" };
  }

  let saved = 0;
  await tenantTx(ctx.school.id, async (tx) => {
    for (const item of entries) {
      if (!UUID.test(item.enrollmentId)) continue;
      const clean = normalizeCourseAssessment(item.data);
      const r = await tx.courseEnrollment.updateMany({
        where: { id: item.enrollmentId, offeringId },
        data: { assessments: clean as unknown as Prisma.InputJsonValue },
      });
      saved += r.count;
    }
  });

  revalidatePath(`/${schoolCode}/manage/academic/gradebook`);
  revalidatePath(`/${schoolCode}/student`, "layout");
  return { ok: `บันทึกผลประเมินคุณลักษณะ / อ่านคิดวิเคราะห์ / สมรรถนะ เรียบร้อยแล้ว (${saved} คน)` };
}

// ───────────────────────── วิชากิจกรรม ผ / มผ ─────────────────────────

async function schoolActivityTemplates(tx: Prisma.TransactionClient, schoolId: string) {
  const row = await tx.schoolSettings.findUnique({ where: { schoolId }, select: { academicDocConfig: true } });
  return normalizeActivityTemplates((row?.academicDocConfig as { activityTemplates?: unknown } | null)?.activityTemplates);
}

/** Teacher (of this offering) or academic admin sets the ผ/มผ criteria of an activity subject. */
export async function saveActivityConfig(schoolCode: string, _prev: GradebookState, form: FormData): Promise<GradebookState> {
  const offeringId = String(form.get("offeringId") ?? "");
  if (!UUID.test(offeringId)) return { error: "ไม่พบรายวิชาที่เลือก" };
  const { school } = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("config") ?? "{}"));
  } catch {
    return { error: "ข้อมูลเกณฑ์ไม่ถูกต้อง" };
  }
  const result = await tenantTx(school.id, async (tx) => {
    const off = await tx.courseOffering.findUnique({ where: { id: offeringId }, select: { subject: { select: { kind: true, nameTh: true } } } });
    if (!off) return { error: "ไม่พบรายวิชา" };
    if (off.subject.kind !== "ACTIVITY") return { error: "ตั้งเกณฑ์ ผ/มผ ได้เฉพาะวิชากิจกรรม" };
    const templates = await schoolActivityTemplates(tx, school.id);
    const cfg = normalizeActivityConfig(raw, guessActivityTemplate(off.subject.nameTh, templates));
    const { isDefault: _d, ...store } = cfg;
    void _d;
    await tx.courseOffering.update({ where: { id: offeringId }, data: { activityConfig: store as Prisma.InputJsonValue } });
    return { ok: `บันทึกเกณฑ์แล้ว (เวลาเข้าร่วม ≥ ${cfg.minAttendancePct}% · ${cfg.criteria.length} ข้อ)` };
  });
  revalidatePath(`/${schoolCode}/manage/academic/gradebook`);
  return result;
}

/**
 * Save the ticks of an activity subject and decide ผ / มผ on the server
 * (attendance % is recomputed from check-in records, never trusted from the browser).
 */
export async function saveActivityResults(schoolCode: string, _prev: GradebookState, form: FormData): Promise<GradebookState> {
  const offeringId = String(form.get("offeringId") ?? "");
  if (!UUID.test(offeringId)) return { error: "ไม่พบรายวิชาที่เลือก" };
  const ctx = await requireOfferingTeacherOrAcademic(schoolCode, offeringId);
  const isAdmin = canManageAcademic(ctx.membership);
  let items: { enrollmentId: string; checks: unknown; note?: string }[];
  try {
    items = JSON.parse(String(form.get("rows") ?? "[]"));
    if (!Array.isArray(items) || items.length === 0) return { error: "ไม่มีรายการให้บันทึก" };
  } catch {
    return { error: "ข้อมูลไม่ถูกต้อง" };
  }

  const result = await tenantTx(ctx.school.id, async (tx) => {
    const offering = await tx.courseOffering.findUnique({
      where: { id: offeringId },
      include: { subject: { select: { kind: true, nameTh: true } } },
    });
    if (!offering) return { error: "ไม่พบรายวิชา" };
    if (offering.subject.kind !== "ACTIVITY") return { error: "รายวิชานี้ไม่ใช่วิชากิจกรรม" };

    const [globalWin, teacherOv, offeringOv] = await Promise.all([
      tx.gradingWindow.findUnique({ where: { yearId_termNumber: { yearId: offering.yearId, termNumber: offering.termNumber } } }),
      offering.teacherId
        ? tx.gradingOverride.findFirst({
            where: { yearId: offering.yearId, termNumber: offering.termNumber, staffId: offering.teacherId, offeringId: null },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve(null),
      tx.gradingOverride.findFirst({
        where: { yearId: offering.yearId, termNumber: offering.termNumber, offeringId: offering.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    const eff = resolveEffectiveGradingAccess({ globalWindow: globalWin, teacherOverride: teacherOv, offeringOverride: offeringOv });
    if (!isAdmin && !eff.collectOpen && !eff.finalOpen) return { error: "งานวัดผลปิดการบันทึกผลแล้ว — ติดต่องานวัดผล" };

    const templates = await schoolActivityTemplates(tx, ctx.school.id);
    const cfg = normalizeActivityConfig(offering.activityConfig, guessActivityTemplate(offering.subject.nameTh, templates));

    const [rows, att] = await Promise.all([
      tx.courseEnrollment.findMany({ where: { offeringId }, select: { id: true, studentId: true, locked: true } }),
      tx.attendanceRecord.findMany({ where: { offeringId }, select: { studentId: true, status: true } }),
    ]);
    const attBy = new Map<string, { total: number; present: number }>();
    for (const a of att) {
      const cur = attBy.get(a.studentId) ?? { total: 0, present: 0 };
      cur.total++;
      if (ATTENDANCE_STATUS_META[a.status as AttendanceStatus]?.countsAsPresent) cur.present++;
      attBy.set(a.studentId, cur);
    }
    const byId = new Map(rows.map((r) => [r.id, r]));
    let saved = 0;
    let pass = 0;
    let fail = 0;
    for (const it of items) {
      const r = UUID.test(String(it.enrollmentId)) ? byId.get(it.enrollmentId) : undefined;
      if (!r || r.locked) continue;
      const checks = normalizeActivityChecks(it.checks);
      // keep only ticks for the current criteria
      checks.c = Object.fromEntries(Object.entries(checks.c).filter(([k]) => cfg.criteria.some((c) => c.id === k)));
      const ev = evaluateActivity(cfg, checks, attBy.get(r.studentId) ?? { total: 0, present: 0 });
      if (ev.grade === "ผ") pass++;
      if (ev.grade === "มผ") fail++;
      await tx.courseEnrollment.updateMany({
        where: { id: r.id, offeringId, locked: false },
        data: {
          activityChecks: checks as Prisma.InputJsonValue,
          grade: ev.grade,
          gradePoint: null,
          ...(typeof it.note === "string" ? { note: it.note.trim().slice(0, 120) || null } : {}),
        },
      });
      saved++;
    }
    // the criteria the teacher saw are now fixed on the offering (so later template edits don't change them silently)
    if (cfg.isDefault) {
      const { isDefault: _d, ...store } = cfg;
      void _d;
      await tx.courseOffering.update({ where: { id: offeringId }, data: { activityConfig: store as Prisma.InputJsonValue } });
    }
    return { ok: `บันทึกผลกิจกรรมแล้ว ${saved} คน (ผ ${pass} · มผ ${fail} · ยังไม่ครบ ${saved - pass - fail})` };
  });
  revalidatePath(`/${schoolCode}/manage/academic/gradebook`);
  revalidatePath(`/${schoolCode}/student`, "layout");
  return result;
}

