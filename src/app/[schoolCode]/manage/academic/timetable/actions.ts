"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { BELL_TEMPLATES, ROOM_TYPES } from "@/core/academic/meta";
import { runAutoScheduler } from "@/core/academic/auto-scheduler";
import { classLabel } from "@/core/students/grades";

export type TimetableState = { ok?: string; error?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const TIME_RE = /^\d{2}:\d{2}$/;

function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);
  return a1 < b2 && b1 < a2;
}

async function requireTimetableManager(schoolCode: string) {
  const { school, membership } = await requireSchoolMember(schoolCode);
  if (!canManageAcademic(membership)) throw new Error("ไม่มีสิทธิ์จัดการตารางเรียน–ตารางสอน");
  const access = await getAcademicAccess(school.id);
  if (!access.timetable) throw new Error("โรงเรียนยังไม่ได้เปิดสิทธิ์ใช้งานระบบจัดตารางเรียน–ตารางสอน");
  return { school, membership };
}

export async function createBellScheduleFromTemplateAction(
  _prev: TimetableState,
  form: FormData,
): Promise<TimetableState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const templateKey = String(form.get("templateKey") ?? "") as keyof typeof BELL_TEMPLATES;
  const tpl = BELL_TEMPLATES[templateKey];
  if (!tpl) return { error: "ไม่พบแม่แบบโครงสร้างคาบเรียน" };

  try {
    const { school } = await requireTimetableManager(schoolCode);
    await tenantTx(school.id, async (tx) => {
      const existingCount = await tx.bellSchedule.count();
      const sched = await tx.bellSchedule.create({
        data: {
          schoolId: school.id,
          name: tpl.name,
          stage: tpl.stage,
          days: [...tpl.days],
          isDefault: existingCount === 0,
        },
      });
      await tx.bellPeriod.createMany({
        data: tpl.periods.map((p, idx) => ({
          schoolId: school.id,
          scheduleId: sched.id,
          periodNo: p.periodNo,
          label: p.label,
          startTime: p.startTime,
          endTime: p.endTime,
          isBreak: p.isBreak,
          sortOrder: idx,
        })),
      });
    });

    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    await refreshSite(school.code);
    return { ok: `สร้าง "${tpl.name}" เรียบร้อย` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "สร้างโครงสร้างคาบเรียนไม่สำเร็จ" };
  }
}

export async function saveCustomBellScheduleAction(
  _prev: TimetableState,
  form: FormData,
): Promise<TimetableState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "").trim();
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  const stage = String(form.get("stage") ?? "ALL").trim().slice(0, 24);
  const daysRaw = form.getAll("days").map((d) => Number.parseInt(String(d), 10)).filter((d) => d >= 1 && d <= 6);
  const days = daysRaw.length > 0 ? Array.from(new Set(daysRaw)).sort((a, b) => a - b) : [1, 2, 3, 4, 5];
  const periodsJson = String(form.get("periodsJson") ?? "[]");

  if (!name) return { error: "กรุณากรอกชื่อโครงสร้างคาบเรียน" };

  let parsedPeriods: { label: string; startTime: string; endTime: string; isBreak: boolean }[] = [];
  try {
    const raw = JSON.parse(periodsJson) as unknown;
    if (!Array.isArray(raw) || raw.length === 0) return { error: "กรุณากำหนดอย่างน้อย 1 คาบเรียน" };
    parsedPeriods = raw.map((item, idx) => {
      const r = item as Record<string, unknown>;
      const label = String(r.label ?? `คาบที่ ${idx + 1}`).trim().slice(0, 40) || `คาบที่ ${idx + 1}`;
      const startTime = String(r.startTime ?? "08:30").trim();
      const endTime = String(r.endTime ?? "09:20").trim();
      if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
        throw new Error(`รูปแบบเวลาคาบ "${label}" ไม่ถูกต้อง (ต้องเป็น HH:MM)`);
      }
      if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
        throw new Error(`เวลาสิ้นสุดของ "${label}" ต้องมากกว่าเวลาเริ่มต้น`);
      }
      return { label, startTime, endTime, isBreak: Boolean(r.isBreak) };
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "ข้อมูลคาบเรียนไม่ถูกต้อง" };
  }

  try {
    const { school } = await requireTimetableManager(schoolCode);
    await tenantTx(school.id, async (tx) => {
      let scheduleId = id;
      if (id && UUID.test(id)) {
        await tx.bellSchedule.update({
          where: { id },
          data: { name, stage, days },
        });
        await tx.bellPeriod.deleteMany({ where: { scheduleId: id } });
      } else {
        const existingCount = await tx.bellSchedule.count();
        const created = await tx.bellSchedule.create({
          data: { schoolId: school.id, name, stage, days, isDefault: existingCount === 0 },
        });
        scheduleId = created.id;
      }

      await tx.bellPeriod.createMany({
        data: parsedPeriods.map((p, idx) => ({
          schoolId: school.id,
          scheduleId,
          periodNo: idx + 1,
          label: p.label,
          startTime: p.startTime,
          endTime: p.endTime,
          isBreak: p.isBreak,
          sortOrder: idx,
        })),
      });
    });

    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    await refreshSite(school.code);
    return { ok: `บันทึกโครงสร้างคาบเรียน "${name}" (${parsedPeriods.length} ช่วงเวลา) เรียบร้อย` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "บันทึกโครงสร้างคาบเรียนไม่สำเร็จ" };
  }
}

