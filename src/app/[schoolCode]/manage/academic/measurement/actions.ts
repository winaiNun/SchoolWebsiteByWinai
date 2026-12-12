"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantTx } from "@/core/tenant/db";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { normalizeAcademicDocConfig } from "@/core/academic/doc-config";
import { normalizeAssistConfig } from "@/core/academic/assessment-assist";
import { normalizeActivityTemplates } from "@/core/academic/activity";
import { Prisma } from "@/generated/prisma/client";

export type MeasurementState = { ok?: string; error?: string };
const UUID = /^[0-9a-f-]{36}$/i;

async function requireMeasurementAdmin(schoolCode: string) {
  const ctx = await requireSchoolMember(schoolCode);
  if (!canManageAcademic(ctx.membership)) {
    throw new Error("เฉพาะผู้ดูแลระบบหรือฝ่ายวิชาการ/งานวัดผลเท่านั้น");
  }
  const access = await getAcademicAccess(ctx.school.id);
  if (!access.any) throw new Error("ยังไม่ได้เปิดสิทธิ์ฝ่ายบริหารวิชาการ");
  return ctx;
}

/** Save Global School-Wide Grading Window for a specific AcademicYear + Term. */
export async function saveGlobalGradingWindow(
  schoolCode: string,
  _prev: MeasurementState,
  form: FormData,
): Promise<MeasurementState> {
  const { school, session } = await requireMeasurementAdmin(schoolCode);
  const yearId = String(form.get("yearId") ?? "");
  const termNumber = Number(form.get("termNumber") ?? 1);
  if (!UUID.test(yearId) || ![0, 1, 2].includes(termNumber)) {
    return { error: "ปีการศึกษาหรือภาคเรียนไม่ถูกต้อง" };
  }

  const collectOpen = form.get("collectOpen") === "on";
  const midtermOpen = form.get("midtermOpen") === "on";
  const finalOpen = form.get("finalOpen") === "on";
  const remedialOpen = form.get("remedialOpen") === "on";
  const resultsPublished = form.get("resultsPublished") === "on";

  await tenantTx(school.id, async (tx) => {
    await tx.gradingWindow.upsert({
      where: { yearId_termNumber: { yearId, termNumber } },
      create: {
        schoolId: school.id,
        yearId,
        termNumber,
        collectOpen,
        midtermOpen,
        finalOpen,
        remedialOpen,
        resultsPublished,
        updatedById: session.user.id,
      },
      update: {
        collectOpen,
        midtermOpen,
        finalOpen,
        remedialOpen,
        resultsPublished,
        updatedById: session.user.id,
      },
    });
  });

  revalidatePath(`/${schoolCode}/manage/academic`, "layout");
  revalidatePath(`/${schoolCode}/student`, "layout");
  return {
    ok: `บันทึกสถานะทั้งโรงเรียนแล้ว (เก็บ: ${collectOpen ? "เปิด" : "ปิด"} · กลางภาค: ${midtermOpen ? "เปิด" : "ปิด"} · ปลายภาค: ${finalOpen ? "เปิด" : "ปิด"} · แก้ตัว: ${remedialOpen ? "เปิด" : "ปิด"} · ประกาศผลผู้เรียน: ${resultsPublished ? "ประกาศแล้ว" : "ยังไม่ประกาศ"})`,
  };
}

