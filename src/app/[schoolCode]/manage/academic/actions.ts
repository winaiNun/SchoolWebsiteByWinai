"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { OBEC_CURRICULUM_TEMPLATES } from "@/core/academic/obec-templates";
import { EDUCATION_STAGES, normalizeBlockPattern, SUBJECT_GROUPS, SUBJECT_KINDS } from "@/core/academic/meta";

export type ActionState = { ok?: string; error?: string };

const UUID = /^[0-9a-f-]{36}$/i;

async function requireAcademicManager(schoolCode: string, need: "any" | "curriculum" | "timetable" = "any") {
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  if (!canManageAcademic(membership)) {
    throw new Error("ไม่มีสิทธิ์จัดการระบบฝ่ายบริหารวิชาการ");
  }
  const access = await getAcademicAccess(school.id);
  const allowed = need === "any" ? access.any : need === "curriculum" ? access.curriculum : access.timetable;
  if (!allowed) {
    throw new Error("โรงเรียนยังไม่ได้เปิดสิทธิ์ใช้งานส่วนนี้ กรุณาติดต่อผู้ดูแลแพลตฟอร์ม");
  }
  return { session, school, membership, access };
}

export async function toggleAcademicPublicTimetable(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const enabled = String(form.get("enabled") ?? "") === "true";
  const { school } = await requireAcademicManager(schoolCode, "any");

  await tenantDb(school.id).schoolSettings.update({
    where: { schoolId: school.id },
    data: { academicPublicTimetable: enabled },
  });

  revalidatePath(`/${schoolCode}/manage/academic`);
  await refreshSite(school.code);
}

export async function toggleAcademicDelegation(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const membershipId = String(form.get("membershipId") ?? "");
  const grant = String(form.get("grant") ?? "") === "true";
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (membership.role !== "SCHOOL_ADMIN") return;
  if (!UUID.test(membershipId)) return;

  const tdb = tenantDb(school.id);
  const target = await tdb.membership.findUnique({ where: { id: membershipId } });
  if (!target || target.role !== "TEACHER") return;

  const next = grant
    ? Array.from(new Set([...target.delegatedModules, "academic"]))
    : target.delegatedModules.filter((m) => m !== "academic");

  await tdb.membership.update({
    where: { id: membershipId },
    data: { delegatedModules: next },
  });

  revalidatePath(`/${schoolCode}/manage/academic`);
}

export async function importObecTemplateAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const templateKey = String(form.get("templateKey") ?? "");
  try {
    const { school } = await requireAcademicManager(schoolCode, "curriculum");
    const tpl = OBEC_CURRICULUM_TEMPLATES.find((t) => t.key === templateKey);
    if (!tpl) return { error: "ไม่พบแม่แบบหลักสูตรที่เลือก" };

    let createdSubjects = 0;
    await tenantTx(school.id, async (tx) => {
      const program = await tx.academicProgram.upsert({
        where: { schoolId_code: { schoolId: school.id, code: tpl.program.code } },
        create: {
          schoolId: school.id,
          code: tpl.program.code,
          name: tpl.program.name,
          stage: tpl.program.stage,
          gradingCycle: tpl.program.gradingCycle,
          creditUnit: tpl.program.creditUnit,
          description: tpl.program.description,
        },
        update: {
          name: tpl.program.name,
          stage: tpl.program.stage,
          gradingCycle: tpl.program.gradingCycle,
          creditUnit: tpl.program.creditUnit,
          description: tpl.program.description,
        },
      });

      for (const s of tpl.subjects) {
        const existing = await tx.subject.findUnique({
          where: { schoolId_code: { schoolId: school.id, code: s.code } },
          select: { id: true },
        });
        if (!existing) {
          await tx.subject.create({
            data: {
              schoolId: school.id,
              programId: program.id,
              code: s.code,
              nameTh: s.nameTh,
              nameEn: s.nameEn ?? null,
              subjectGroup: s.subjectGroup,
              kind: s.kind,
              gradeLevel: s.gradeLevel,
              credits: s.credits ?? null,
              hoursPerYear: s.hoursPerYear ?? null,
              hoursPerWeek: s.hoursPerWeek,
            },
          });
          createdSubjects++;
        }
      }
    });

    revalidatePath(`/${schoolCode}/manage/academic`);
    revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
    await refreshSite(school.code);
    return {
      ok:
        createdSubjects > 0
          ? `นำเข้า "${tpl.title}" เรียบร้อย เพิ่มรายวิชาใหม่ ${createdSubjects} วิชา`
          : `หลักสูตร "${tpl.title}" มีรายวิชาครบอยู่แล้วในระบบ`,
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "นำเข้าหลักสูตรไม่สำเร็จ" };
  }
}