export async function fixActivityPeriodAction(_prev: TimetableState, form: FormData): Promise<TimetableState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const yearId = String(form.get("yearId") ?? "");
  const termNumber = Number.parseInt(String(form.get("termNumber") ?? "1"), 10);
  const scheduleId = String(form.get("scheduleId") ?? "");
  const dayOfWeek = Number.parseInt(String(form.get("dayOfWeek") ?? "3"), 10);
  const periodNo = Number.parseInt(String(form.get("periodNo") ?? "7"), 10);
  const periodCount = Math.max(1, Math.min(3, Number.parseInt(String(form.get("periodCount") ?? "1"), 10) || 1));
  const subjectIdRaw = String(form.get("subjectId") ?? "").trim();
  const subjectId = UUID.test(subjectIdRaw) ? subjectIdRaw : null;
  const activityName = String(form.get("activityName") ?? "").trim().slice(0, 120);
  const targetStage = String(form.get("targetStage") ?? "ALL").trim();

  if (!UUID.test(yearId) || !UUID.test(scheduleId)) return { error: "ข้อมูลปีการศึกษาหรือโครงสร้างคาบเรียนไม่ครบ" };
  if (!subjectId && !activityName) return { error: "กรุณาเลือกรายวิชาจากหลักสูตร หรือกรอกชื่อกิจกรรม" };

  try {
    const { school } = await requireTimetableManager(schoolCode);
    const stageGrades: Record<string, string[]> = {
      EARLY_CHILDHOOD: ["K1", "K2", "K3"],
      PRIMARY: ["P1", "P2", "P3", "P4", "P5", "P6"],
      PRIMARY_LOWER: ["P1", "P2", "P3"],
      PRIMARY_UPPER: ["P4", "P5", "P6"],
      LOWER_SECONDARY: ["M1", "M2", "M3"],
      UPPER_SECONDARY: ["M4", "M5", "M6"],
    };
    const singleGradeRe = /^(K[1-3]|P[1-6]|M[1-6])$/;

    let appliedRooms = 0;
    let appliedDaysCount = 1;
    let resolvedLabel = activityName;
    await tenantTx(school.id, async (tx) => {
      const sched = await tx.bellSchedule.findUnique({ where: { id: scheduleId }, select: { days: true } });
      const targetDays = dayOfWeek === 0 ? (sched?.days.length ? sched.days : [1, 2, 3, 4, 5]) : [dayOfWeek];
      appliedDaysCount = targetDays.length;

      const allPeriods = await tx.bellPeriod.findMany({
        where: { scheduleId },
        orderBy: [{ sortOrder: "asc" }, { periodNo: "asc" }],
      });
      const startIdx = allPeriods.findIndex((p) => p.periodNo === periodNo);
      if (startIdx === -1) throw new Error("ไม่พบคาบเริ่มต้นในโครงสร้างคาบเรียนที่เลือก");

      const targetPeriods = allPeriods.slice(startIdx, startIdx + periodCount);
      if (targetPeriods.length < periodCount) {
        throw new Error(`ไม่มีคาบติดกันครบ ${periodCount} คาบตั้งแต่คาบที่เลือก`);
      }
      if (targetPeriods.some((p) => p.isBreak)) {
        throw new Error("ช่วงคาบที่เลือกมีคาบพักกลางวันคั่นอยู่ กรุณาเลือกคาบที่ไม่คร่อมพักเที่ยง");
      }

      const gradeFilter =
        targetStage === "ALL"
          ? undefined
          : stageGrades[targetStage]
            ? { in: stageGrades[targetStage] }
            : singleGradeRe.test(targetStage)
              ? targetStage
              : undefined;

      const classrooms = await tx.classroom.findMany({
        where: {
          yearId,
          ...(gradeFilter ? { grade: gradeFilter } : {}),
        },
        select: { id: true },
      });
      if (classrooms.length === 0) throw new Error("ไม่พบห้องเรียนในระดับชั้นที่เลือก");

      // Prefer real curriculum subject when selected so Auto-Scheduler knows it's already fulfilled!
      let subject = subjectId
        ? await tx.subject.findUnique({ where: { id: subjectId } })
        : null;
      if (subjectId && !subject) throw new Error("ไม่พบรายวิชาที่เลือกในคลังหลักสูตร");

      if (!subject) {
        const slugCode = `ACT-${activityName.slice(0, 12)}`.replace(/\s+/g, "");
        const existingSubj = await tx.subject.findFirst({
          where: { kind: "ACTIVITY", nameTh: activityName },
        });
        subject =
          existingSubj ??
          (await tx.subject.create({
            data: {
              schoolId: school.id,
              code: `${slugCode}-${Date.now().toString().slice(-3)}`.slice(0, 30),
              nameTh: activityName,
              subjectGroup: "ACTIVITY",
              kind: "ACTIVITY",
              gradeLevel: singleGradeRe.test(targetStage) ? targetStage : "ALL",
              hoursPerWeek: periodCount * targetDays.length,
            },
          }));
      }
      resolvedLabel = `${subject.code} ${subject.nameTh}`;

      for (const room of classrooms) {
        const offering = await tx.courseOffering.upsert({
          where: {
            yearId_termNumber_classroomId_subjectId: {
              yearId,
              termNumber,
              classroomId: room.id,
              subjectId: subject.id,
            },
          },
          create: {
            schoolId: school.id,
            yearId,
            termNumber,
            classroomId: room.id,
            subjectId: subject.id,
            periodsPerWeek: Math.max(subject.hoursPerWeek, periodCount * targetDays.length),
          },
          update: {},
        });

        for (const d of targetDays) {
          for (const tp of targetPeriods) {
            await tx.timetableSlot.upsert({
              where: {
                yearId_termNumber_classroomId_dayOfWeek_periodNo: {
                  yearId,
                  termNumber,
                  classroomId: room.id,
                  dayOfWeek: d,
                  periodNo: tp.periodNo,
                },
              },
              create: {
                schoolId: school.id,
                yearId,
                termNumber,
                scheduleId,
                classroomId: room.id,
                offeringId: offering.id,
                teacherId: offering.teacherId,
                roomId: offering.roomId,
                roomName: offering.roomName,
                dayOfWeek: d,
                periodNo: tp.periodNo,
                isLocked: true,
                note: "คาบกิจกรรมฟิกเวลา",
              },
              update: {
                scheduleId,
                offeringId: offering.id,
                teacherId: offering.teacherId,
                roomId: offering.roomId,
                roomName: offering.roomName,
                isLocked: true,
                note: "คาบกิจกรรมฟิกเวลา",
              },
            });
          }
        }
        appliedRooms++;
      }
    });

    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
    await refreshSite(school.code);
    return {
      ok: `ล็อกคาบ "${resolvedLabel}" (${periodCount} คาบ × ${appliedDaysCount} วัน) ให้ ${appliedRooms} ห้องเรียบร้อย — ตัวจัด Auto จะไม่ทับและจะบังคับคาบเรียนถัดไปให้เต็ม`,
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "ฟิกคาบกิจกรรมไม่สำเร็จ" };
  }
}