/** Save official ปพ.1/5/6/7 signatories & school document metadata (Director, Registrar, Checker, Measurement Head, etc.). */
export async function saveAcademicDocConfig(
  schoolCode: string,
  _prev: MeasurementState,
  form: FormData,
): Promise<MeasurementState> {
  const { school } = await requireMeasurementAdmin(schoolCode);
  const cfg = normalizeAcademicDocConfig({
    schoolNameEn: form.get("schoolNameEn"),
    affiliationLabel: form.get("affiliationLabel"),
    obecSchoolCode: form.get("obecSchoolCode"),
    directorName: form.get("directorName"),
    directorTitle: form.get("directorTitle"),
    academicHeadName: form.get("academicHeadName"),
    academicHeadTitle: form.get("academicHeadTitle"),
    registrarName: form.get("registrarName"),
    registrarTitle: form.get("registrarTitle"),
    measurementHeadName: form.get("measurementHeadName"),
    measurementHeadTitle: form.get("measurementHeadTitle"),
    checkerName: form.get("checkerName"),
    checkerTitle: form.get("checkerTitle"),
    writerName: form.get("writerName"),
    docNumberPrefix: form.get("docNumberPrefix"),
    pp6FooterNote: form.get("pp6FooterNote"),
  });

  await mergeAcademicDocConfig(school.id, cfg);

  revalidatePath(`/${schoolCode}/manage/academic`, "layout");
  revalidatePath(`/${schoolCode}/student`, "layout");
  return { ok: "บันทึกข้อมูลผู้ลงนาม (นายทะเบียน · ผู้ตรวจทาน · หัวหน้าวัดผล · ผอ.) และหัวเอกสาร ปพ. เรียบร้อยแล้ว" };
}

/** academicDocConfig holds both the ปพ. document fields and `assist`; each form updates only its own part. */
async function mergeAcademicDocConfig(schoolId: string, patch: object) {
  await tenantTx(schoolId, async (tx) => {
    const row = await tx.schoolSettings.findUnique({ where: { schoolId }, select: { academicDocConfig: true } });
    const cur = row?.academicDocConfig && typeof row.academicDocConfig === "object" && !Array.isArray(row.academicDocConfig) ? row.academicDocConfig : {};
    const next = { ...(cur as object), ...patch } as Prisma.InputJsonValue;
    await tx.schoolSettings.upsert({
      where: { schoolId },
      create: { schoolId, academicDocConfig: next },
      update: { academicDocConfig: next },
    });
  });
}

/** Turn the assessment helpers (context columns / rule fill / อ่าน·คิด·เขียนจากเกรด) on or off for the whole school. */
export async function saveAssessmentAssist(
  schoolCode: string,
  _prev: MeasurementState,
  form: FormData,
): Promise<MeasurementState> {
  const { school } = await requireMeasurementAdmin(schoolCode);
  const on = (k: string) => form.get(k) === "on";
  const lvl = (k: string) => {
    const v = String(form.get(k) ?? "");
    return v === "" ? null : Number(v);
  };
  const assist = normalizeAssistConfig({
    showContext: on("showContext"),
    rulesEnabled: on("rulesEnabled"),
    rtwFromGrade: on("rtwFromGrade"),
    lowAttendance: { enabled: on("la.enabled"), belowPct: form.get("la.belowPct"), traits: form.getAll("la.traits"), level: form.get("la.level") },
    manyLate: { enabled: on("ml.enabled"), atLeast: form.get("ml.atLeast"), traits: form.getAll("ml.traits"), level: form.get("ml.level") },
    defaultTraitLevel: lvl("defaultTraitLevel"),
    defaultCompetencyLevel: lvl("defaultCompetencyLevel"),
  });
  await mergeAcademicDocConfig(school.id, { assist });
  revalidatePath(`/${schoolCode}/manage/academic`, "layout");
  return { ok: "บันทึกการตั้งค่าตัวช่วยประเมินแล้ว — ครูจะเห็นผลเมื่อเปิดหน้าบันทึกคะแนนใหม่" };
}

/** School-wide ผ/มผ criteria templates for activity subjects (built-ins can be edited; "reset" restores OBEC defaults). */
export async function saveActivityTemplates(schoolCode: string, _prev: MeasurementState, form: FormData): Promise<MeasurementState> {
  const { school } = await requireMeasurementAdmin(schoolCode);
  if (form.get("reset") === "1") {
    await mergeAcademicDocConfig(school.id, { activityTemplates: null });
    revalidatePath(`/${schoolCode}/manage/academic`, "layout");
    return { ok: "คืนค่าแม่แบบตามหลักสูตร สพฐ. แล้ว" };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("templates") ?? "[]"));
  } catch {
    return { error: "ข้อมูลแม่แบบไม่ถูกต้อง" };
  }
  if (!Array.isArray(raw) || raw.length === 0) return { error: "ต้องมีแม่แบบอย่างน้อย 1 แบบ" };
  const templates = normalizeActivityTemplates(raw).map(({ builtIn: _b, ...t }) => (void _b, t));
  await mergeAcademicDocConfig(school.id, { activityTemplates: templates });
  revalidatePath(`/${schoolCode}/manage/academic`, "layout");
  return { ok: `บันทึกแม่แบบเกณฑ์กิจกรรม ${templates.length} แบบแล้ว — วิชาที่ตั้งเกณฑ์ไว้แล้วไม่เปลี่ยนตาม` };
}