export async function saveAcademicProgramAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "").trim();
  const code = String(form.get("code") ?? "").trim().toUpperCase().slice(0, 30);
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const stage = String(form.get("stage") ?? "PRIMARY");
  const gradingCycle = String(form.get("gradingCycle") ?? "ANNUAL");
  const creditUnit = String(form.get("creditUnit") ?? "HOURS");
  const description = String(form.get("description") ?? "").trim().slice(0, 400) || null;

  if (!code || !name) return { error: "กรุณากรอกรหัสและชื่อแผนการเรียน/หลักสูตร" };
  if (!(stage in EDUCATION_STAGES)) return { error: "ระดับการศึกษาไม่ถูกต้อง" };

  try {
    const { school } = await requireAcademicManager(schoolCode, "curriculum");
    const tdb = tenantDb(school.id);

    if (id && UUID.test(id)) {
      await tdb.academicProgram.update({
        where: { id },
        data: { code, name, stage, gradingCycle, creditUnit, description },
      });
    } else {
      await tdb.academicProgram.create({
        data: { schoolId: school.id, code, name, stage, gradingCycle, creditUnit, description },
      });
    }

    revalidatePath(`/${schoolCode}/manage/academic`);
    revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
    await refreshSite(school.code);
    return { ok: "บันทึกหลักสูตร/แผนการเรียนเรียบร้อย" };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "ไม่สามารถบันทึกได้ (รหัสอาจซ้ำ)" };
  }
}

export async function deleteAcademicProgramAction(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "");
  const deleteSubjects = String(form.get("deleteSubjects") ?? "") === "true";
  if (!UUID.test(id)) return;
  const { school } = await requireAcademicManager(schoolCode, "curriculum");
  await tenantTx(school.id, async (tx) => {
    if (deleteSubjects) {
      await tx.subject.deleteMany({ where: { programId: id } });
    }
    await tx.academicProgram.delete({ where: { id } }).catch(() => {});
  });
  revalidatePath(`/${schoolCode}/manage/academic`);
  revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
  revalidatePath(`/${schoolCode}/manage/academic/timetable`);
  await refreshSite(school.code);
}

export async function bulkDeleteSubjectsAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const mode = String(form.get("mode") ?? "ids");
  try {
    const { school } = await requireAcademicManager(schoolCode, "curriculum");
    const tdb = tenantDb(school.id);
    let count = 0;

    if (mode === "grade") {
      const gradeLevel = String(form.get("gradeLevel") ?? "").trim();
      if (!gradeLevel) return { error: "กรุณาเลือกระดับชั้นที่ต้องการลบ" };
      const targets = await tdb.subject.findMany({
        where: { gradeLevel },
        select: { id: true, _count: { select: { offerings: true } } },
      });
      const deletable = targets.filter((s) => s._count.offerings === 0).map((s) => s.id);
      const skipped = targets.length - deletable.length;
      if (deletable.length > 0) {
        const res = await tdb.subject.deleteMany({ where: { id: { in: deletable } } });
        count = res.count;
      }
      revalidatePath(`/${schoolCode}/manage/academic`);
      revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
      await refreshSite(school.code);
      return {
        ok:
          skipped > 0
            ? `ลบรายวิชาแล้ว ${count} วิชา (ข้าม ${skipped} วิชาที่เปิดสอน/จัดตารางอยู่)`
            : `ลบรายวิชาเรียบร้อยแล้ว ${count} วิชา`,
      };
    } else if (mode === "stage") {
      const stage = String(form.get("stage") ?? "").trim();
      const stageMap: Record<string, string[]> = {
        EARLY_CHILDHOOD: ["K1", "K2", "K3"],
        PRIMARY: ["P1", "P2", "P3", "P4", "P5", "P6"],
        LOWER_SECONDARY: ["M1", "M2", "M3"],
        UPPER_SECONDARY: ["M4", "M5", "M6"],
      };
      const grades = stageMap[stage];
      if (!grades) return { error: "ไม่พบช่วงชั้นที่เลือก" };
      const targets = await tdb.subject.findMany({
        where: { gradeLevel: { in: grades } },
        select: { id: true, _count: { select: { offerings: true } } },
      });
      const deletable = targets.filter((s) => s._count.offerings === 0).map((s) => s.id);
      const skipped = targets.length - deletable.length;
      if (deletable.length > 0) {
        const res = await tdb.subject.deleteMany({ where: { id: { in: deletable } } });
        count = res.count;
      }
      revalidatePath(`/${schoolCode}/manage/academic`);
      revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
      await refreshSite(school.code);
      return {
        ok:
          skipped > 0
            ? `ลบรายวิชาที่ยังไม่ถูกใช้งานแล้ว ${count} วิชา (ข้าม ${skipped} วิชาที่เปิดสอน/จัดตารางอยู่ — ใช้ปุ่มปิดใช้งานแทน)`
            : `ลบรายวิชาเรียบร้อยแล้ว ${count} วิชา`,
      };
    } else {
      const rawIds = form.getAll("ids").map((v) => String(v)).filter((v) => UUID.test(v));
      if (rawIds.length === 0) return { error: "กรุณาเลือกรายวิชาที่ต้องการลบอย่างน้อย 1 วิชา" };
      const targets = await tdb.subject.findMany({
        where: { id: { in: rawIds } },
        select: { id: true, _count: { select: { offerings: true } } },
      });
      const deletable = targets.filter((s) => s._count.offerings === 0).map((s) => s.id);
      const skipped = targets.length - deletable.length;
      if (deletable.length > 0) {
        const res = await tdb.subject.deleteMany({ where: { id: { in: deletable } } });
        count = res.count;
      }
      revalidatePath(`/${schoolCode}/manage/academic`);
      revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
      await refreshSite(school.code);
      return {
        ok:
          skipped > 0
            ? `ลบรายวิชาแล้ว ${count} วิชา (ข้าม ${skipped} วิชาที่มีการเปิดสอน/จัดตารางอยู่ — กรุณาใช้ปุ่มปิดใช้งานแทน)`
            : `ลบรายวิชาเรียบร้อยแล้ว ${count} วิชา`,
      };
    }

    revalidatePath(`/${schoolCode}/manage/academic`);
    revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    await refreshSite(school.code);
    return { ok: `ลบรายวิชาเรียบร้อยแล้ว ${count} วิชา` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "ลบรายวิชาไม่สำเร็จ" };
  }
}