export async function saveAcademicRoomAction(_prev: TimetableState, form: FormData): Promise<TimetableState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "").trim();
  const code = String(form.get("code") ?? "").trim().toUpperCase().slice(0, 30);
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  const building = String(form.get("building") ?? "").trim().slice(0, 60) || null;
  const roomType = String(form.get("roomType") ?? "CLASSROOM");
  const subjectGroupRaw = String(form.get("subjectGroup") ?? "").trim().slice(0, 32);
  const subjectGroup = subjectGroupRaw || null;
  const ownerStaffIdRaw = String(form.get("ownerStaffId") ?? "").trim();
  const ownerStaffId = UUID.test(ownerStaffIdRaw) ? ownerStaffIdRaw : null;
  const capacityRaw = String(form.get("capacity") ?? "").trim();
  const capacity = capacityRaw ? Number.parseInt(capacityRaw, 10) : null;
  const shared = String(form.get("shared") ?? "") === "on" || String(form.get("shared") ?? "") === "true";

  if (!code || !name) return { error: "กรุณากรอกรหัสห้องและชื่อห้องเรียน" };
  if (!(roomType in ROOM_TYPES)) return { error: "ประเภทห้องไม่ถูกต้อง" };

  try {
    const { school } = await requireTimetableManager(schoolCode);
    const tdb = tenantDb(school.id);
    if (id && UUID.test(id)) {
      await tdb.academicRoom.update({
        where: { id },
        data: { code, name, building, roomType, subjectGroup, ownerStaffId, capacity: Number.isNaN(capacity) ? null : capacity, shared },
      });
    } else {
      await tdb.academicRoom.create({
        data: { schoolId: school.id, code, name, building, roomType, subjectGroup, ownerStaffId, capacity: Number.isNaN(capacity) ? null : capacity, shared },
      });
    }
    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
    return { ok: `บันทึกห้อง "${name}" เรียบร้อย` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "บันทึกห้องไม่สำเร็จ (รหัสห้องอาจซ้ำ)" };
  }
}

export async function deleteAcademicRoomAction(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  const { school } = await requireTimetableManager(schoolCode);
  await tenantDb(school.id).academicRoom.delete({ where: { id } }).catch(() => {});
  revalidatePath(`/${schoolCode}/manage/academic/timetable`);
  revalidatePath(`/${schoolCode}/manage/academic/curriculum`);
}