function parseTriState(v: FormDataEntryValue | null): boolean | null {
  const s = String(v ?? "inherit");
  if (s === "open") return true;
  if (s === "lock") return false;
  return null;
}

/** Create or update a per-teacher (or per-offering) grading override with optional auto-expiry. */
export async function saveGradingOverride(
  schoolCode: string,
  _prev: MeasurementState,
  form: FormData,
): Promise<MeasurementState> {
  const { school, session } = await requireMeasurementAdmin(schoolCode);
  const yearId = String(form.get("yearId") ?? "");
  const termNumber = Number(form.get("termNumber") ?? 1);
  const staffId = String(form.get("staffId") ?? "").trim() || null;
  const offeringId = String(form.get("offeringId") ?? "").trim() || null;

  if (!UUID.test(yearId) || ![0, 1, 2].includes(termNumber)) {
    return { error: "ปีการศึกษาหรือภาคเรียนไม่ถูกต้อง" };
  }
  if (!staffId && !offeringId) {
    return { error: "กรุณาเลือกครูผู้สอนหรือรายวิชาที่ต้องการกำหนดสิทธิ์เฉพาะบุคคล" };
  }
  if ((staffId && !UUID.test(staffId)) || (offeringId && !UUID.test(offeringId))) {
    return { error: "รหัสครูหรือรายวิชาไม่ถูกต้อง" };
  }

  const collectOpen = parseTriState(form.get("collectOpen"));
  const midtermOpen = parseTriState(form.get("midtermOpen"));
  const finalOpen = parseTriState(form.get("finalOpen"));
  const remedialOpen = parseTriState(form.get("remedialOpen"));
  const durationHours = Number(form.get("durationHours") ?? 0);
  const expiresAt = durationHours > 0 ? new Date(Date.now() + durationHours * 3600 * 1000) : null;
  const note = String(form.get("note") ?? "").trim().slice(0, 200) || null;

  await tenantTx(school.id, async (tx) => {
    // Replace existing override for the same target so there are never conflicting duplicates
    await tx.gradingOverride.deleteMany({
      where: {
        yearId,
        termNumber,
        staffId: offeringId ? null : staffId,
        offeringId: offeringId ?? null,
      },
    });
    await tx.gradingOverride.create({
      data: {
        schoolId: school.id,
        yearId,
        termNumber,
        staffId: offeringId ? null : staffId,
        offeringId: offeringId ?? null,
        collectOpen,
        midtermOpen,
        finalOpen,
        remedialOpen,
        expiresAt,
        note,
        createdById: session.user.id,
      },
    });
  });

  revalidatePath(`/${schoolCode}/manage/academic`, "layout");
  return { ok: "บันทึกสิทธิ์เปิด–ปิดเฉพาะบุคคลเรียบร้อยแล้ว (ไม่กระทบครูท่านอื่น)" };
}

/** Delete a per-teacher/per-offering override so that target falls back to Global Policy. */
export async function deleteGradingOverride(
  schoolCode: string,
  _prev: MeasurementState,
  form: FormData,
): Promise<MeasurementState> {
  const { school } = await requireMeasurementAdmin(schoolCode);
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return { error: "ไม่พบรายการสิทธิ์พิเศษ" };

  await tenantTx(school.id, async (tx) => {
    await tx.gradingOverride.deleteMany({ where: { id } });
  });

  revalidatePath(`/${schoolCode}/manage/academic`, "layout");
  return { ok: "ยกเลิกสิทธิ์พิเศษแล้ว (กลับไปใช้นโยบายรวมของโรงเรียน)" };
}