export async function saveSubjectAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "").trim();
  const code = String(form.get("code") ?? "").trim().slice(0, 30);
  const nameTh = String(form.get("nameTh") ?? "").trim().slice(0, 160);
  const nameEn = String(form.get("nameEn") ?? "").trim().slice(0, 160) || null;
  const programIdRaw = String(form.get("programId") ?? "").trim();
  const programId = UUID.test(programIdRaw) ? programIdRaw : null;
  const subjectGroup = String(form.get("subjectGroup") ?? "THAI");
  const kind = String(form.get("kind") ?? "CORE");
  const gradeLevel = String(form.get("gradeLevel") ?? "P1").trim().slice(0, 16);
  const creditsRaw = String(form.get("credits") ?? "").trim();
  const hoursPerYearRaw = String(form.get("hoursPerYear") ?? "").trim();
  const hoursPerWeek = Math.max(1, Math.min(20, Number.parseInt(String(form.get("hoursPerWeek") ?? "1"), 10) || 1));
  const blockPatternRaw = String(form.get("blockPattern") ?? "").trim();
  const blockPattern = normalizeBlockPattern(blockPatternRaw);
  if (blockPatternRaw && !blockPattern) {
    return { error: "รูปแบบแบ่งคาบไม่ถูกต้อง (ตัวอย่างที่ถูกต้อง: 2+2, 3+1, 4, 1+1+1+1)" };
  }
  if (blockPattern) {
    const chunks = blockPattern.split("+").map(Number);
    const sum = chunks.reduce((a, b) => a + b, 0);
    if (sum !== hoursPerWeek) {
      return { error: `ผลรวมรูปแบบแบ่งคาบ (${blockPattern} = ${sum} คาบ) ต้องเท่ากับจำนวนคาบ/สัปดาห์ (${hoursPerWeek} คาบ)` };
    }
  }
  const maxChunk = blockPattern ? Math.max(...blockPattern.split("+").map(Number)) : 1;
  const blockSize = blockPattern ? Math.min(2, maxChunk) : Number.parseInt(String(form.get("blockSize") ?? "1"), 10) === 2 ? 2 : 1;
  const preferredTimeRaw = String(form.get("preferredTime") ?? "ANY");
  const preferredTime = ["ANY", "MORNING", "AFTERNOON"].includes(preferredTimeRaw) ? preferredTimeRaw : "ANY";
  const maxPerDay = blockPattern
    ? maxChunk
    : blockSize === 2
      ? 2
      : Math.max(1, Math.min(4, Number.parseInt(String(form.get("maxPerDay") ?? "1"), 10) || 1));
  const description = String(form.get("description") ?? "").trim().slice(0, 1000) || null;

  if (!code || !nameTh) return { error: "กรุณากรอกรหัสวิชาและชื่อวิชาภาษาไทย" };
  if (!(subjectGroup in SUBJECT_GROUPS)) return { error: "กลุ่มสาระไม่ถูกต้อง" };
  if (!(kind in SUBJECT_KINDS)) return { error: "ประเภทวิชาไม่ถูกต้อง" };

  const credits = creditsRaw ? Number.parseFloat(creditsRaw) : null;
  const hoursPerYear = hoursPerYearRaw ? Number.parseInt(hoursPerYearRaw, 10) : null;
  if (credits !== null && (Number.isNaN(credits) || credits < 0 || credits > 20)) return { error: "หน่วยกิตไม่ถูกต้อง" };
  if (hoursPerYear !== null && (Number.isNaN(hoursPerYear) || hoursPerYear < 0 || hoursPerYear > 2000)) {
    return { error: "จำนวนชั่วโมง/ปีไม่ถูกต้อง" };
  }

  try {
    const { school } = await requireAcademicManager(schoolCode, "curriculum");
    const tdb = tenantDb(school.id);

    if (id && UUID.test(id)) {
      await tdb.subject.update({
        where: { id },
        data: {
          code,
          nameTh,
          nameEn,
          programId,
          subjectGroup,
          kind,
          gradeLevel,
          credits,
          hoursPerYear,
          hoursPerWeek,
          blockSize,
          blockPattern,
          preferredTime,
          maxPerDay,
          description,
        },
      });
    } else {
      await tdb.subject.create({
        data: {
          schoolId: school.id,
          code,
          nameTh,
          nameEn,
          programId,
          subjectGroup,
          kind,
          gradeLevel,
          credits,
          hoursPerYear,
          hoursPerWeek,
          blockSize,
          blockPattern,
          preferredTime,
          maxPerDay,
          description,
        },
      });
    }

    revalidatePath(`/${schoolCode}/manage/academic`);
    revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
    await refreshSite(school.code);
    return { ok: "บันทึกรายวิชาเรียบร้อย" };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "ไม่สามารถบันทึกรายวิชาได้ (รหัสวิชาอาจซ้ำ)" };
  }
}

export async function toggleSubjectActiveAction(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "");
  const active = String(form.get("active") ?? "") === "true";
  if (!UUID.test(id)) return;
  const { school } = await requireAcademicManager(schoolCode, "curriculum");
  await tenantDb(school.id).subject.update({ where: { id }, data: { active } }).catch(() => {});
  revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
  await refreshSite(school.code);
}