export async function saveTeacherUnavailabilityAction(_prev: TimetableState, form: FormData): Promise<TimetableState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const staffId = String(form.get("staffId") ?? "");
  const dayOfWeek = Number.parseInt(String(form.get("dayOfWeek") ?? "1"), 10);
  const startTime = String(form.get("startTime") ?? "").trim();
  const endTime = String(form.get("endTime") ?? "").trim();
  const reason = String(form.get("reason") ?? "ประชุม/ไม่สะดวกสอน").trim().slice(0, 120) || "ประชุม/ไม่สะดวกสอน";

  if (!UUID.test(staffId)) return { error: "กรุณาเลือกครู/ผู้บริหาร" };
  if (dayOfWeek < 1 || dayOfWeek > 6) return { error: "วันไม่ถูกต้อง" };
  if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime) || timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    return { error: "ช่วงเวลาไม่ถูกต้อง" };
  }

  try {
    const { school } = await requireTimetableManager(schoolCode);
    await tenantDb(school.id).teacherUnavailability.create({
      data: { schoolId: school.id, staffId, dayOfWeek, startTime, endTime, reason },
    });
    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    return { ok: "เพิ่มเงื่อนไขคาบหลีก/ประชุมครูเรียบร้อย" };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "บันทึกเงื่อนไขครูไม่สำเร็จ" };
  }
}

export async function deleteTeacherUnavailabilityAction(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  const { school } = await requireTimetableManager(schoolCode);
  await tenantDb(school.id).teacherUnavailability.delete({ where: { id } }).catch(() => {});
  revalidatePath(`/${schoolCode}/manage/academic/timetable`);
}

export async function toggleSlotLockAction(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "");
  const isLocked = String(form.get("isLocked") ?? "") === "true";
  if (!UUID.test(id)) return;
  const { school } = await requireTimetableManager(schoolCode);
  await tenantDb(school.id).timetableSlot.update({ where: { id }, data: { isLocked } }).catch(() => {});
  revalidatePath(`/${schoolCode}/manage/academic/timetable`);
}

export async function runAutoScheduleAction(_prev: TimetableState, form: FormData): Promise<TimetableState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const yearId = String(form.get("yearId") ?? "");
  const termNumber = Number.parseInt(String(form.get("termNumber") ?? "1"), 10);

  if (!UUID.test(yearId)) return { error: "กรุณาเลือกปีการศึกษา" };

  try {
    const { school } = await requireTimetableManager(schoolCode);
    const tdb = tenantDb(school.id);

    const [schedules, classrooms, offerings, existingLocked, unavailabilities, allRooms] = await Promise.all([
      tdb.bellSchedule.findMany({
        include: { periods: { orderBy: [{ sortOrder: "asc" }, { periodNo: "asc" }] } },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      }),
      tdb.classroom.findMany({ where: { yearId } }),
      tdb.courseOffering.findMany({
        where: { yearId, termNumber },
        include: {
          classroom: { select: { id: true, grade: true, room: true } },
          subject: {
            select: {
              id: true,
              code: true,
              nameTh: true,
              blockSize: true,
              blockPattern: true,
              preferredTime: true,
              maxPerDay: true,
            },
          },
          room: { select: { id: true, name: true, shared: true } },
        },
      }),
      tdb.timetableSlot.findMany({
        where: { yearId, termNumber, isLocked: true },
        include: { room: { select: { shared: true } } },
      }),
      tdb.teacherUnavailability.findMany(),
      tdb.academicRoom.findMany({
        where: { active: true },
        select: { id: true, name: true, building: true, subjectGroup: true, ownerStaffId: true, shared: true },
      }),
    ]);

    if (schedules.length === 0) return { error: "กรุณาสร้างโครงสร้างคาบเรียนก่อนจัดตารางอัตโนมัติ" };
    if (offerings.length === 0) return { error: "ยังไม่มีรายวิชาที่เปิดสอนในปีการศึกษาและภาคเรียนนี้" };

    const scheduleForGrade = (grade: string): string => {
      const stage = ["M4", "M5", "M6"].includes(grade)
        ? "UPPER_SECONDARY"
        : ["M1", "M2", "M3"].includes(grade)
          ? "LOWER_SECONDARY"
          : grade.startsWith("P")
            ? "PRIMARY"
            : "EARLY_CHILDHOOD";
      return (schedules.find((sc) => sc.stage === stage) ?? schedules[0]).id;
    };

    const result = runAutoScheduler({
      schedules: schedules.map((sc) => ({
        id: sc.id,
        stage: sc.stage,
        days: sc.days,
        periods: sc.periods.map((p) => ({
          periodNo: p.periodNo,
          startTime: p.startTime,
          endTime: p.endTime,
          isBreak: p.isBreak,
        })),
      })),
      offerings: offerings.map((o) => ({
        id: o.id,
        classroomId: o.classroomId,
        classroomGrade: o.classroom.grade,
        classroomLabel: classLabel(o.classroom.grade, o.classroom.room),
        scheduleId: scheduleForGrade(o.classroom.grade),
        subjectId: o.subjectId,
        subjectCode: o.subject.code,
        subjectName: o.subject.nameTh,
        teacherId: o.teacherId,
        roomId: o.roomId,
        roomName: o.room?.name ?? o.roomName,
        roomPool: o.roomPool,
        roomShared: o.room?.shared ?? false,
        periodsPerWeek: o.periodsPerWeek,
        blockSize: o.subject.blockSize,
        blockPattern: o.subject.blockPattern,
        preferredTime: o.subject.preferredTime,
        maxPerDay: o.subject.maxPerDay,
      })),
      lockedSlots: existingLocked.map((sl) => ({
        classroomId: sl.classroomId,
        scheduleId: sl.scheduleId,
        offeringId: sl.offeringId,
        teacherId: sl.teacherId,
        roomId: sl.roomId,
        roomName: sl.roomName,
        roomShared: sl.room?.shared ?? false,
        dayOfWeek: sl.dayOfWeek,
        periodNo: sl.periodNo,
        note: sl.note,
      })),
      unavailabilities: unavailabilities.map((u) => ({
        staffId: u.staffId,
        dayOfWeek: u.dayOfWeek,
        startTime: u.startTime,
        endTime: u.endTime,
      })),
      rooms: allRooms,
    });

    await tenantTx(school.id, async (tx) => {
      await tx.timetableSlot.deleteMany({
        where: { yearId, termNumber, isLocked: false },
      });
      const newUnlocked = result.slots.filter((sl) => !sl.isLocked);
      if (newUnlocked.length > 0) {
        await tx.timetableSlot.createMany({
          data: newUnlocked.map((sl) => ({
            schoolId: school.id,
            yearId,
            termNumber,
            scheduleId: sl.scheduleId,
            classroomId: sl.classroomId,
            offeringId: sl.offeringId,
            teacherId: sl.teacherId,
            roomId: sl.roomId,
            roomName: sl.roomName,
            dayOfWeek: sl.dayOfWeek,
            periodNo: sl.periodNo,
            isLocked: false,
            note: sl.note,
          })),
        });
      }
    });

    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    revalidatePath(`/${schoolCode}/manage/academic`);
    await refreshSite(school.code);

    const p1Pct =
      result.stats.period1TotalDays > 0
        ? Math.round((result.stats.period1FilledCount / result.stats.period1TotalDays) * 100)
        : 100;
    const unplacedNote =
      result.unplaced.length > 0
        ? ` · เหลือค้าง ${result.unplaced.length} วิชา (${result.unplaced
            .slice(0, 3)
            .map((u) => `${u.classroomLabel} ${u.subjectCode}`)
            .join(", ")})`
        : " · ลงครบ 100% ทุกวิชา";

    return {
      ok: `จัดตารางอัตโนมัติ ${classrooms.length} ห้อง รวม ${result.stats.totalPlaced} คาบ (คงคาบล็อก ${result.stats.lockedPreserved} คาบ · คาบแรกเต็ม ${p1Pct}% · ฟันหลอกลางวัน=${result.stats.internalGapsCount} · วันว่าง=${result.stats.emptyDaysCount})${unplacedNote}`,
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "จัดตารางอัตโนมัติไม่สำเร็จ" };
  }
}

export async function deleteBellScheduleAction(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  const { school } = await requireTimetableManager(schoolCode);
  await tenantDb(school.id).bellSchedule.delete({ where: { id } }).catch(() => {});
  revalidatePath(`/${schoolCode}/manage/academic/timetable`);
  await refreshSite(school.code);
}