export async function deleteSubjectAction(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  const { school } = await requireAcademicManager(schoolCode, "curriculum");
  const tdb = tenantDb(school.id);
  const usedCount = await tdb.courseOffering.count({ where: { subjectId: id } });
  if (usedCount > 0) {
    // Safe guard: archive instead of hard-deleting in-use subjects
    await tdb.subject.update({ where: { id }, data: { active: false } }).catch(() => {});
  } else {
    await tdb.subject.delete({ where: { id } }).catch(() => {});
  }
  revalidatePath(`/${schoolCode}/manage/academic`);
  revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
  await refreshSite(school.code);
}

export async function saveCourseOfferingAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const yearId = String(form.get("yearId") ?? "");
  const termNumber = Number.parseInt(String(form.get("termNumber") ?? "1"), 10);
  const classroomId = String(form.get("classroomId") ?? "");
  const subjectId = String(form.get("subjectId") ?? "");
  const teacherIdRaw = String(form.get("teacherId") ?? "").trim();
  const teacherId = UUID.test(teacherIdRaw) ? teacherIdRaw : null;
  const roomIdRaw = String(form.get("roomId") ?? "").trim();
  const isPool = roomIdRaw.startsWith("POOL:");
  const roomId = !isPool && UUID.test(roomIdRaw) ? roomIdRaw : null;
  const roomPool = isPool ? roomIdRaw.slice(5).trim().slice(0, 64) || null : null;
  let roomName = String(form.get("roomName") ?? "").trim().slice(0, 60) || null;
  if (roomPool) {
    if (roomPool === "ANY") roomName = "อัตโนมัติ (ห้องว่างใดก็ได้)";
    else if (roomPool.startsWith("GROUP:")) {
      const gk = roomPool.slice(6) as keyof typeof SUBJECT_GROUPS;
      roomName = `อัตโนมัติ (หมวด${SUBJECT_GROUPS[gk]?.short ?? gk})`;
    } else if (roomPool.startsWith("BUILDING:")) {
      roomName = `อัตโนมัติ (${roomPool.slice(9)})`;
    }
  }
  const periodsPerWeek = Math.max(1, Math.min(20, Number.parseInt(String(form.get("periodsPerWeek") ?? "1"), 10) || 1));

  if (!UUID.test(yearId) || !UUID.test(classroomId) || !UUID.test(subjectId)) {
    return { error: "ข้อมูลปีการศึกษา ห้องเรียน หรือรายวิชาไม่ครบถ้วน" };
  }
  if (![0, 1, 2].includes(termNumber)) return { error: "ภาคเรียนไม่ถูกต้อง" };

  try {
    const { school } = await requireAcademicManager(schoolCode, "curriculum");
    const tdb = tenantDb(school.id);

    if (roomId) {
      const rm = await tdb.academicRoom.findUnique({ where: { id: roomId }, select: { name: true, code: true } });
      if (rm) roomName = rm.name;
    }

    await tdb.courseOffering.upsert({
      where: {
        yearId_termNumber_classroomId_subjectId: {
          yearId,
          termNumber,
          classroomId,
          subjectId,
        },
      },
      create: {
        schoolId: school.id,
        yearId,
        termNumber,
        classroomId,
        subjectId,
        teacherId,
        roomId,
        roomName,
        roomPool,
        periodsPerWeek,
      },
      update: {
        teacherId,
        roomId,
        roomName,
        roomPool,
        periodsPerWeek,
      },
    });

    // Keep denormalized teacherId & roomId in timetable slots in sync
    const offering = await tdb.courseOffering.findUnique({
      where: {
        yearId_termNumber_classroomId_subjectId: { yearId, termNumber, classroomId, subjectId },
      },
      select: { id: true },
    });
    if (offering) {
      await tdb.timetableSlot.updateMany({
        where: { offeringId: offering.id },
        data: { teacherId, roomId, roomName },
      });
    }

    revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    await refreshSite(school.code);
    return { ok: "บันทึกรายวิชาที่เปิดสอนและครูผู้สอนเรียบร้อย" };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "ไม่สามารถบันทึกการเปิดสอนได้" };
  }
}