export async function saveTimetableSlotAction(_prev: TimetableState, form: FormData): Promise<TimetableState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const yearId = String(form.get("yearId") ?? "");
  const termNumber = Number.parseInt(String(form.get("termNumber") ?? "1"), 10);
  const scheduleId = String(form.get("scheduleId") ?? "");
  const classroomId = String(form.get("classroomId") ?? "");
  const offeringId = String(form.get("offeringId") ?? "");
  const dayOfWeek = Number.parseInt(String(form.get("dayOfWeek") ?? "1"), 10);
  const periodNo = Number.parseInt(String(form.get("periodNo") ?? "1"), 10);
  const roomIdRaw = String(form.get("roomId") ?? "").trim();
  const roomIdInput = UUID.test(roomIdRaw) ? roomIdRaw : null;
  const roomNameInput = String(form.get("roomName") ?? "").trim().slice(0, 60);
  const isLocked = String(form.get("isLocked") ?? "") === "on" || String(form.get("isLocked") ?? "") === "true";
  const note = String(form.get("note") ?? "").trim().slice(0, 120) || null;

  if (!UUID.test(yearId) || !UUID.test(scheduleId) || !UUID.test(classroomId) || !UUID.test(offeringId)) {
    return { error: "ข้อมูลตารางสอนไม่ครบถ้วน" };
  }
  if (dayOfWeek < 1 || dayOfWeek > 7 || periodNo < 1 || periodNo > 20) {
    return { error: "วันหรือคาบเรียนไม่ถูกต้อง" };
  }

  try {
    const { school } = await requireTimetableManager(schoolCode);
    const tdb = tenantDb(school.id);

    const [period, offering] = await Promise.all([
      tdb.bellPeriod.findUnique({ where: { scheduleId_periodNo: { scheduleId, periodNo } } }),
      tdb.courseOffering.findUnique({
        where: { id: offeringId },
        include: {
          subject: { select: { code: true, nameTh: true } },
          teacher: { include: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
        },
      }),
    ]);

    if (!period) return { error: "ไม่พบคาบเรียนในโครงสร้างเวลาที่เลือก" };
    if (period.isBreak) return { error: "ไม่สามารถลงรายวิชาในคาบพักได้" };
    if (!offering) return { error: "ไม่พบรายวิชาที่เปิดสอน" };

    const effectiveRoomId = roomIdInput ?? offering.roomId ?? null;
    let effectiveRoom = roomNameInput || offering.roomName || null;
    let roomShared = false;
    if (effectiveRoomId) {
      const rm = await tdb.academicRoom.findUnique({ where: { id: effectiveRoomId }, select: { name: true, shared: true } });
      if (rm) {
        effectiveRoom = rm.name;
        roomShared = rm.shared;
      }
    }

    // 0. Check teacher unavailability (e.g. executive meeting)
    if (offering.teacherId) {
      const unavails = await tdb.teacherUnavailability.findMany({
        where: { staffId: offering.teacherId, dayOfWeek },
      });
      const blocked = unavails.find((u) => timesOverlap(period.startTime, period.endTime, u.startTime, u.endTime));
      if (blocked) {
        const teacherName = offering.teacher
          ? `${offering.teacher.person.prefix ?? ""}${offering.teacher.person.firstName} ${offering.teacher.person.lastName}`.trim()
          : "ครูผู้สอน";
        return {
          error: `ติดเงื่อนไขหลีก! ${teacherName} ไม่สะดวกสอนเวลา ${blocked.startTime}–${blocked.endTime} (${blocked.reason})`,
        };
      }
    }

    // 1. Check teacher conflict across ALL schedules using real clock-time overlap (handles different lunch times for ม.ต้น vs ม.ปลาย!)
    if (offering.teacherId) {
      const sameDayTeacherSlots = await tdb.timetableSlot.findMany({
        where: {
          yearId,
          termNumber,
          dayOfWeek,
          teacherId: offering.teacherId,
          classroomId: { not: classroomId },
        },
        include: {
          classroom: { select: { grade: true, room: true } },
          offering: { include: { subject: { select: { code: true, nameTh: true } } } },
          schedule: { include: { periods: true } },
        },
      });
      const teacherConflict = sameDayTeacherSlots.find((sl) => {
        const otherPeriod = sl.schedule.periods.find((p) => p.periodNo === sl.periodNo);
        if (!otherPeriod) return sl.periodNo === periodNo;
        return timesOverlap(period.startTime, period.endTime, otherPeriod.startTime, otherPeriod.endTime);
      });
      if (teacherConflict) {
        const teacherName = offering.teacher
          ? `${offering.teacher.person.prefix ?? ""}${offering.teacher.person.firstName} ${offering.teacher.person.lastName}`.trim()
          : "ครูผู้สอน";
        const otherP = teacherConflict.schedule.periods.find((p) => p.periodNo === teacherConflict.periodNo);
        const timeInfo = otherP ? ` (${otherP.startTime}–${otherP.endTime})` : "";
        return {
          error: `เวลาสอนชน! ${teacherName} มีสอนห้อง ${classLabel(teacherConflict.classroom.grade, teacherConflict.classroom.room)} วิชา ${teacherConflict.offering.subject.code} ${teacherConflict.offering.subject.nameTh}${timeInfo} อยู่แล้ว`,
        };
      }
    }

    // 2. Check special room conflict across ALL schedules using real clock-time overlap (skip shared rooms)
    if (!roomShared && (effectiveRoomId || effectiveRoom)) {
      const sameDayRoomSlots = await tdb.timetableSlot.findMany({
        where: {
          yearId,
          termNumber,
          dayOfWeek,
          ...(effectiveRoomId ? { roomId: effectiveRoomId } : { roomName: effectiveRoom }),
          classroomId: { not: classroomId },
        },
        include: {
          classroom: { select: { grade: true, room: true } },
          offering: { include: { subject: { select: { code: true, nameTh: true } } } },
          schedule: { include: { periods: true } },
        },
      });
      const roomConflict = sameDayRoomSlots.find((sl) => {
        const otherPeriod = sl.schedule.periods.find((p) => p.periodNo === sl.periodNo);
        if (!otherPeriod) return sl.periodNo === periodNo;
        return timesOverlap(period.startTime, period.endTime, otherPeriod.startTime, otherPeriod.endTime);
      });
      if (roomConflict) {
        const otherP = roomConflict.schedule.periods.find((p) => p.periodNo === roomConflict.periodNo);
        const timeInfo = otherP ? ` (${otherP.startTime}–${otherP.endTime})` : "";
        return {
          error: `ห้องเรียนชน! "${effectiveRoom}" ถูกใช้งานโดยห้อง ${classLabel(roomConflict.classroom.grade, roomConflict.classroom.room)} (${roomConflict.offering.subject.nameTh})${timeInfo} อยู่แล้ว`,
        };
      }
    }

    await tdb.timetableSlot.upsert({
      where: {
        yearId_termNumber_classroomId_dayOfWeek_periodNo: {
          yearId,
          termNumber,
          classroomId,
          dayOfWeek,
          periodNo,
        },
      },
      create: {
        schoolId: school.id,
        yearId,
        termNumber,
        scheduleId,
        classroomId,
        offeringId,
        teacherId: offering.teacherId,
        dayOfWeek,
        periodNo,
        roomId: effectiveRoomId,
        roomName: effectiveRoom,
        isLocked,
        note,
      },
      update: {
        scheduleId,
        offeringId,
        teacherId: offering.teacherId,
        roomId: effectiveRoomId,
        roomName: effectiveRoom,
        isLocked,
        note,
      },
    });

    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    revalidatePath(`/${schoolCode}/manage/academic`);
    await refreshSite(school.code);
    return { ok: `ลงคาบ ${offering.subject.code} ${offering.subject.nameTh} เรียบร้อย` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "บันทึกคาบเรียนไม่สำเร็จ" };
  }
}

export async function swapOrMoveTimetableSlotAction(
  _prev: TimetableState,
  form: FormData,
): Promise<TimetableState> {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const yearId = String(form.get("yearId") ?? "");
  const termNumber = Number.parseInt(String(form.get("termNumber") ?? "1"), 10);
  const scheduleId = String(form.get("scheduleId") ?? "");
  const classroomId = String(form.get("classroomId") ?? "");
  const fromDay = Number.parseInt(String(form.get("fromDay") ?? "0"), 10);
  const fromPeriod = Number.parseInt(String(form.get("fromPeriod") ?? "0"), 10);
  const toDay = Number.parseInt(String(form.get("toDay") ?? "0"), 10);
  const toPeriod = Number.parseInt(String(form.get("toPeriod") ?? "0"), 10);

  if (!UUID.test(yearId) || !UUID.test(scheduleId) || !UUID.test(classroomId)) {
    return { error: "ข้อมูลปีการศึกษาหรือห้องเรียนไม่ครบถ้วน" };
  }
  if (fromDay === toDay && fromPeriod === toPeriod) {
    return { error: "เลือกคาบต้นทางและปลายทางเป็นช่องเดียวกัน" };
  }

  try {
    const { school } = await requireTimetableManager(schoolCode);
    let actionLabel = "ย้ายคาบเรียบร้อย";

    await tenantTx(school.id, async (tx) => {
      const [fromP, toP, fromSlot, toSlot] = await Promise.all([
        tx.bellPeriod.findUnique({ where: { scheduleId_periodNo: { scheduleId, periodNo: fromPeriod } } }),
        tx.bellPeriod.findUnique({ where: { scheduleId_periodNo: { scheduleId, periodNo: toPeriod } } }),
        tx.timetableSlot.findUnique({
          where: {
            yearId_termNumber_classroomId_dayOfWeek_periodNo: {
              yearId,
              termNumber,
              classroomId,
              dayOfWeek: fromDay,
              periodNo: fromPeriod,
            },
          },
          include: {
            offering: { include: { subject: { select: { code: true, nameTh: true } } } },
            teacher: { include: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
            room: { select: { id: true, name: true, shared: true } },
          },
        }),
        tx.timetableSlot.findUnique({
          where: {
            yearId_termNumber_classroomId_dayOfWeek_periodNo: {
              yearId,
              termNumber,
              classroomId,
              dayOfWeek: toDay,
              periodNo: toPeriod,
            },
          },
          include: {
            offering: { include: { subject: { select: { code: true, nameTh: true } } } },
            teacher: { include: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
            room: { select: { id: true, name: true, shared: true } },
          },
        }),
      ]);

      if (!fromSlot) throw new Error("ไม่พบคาบต้นทางที่ต้องการย้าย");
      if (!fromP || !toP || fromP.isBreak || toP.isBreak) throw new Error("ไม่สามารถย้ายลงในคาบพักได้");

      // Load all other-classroom slots on affected days + teacher unavailabilities for conflict validation
      const affectedDays = Array.from(new Set([fromDay, toDay]));
      const [otherSlots, unavails] = await Promise.all([
        tx.timetableSlot.findMany({
          where: {
            yearId,
            termNumber,
            dayOfWeek: { in: affectedDays },
            classroomId: { not: classroomId },
          },
          include: {
            classroom: { select: { grade: true, room: true } },
            offering: { include: { subject: { select: { code: true, nameTh: true } } } },
            schedule: { include: { periods: true } },
          },
        }),
        tx.teacherUnavailability.findMany({ where: { dayOfWeek: { in: affectedDays } } }),
      ]);

      const checkMove = (
        slot: NonNullable<typeof fromSlot>,
        destDay: number,
        destP: { startTime: string; endTime: string; periodNo: number },
      ) => {
        const teacherName = slot.teacher
          ? `${slot.teacher.person.prefix ?? ""}${slot.teacher.person.firstName} ${slot.teacher.person.lastName}`.trim()
          : "";

        if (slot.teacherId) {
          const blocked = unavails.find(
            (u) =>
              u.staffId === slot.teacherId &&
              u.dayOfWeek === destDay &&
              timesOverlap(destP.startTime, destP.endTime, u.startTime, u.endTime),
          );
          if (blocked) {
            throw new Error(
              `ย้ายไม่ได้: ${teacherName || "ครูผู้สอน"} ติดคาบหลีก (${blocked.reason}) เวลา ${blocked.startTime}–${blocked.endTime}`,
            );
          }

          const tConflict = otherSlots.find((o) => {
            if (o.dayOfWeek !== destDay || o.teacherId !== slot.teacherId) return false;
            const op = o.schedule.periods.find((p) => p.periodNo === o.periodNo);
            return op ? timesOverlap(destP.startTime, destP.endTime, op.startTime, op.endTime) : o.periodNo === destP.periodNo;
          });
          if (tConflict) {
            throw new Error(
              `ครูชน! ${teacherName || "ครูผู้สอน"} มีสอนห้อง ${classLabel(tConflict.classroom.grade, tConflict.classroom.room)} (${tConflict.offering.subject.code}) ในเวลานี้แล้ว`,
            );
          }
        }

        const isShared = slot.room?.shared ?? false;
        if (!isShared && (slot.roomId || slot.roomName)) {
          const rConflict = otherSlots.find((o) => {
            if (o.dayOfWeek !== destDay) return false;
            const sameRoom = slot.roomId ? o.roomId === slot.roomId : Boolean(slot.roomName && o.roomName === slot.roomName);
            if (!sameRoom) return false;
            const op = o.schedule.periods.find((p) => p.periodNo === o.periodNo);
            return op ? timesOverlap(destP.startTime, destP.endTime, op.startTime, op.endTime) : o.periodNo === destP.periodNo;
          });
          if (rConflict) {
            throw new Error(
              `ห้องชน! "${slot.room?.name ?? slot.roomName}" ถูกใช้งานโดยห้อง ${classLabel(rConflict.classroom.grade, rConflict.classroom.room)} ในเวลานี้แล้ว`,
            );
          }
        }
      };

      checkMove(fromSlot, toDay, toP);
      if (toSlot) {
        checkMove(toSlot, fromDay, fromP);
        // Atomic 3-step swap via temporary periodNo = 99
        await tx.timetableSlot.update({
          where: { id: fromSlot.id },
          data: { periodNo: 99 },
        });
        await tx.timetableSlot.update({
          where: { id: toSlot.id },
          data: { dayOfWeek: fromDay, periodNo: fromPeriod },
        });
        await tx.timetableSlot.update({
          where: { id: fromSlot.id },
          data: { dayOfWeek: toDay, periodNo: toPeriod },
        });
        actionLabel = `สลับคาบ ${fromSlot.offering.subject.code} ⇄ ${toSlot.offering.subject.code} เรียบร้อย`;
      } else {
        await tx.timetableSlot.update({
          where: { id: fromSlot.id },
          data: { dayOfWeek: toDay, periodNo: toPeriod },
        });
        actionLabel = `ย้ายคาบ ${fromSlot.offering.subject.code} ไปช่องใหม่เรียบร้อย`;
      }
    });

    revalidatePath(`/${schoolCode}/manage/academic/timetable`);
    revalidatePath(`/${schoolCode}/manage/academic`);
    await refreshSite(school.code);
    return { ok: actionLabel };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "สลับ/ย้ายคาบไม่สำเร็จ" };
  }
}

export async function deleteTimetableSlotAction(form: FormData) {
  const schoolCode = String(form.get("schoolCode") ?? "");
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  const { school } = await requireTimetableManager(schoolCode);
  await tenantDb(school.id).timetableSlot.delete({ where: { id } }).catch(() => {});
  revalidatePath(`/${schoolCode}/manage/academic/timetable`);
  revalidatePath(`/${schoolCode}/manage/academic`);
  await refreshSite(school.code);
}