export async function autoGenerateOfferingsAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const yearId = String(form.get("yearId") ?? "");
  const termNumber = Number.parseInt(String(form.get("termNumber") ?? "1"), 10);
  const classroomId = String(form.get("classroomId") ?? "");

  if (!UUID.test(yearId) || !UUID.test(classroomId)) return { error: "กรุณาเลือกปีการศึกษาและห้องเรียน" };

  try {
    const { school } = await requireAcademicManager(schoolCode, "curriculum");
    let added = 0;
    await tenantTx(school.id, async (tx) => {
      const classroom = await tx.classroom.findUnique({ where: { id: classroomId }, select: { grade: true } });
      if (!classroom) throw new Error("ไม่พบห้องเรียนที่เลือก");

      const subjects = await tx.subject.findMany({
        where: { active: true, gradeLevel: { in: [classroom.grade, "ALL"] } },
        select: { id: true, hoursPerWeek: true },
      });

      for (const s of subjects) {
        const exists = await tx.courseOffering.findUnique({
          where: {
            yearId_termNumber_classroomId_subjectId: {
              yearId,
              termNumber,
              classroomId,
              subjectId: s.id,
            },
          },
          select: { id: true },
        });
        if (!exists) {
          await tx.courseOffering.create({
            data: {
              schoolId: school.id,
              yearId,
              termNumber,
              classroomId,
              subjectId: s.id,
              periodsPerWeek: s.hoursPerWeek,
            },
          });
          added++;
        }
      }
    });

    revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    return {
      ok: added > 0 ? `ดึงรายวิชาประจำชั้นเข้าห้องเรียนเพิ่ม ${added} วิชาเรียบร้อย` : "ห้องเรียนนี้มีรายวิชาประจำชั้นครบแล้ว",
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "ดึงรายวิชาไม่สำเร็จ" };
  }
}

export async function assignHomeroomTeacherToClassroomAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const yearId = String(form.get("yearId") ?? "");
  const termNumber = Number.parseInt(String(form.get("termNumber") ?? "1"), 10);
  const classroomId = String(form.get("classroomId") ?? "");
  const teacherId = String(form.get("teacherId") ?? "").trim();
  const overwriteExisting = String(form.get("overwriteExisting") ?? "") === "on";

  if (!UUID.test(yearId) || !UUID.test(classroomId)) return { error: "กรุณาเลือกปีการศึกษาและห้องเรียน" };
  if (!UUID.test(teacherId)) return { error: "กรุณาเลือกครูประจำชั้น" };

  try {
    const { school } = await requireAcademicManager(schoolCode, "curriculum");
    let updatedCount = 0;
    await tenantTx(school.id, async (tx) => {
      const targetOfferings = await tx.courseOffering.findMany({
        where: {
          yearId,
          termNumber,
          classroomId,
          ...(overwriteExisting ? {} : { teacherId: null }),
        },
        select: { id: true },
      });
      if (targetOfferings.length === 0) return;

      const ids = targetOfferings.map((o) => o.id);
      const res = await tx.courseOffering.updateMany({
        where: { id: { in: ids } },
        data: { teacherId },
      });
      updatedCount = res.count;

      await tx.timetableSlot.updateMany({
        where: { offeringId: { in: ids } },
        data: { teacherId },
      });
    });

    revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    await refreshSite(school.code);

    return {
      ok:
        updatedCount > 0
          ? `กำหนดครูประจำชั้นให้ ${updatedCount} รายวิชาในห้องนี้เรียบร้อย (สามารถเปลี่ยนครูเฉพาะวิชาที่สอนสลับชั้นได้ทันที)`
          : "ทุกรายวิชาในห้องนี้มีครูผู้สอนอยู่แล้ว (หากต้องการแทนที่ทั้งหมดให้ติ๊กช่องแทนที่ครูเดิม)",
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "กำหนดครูประจำชั้นไม่สำเร็จ" };
  }
}

export async function copyCourseOfferingsToNewTermAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const fromYearId = String(form.get("fromYearId") ?? "");
  const fromTerm = Number.parseInt(String(form.get("fromTerm") ?? "1"), 10);
  const toYearId = String(form.get("toYearId") ?? "");
  const toTerm = Number.parseInt(String(form.get("toTerm") ?? "2"), 10);

  if (!UUID.test(fromYearId) || !UUID.test(toYearId)) return { error: "กรุณาเลือกปีการศึกษาต้นทางและปลายทาง" };
  if (fromYearId === toYearId && fromTerm === toTerm) return { error: "ต้นทางและปลายทางต้องเป็นคนละภาคเรียนหรือคนละปีการศึกษา" };

  try {
    const { school } = await requireAcademicManager(schoolCode, "curriculum");
    let copied = 0;
    let skipped = 0;

    await tenantTx(school.id, async (tx) => {
      const [srcOfferings, targetClassrooms, existingTarget] = await Promise.all([
        tx.courseOffering.findMany({
          where: { yearId: fromYearId, termNumber: fromTerm },
          include: { classroom: { select: { grade: true, room: true } } },
        }),
        tx.classroom.findMany({ where: { yearId: toYearId }, select: { id: true, grade: true, room: true } }),
        tx.courseOffering.findMany({
          where: { yearId: toYearId, termNumber: toTerm },
          select: { classroomId: true, subjectId: true },
        }),
      ]);

      if (srcOfferings.length === 0) throw new Error("ไม่พบรายการเปิดสอนในภาคเรียนต้นทาง");
      if (targetClassrooms.length === 0) throw new Error("ปีการศึกษาปลายทางยังไม่มีห้องเรียน กรุณาเปิดปี/นำเข้า DMC ก่อน");

      const targetRoomByKey = new Map(targetClassrooms.map((c) => [`${c.grade}|${c.room}`, c.id]));
      const existingSet = new Set(existingTarget.map((e) => `${e.classroomId}|${e.subjectId}`));

      const toInsert: {
        schoolId: string;
        yearId: string;
        termNumber: number;
        classroomId: string;
        subjectId: string;
        teacherId: string | null;
        roomId: string | null;
        roomName: string | null;
        roomPool: string | null;
        periodsPerWeek: number;
      }[] = [];

      for (const o of srcOfferings) {
        const destClassroomId =
          fromYearId === toYearId ? o.classroomId : targetRoomByKey.get(`${o.classroom.grade}|${o.classroom.room}`);
        if (!destClassroomId) {
          skipped++;
          continue;
        }
        if (existingSet.has(`${destClassroomId}|${o.subjectId}`)) {
          skipped++;
          continue;
        }
        toInsert.push({
          schoolId: school.id,
          yearId: toYearId,
          termNumber: toTerm,
          classroomId: destClassroomId,
          subjectId: o.subjectId,
          teacherId: o.teacherId,
          roomId: o.roomId,
          roomName: o.roomName,
          roomPool: o.roomPool,
          periodsPerWeek: o.periodsPerWeek,
        });
      }

      if (toInsert.length > 0) {
        const res = await tx.courseOffering.createMany({ data: toInsert, skipDuplicates: true });
        copied = res.count;
      }
    });

    revalidatePath(`/${schoolCode}/manage/academic`);
    revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    return {
      ok:
        copied > 0
          ? `คัดลอกโครงสร้างเปิดสอน ${copied} รายการเรียบร้อย${skipped > 0 ? ` (ข้าม ${skipped} รายการที่มีอยู่แล้ว)` : ""} — ไปปรับแก้รายวิชาหรือจัดตารางสอนได้เลย`
          : `ไม่มีรายการใหม่ให้คัดลอก (ปลายทางมีครบอยู่แล้ว ${skipped} รายการ)`,
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "คัดลอกโครงสร้างเปิดสอนไม่สำเร็จ" };
  }
}

export async function deleteCourseOfferingAction(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  const { school } = await requireAcademicManager(schoolCode, "curriculum");
  await tenantDb(school.id).courseOffering.delete({ where: { id } }).catch(() => {});
  revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
  revalidatePath(`/${schoolCode}/manage/academic/timetable`);
  await refreshSite(school.code);
}
