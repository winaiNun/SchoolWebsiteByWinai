"use client";

import { startTransition, useActionState, useMemo, useState } from "react";
import {
  createBellScheduleFromTemplateAction,
  deleteAcademicRoomAction,
  deleteBellScheduleAction,
  deleteTeacherUnavailabilityAction,
  deleteTimetableSlotAction,
  fixActivityPeriodAction,
  runAutoScheduleAction,
  saveAcademicRoomAction,
  saveCustomBellScheduleAction,
  saveTeacherUnavailabilityAction,
  saveTimetableSlotAction,
  swapOrMoveTimetableSlotAction,
  toggleSlotLockAction,
  type TimetableState,
} from "./actions";
import {
  BELL_TEMPLATES,
  DAYS_OF_WEEK,
  EDUCATION_STAGES,
  EDUCATION_STAGE_KEYS,
  ROOM_TYPES,
  ROOM_TYPE_KEYS,
  SUBJECT_GROUPS,
  SUBJECT_GROUP_KEYS,
  TERM_NUMBER_LABELS,
  type RoomTypeKey,
  type SubjectGroupKey,
} from "@/core/academic/meta";
import { GRADE_KEYS, GRADE_LEVELS, gradeLabel } from "@/core/students/grades";
import { submitWithoutReset } from "@/lib/form-submit";
import { ConfirmButton } from "@/components/confirm-button";
import { btn } from "@/components/backoffice/styles";
import { TimetablePrintArea, type PrintSheetItem } from "./timetable-print-sheet";

const input =
  "rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-2xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

type YearItem = { id: string; year: number; isCurrent: boolean };
type ClassroomItem = { id: string; yearId: string; grade: string; room: number; label: string };
type PeriodRow = { periodNo: number; label: string; startTime: string; endTime: string; isBreak: boolean };
type ScheduleItem = {
  id: string;
  name: string;
  stage: string;
  days: number[];
  isDefault: boolean;
  periods: PeriodRow[];
};
type RoomItem = {
  id: string;
  code: string;
  name: string;
  building: string;
  roomType: string;
  subjectGroup: string;
  ownerStaffId: string;
  ownerStaffName: string;
  capacity: number | null;
  shared: boolean;
};
type UnavailItem = {
  id: string;
  staffId: string;
  staffName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  reason: string;
};
type OfferingItem = {
  id: string;
  yearId: string;
  termNumber: number;
  classroomId: string;
  subjectCode: string;
  subjectName: string;
  subjectGroup: string;
  teacherId: string;
  teacherName: string;
  roomId: string;
  roomName: string;
  periodsPerWeek: number;
};
type SlotItem = {
  id: string;
  yearId: string;
  termNumber: number;
  scheduleId: string;
  classroomId: string;
  classroomLabel: string;
  offeringId: string;
  subjectCode: string;
  subjectName: string;
  subjectGroup: string;
  teacherId: string;
  teacherName: string;
  teacherShortName: string;
  dayOfWeek: number;
  periodNo: number;
  roomId: string;
  roomName: string;
  roomCode: string;
  isLocked: boolean;
  note: string;
};
type TeacherItem = { id: string; name: string; shortName: string; position: string };
type CatalogSubjectItem = { id: string; code: string; nameTh: string; kind: string; gradeLevel: string; hoursPerWeek: number };

const INITIAL_CUSTOM_PERIODS: { label: string; startTime: string; endTime: string; isBreak: boolean }[] = [
  { label: "คาบที่ 1", startTime: "08:30", endTime: "09:20", isBreak: false },
  { label: "คาบที่ 2", startTime: "09:20", endTime: "10:10", isBreak: false },
  { label: "คาบที่ 3", startTime: "10:10", endTime: "11:00", isBreak: false },
  { label: "พักกลางวัน (ม.ต้น)", startTime: "11:00", endTime: "11:50", isBreak: true },
  { label: "คาบที่ 4", startTime: "11:50", endTime: "12:40", isBreak: false },
  { label: "คาบที่ 5", startTime: "12:40", endTime: "13:30", isBreak: false },
  { label: "คาบที่ 6", startTime: "13:30", endTime: "14:20", isBreak: false },
  { label: "คาบที่ 7", startTime: "14:20", endTime: "15:10", isBreak: false },
];

export function TimetableManager({
  schoolCode,
  schoolName,
  schoolLogoUrl,
  directorName,
  academicHeadName,
  years,
  classrooms,
  schedules,
  rooms,
  unavailabilities,
  offerings,
  slots,
  teachers,
  subjects,
}: {
  schoolCode: string;
  schoolName: string;
  schoolLogoUrl: string | null;
  directorName: string;
  academicHeadName: string;
  years: YearItem[];
  classrooms: ClassroomItem[];
  schedules: ScheduleItem[];
  rooms: RoomItem[];
  unavailabilities: UnavailItem[];
  offerings: OfferingItem[];
  slots: SlotItem[];
  teachers: TeacherItem[];
  subjects: CatalogSubjectItem[];
}) {
  const [view, setView] = useState<"class" | "teacher" | "room-usage" | "master" | "bell" | "rooms" | "unavail">(
    schedules.length === 0 ? "bell" : "class",
  );
  const [printMode, setPrintMode] = useState<"none" | "single-landscape" | "batch-portrait">("none");
  const [showWorkflowGuide, setShowWorkflowGuide] = useState(false);
  const [selectedRoomUsageId, setSelectedRoomUsageId] = useState<string>(rooms[0]?.id ?? "");

  const [bellState, bellAction, bellPending] = useActionState<TimetableState, FormData>(createBellScheduleFromTemplateAction, {});
  const [customBellState, customBellAction, customBellPending] = useActionState<TimetableState, FormData>(saveCustomBellScheduleAction, {});
  const [slotState, slotAction, slotPending] = useActionState<TimetableState, FormData>(saveTimetableSlotAction, {});
  const [swapState, swapAction, swapPending] = useActionState<TimetableState, FormData>(swapOrMoveTimetableSlotAction, {});
  const [fixState, fixAction, fixPending] = useActionState<TimetableState, FormData>(fixActivityPeriodAction, {});
  const [autoState, autoAction, autoPending] = useActionState<TimetableState, FormData>(runAutoScheduleAction, {});
  const [roomState, roomAction, roomPending] = useActionState<TimetableState, FormData>(saveAcademicRoomAction, {});
  const [unavailState, unavailAction, unavailPending] = useActionState<TimetableState, FormData>(saveTeacherUnavailabilityAction, {});

  // Click-to-Swap / Move mode & Master Board states
  const [swapMode, setSwapMode] = useState(false);
  const [swapSource, setSwapSource] = useState<{ classroomId: string; scheduleId: string; day: number; periodNo: number } | null>(null);
  const [masterDay, setMasterDay] = useState<number>(1); // 1..6 or 0 = All days
  const [masterHighlightTeacherId, setMasterHighlightTeacherId] = useState<string>("");
  const [masterHighlightRoomId, setMasterHighlightRoomId] = useState<string>("");

  const [selectedYearId, setSelectedYearId] = useState<string>(years[0]?.id ?? "");
  const [selectedTerm, setSelectedTerm] = useState<number>(1);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(schedules[0]?.id ?? "");
  const yearClassrooms = useMemo(() => classrooms.filter((c) => c.yearId === selectedYearId), [classrooms, selectedYearId]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(yearClassrooms[0]?.id ?? "");
  const effectiveClassroom = yearClassrooms.find((c) => c.id === selectedClassroomId) ?? yearClassrooms[0] ?? null;
  const effectiveClassroomId = effectiveClassroom?.id ?? "";
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id ?? "");

  const [editingCell, setEditingCell] = useState<{ day: number; periodNo: number } | null>(null);
  const [showFixBar, setShowFixBar] = useState(false);
  const [fixSubjectId, setFixSubjectId] = useState("");
  const [fixTargetStage, setFixTargetStage] = useState("LOWER_SECONDARY");
  const [fixPeriodCount, setFixPeriodCount] = useState(1);
  const [activityNameInput, setActivityNameInput] = useState("ลูกเสือ–เนตรนารี");

  // Custom Bell Schedule Editor state
  const [editingBellId, setEditingBellId] = useState<string>("");
  const [bellName, setBellName] = useState<string>("");
  const [bellStage, setBellStage] = useState<string>("LOWER_SECONDARY");
  const [bellDays, setBellDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [bellPeriods, setBellPeriods] = useState(INITIAL_CUSTOM_PERIODS);

  function loadScheduleIntoEditor(sc: ScheduleItem) {
    setEditingBellId(sc.id);
    setBellName(sc.name);
    setBellStage(sc.stage);
    setBellDays(sc.days);
    setBellPeriods(sc.periods.map((p) => ({ label: p.label, startTime: p.startTime, endTime: p.endTime, isBreak: p.isBreak })));
  }

  function resetBellEditor() {
    setEditingBellId("");
    setBellName("");
    setBellStage("LOWER_SECONDARY");
    setBellDays([1, 2, 3, 4, 5]);
    setBellPeriods(INITIAL_CUSTOM_PERIODS);
  }

  const activeSchedule = schedules.find((s) => s.id === selectedScheduleId) ?? schedules[0] ?? null;
  const schedMap = useMemo(() => new Map(schedules.map((sc) => [sc.id, sc])), [schedules]);

  const classOfferings = useMemo(
    () =>
      offerings.filter(
        (o) => o.yearId === selectedYearId && o.termNumber === selectedTerm && o.classroomId === effectiveClassroomId,
      ),
    [offerings, selectedYearId, selectedTerm, effectiveClassroomId],
  );

  const classSlots = useMemo(
    () =>
      slots.filter(
        (s) => s.yearId === selectedYearId && s.termNumber === selectedTerm && s.classroomId === effectiveClassroomId,
      ),
    [slots, selectedYearId, selectedTerm, effectiveClassroomId],
  );

  const classSlotMap = useMemo(() => {
    const m = new Map<string, SlotItem>();
    for (const sl of classSlots) m.set(`${sl.dayOfWeek}-${sl.periodNo}`, sl);
    return m;
  }, [classSlots]);

  const scheduledCountByOffering = useMemo(() => {
    const m = new Map<string, number>();
    for (const sl of classSlots) m.set(sl.offeringId, (m.get(sl.offeringId) ?? 0) + 1);
    return m;
  }, [classSlots]);

  const teacherSlots = useMemo(
    () =>
      slots.filter(
        (s) => s.yearId === selectedYearId && s.termNumber === selectedTerm && s.teacherId === selectedTeacherId,
      ),
    [slots, selectedYearId, selectedTerm, selectedTeacherId],
  );

  const teacherTimeColumns = useMemo(() => {
    const map = new Map<string, { startTime: string; endTime: string }>();
    for (const sc of schedules) {
      for (const p of sc.periods) {
        const key = `${p.startTime}-${p.endTime}`;
        if (!map.has(key)) map.set(key, { startTime: p.startTime, endTime: p.endTime });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [schedules]);

  const teacherSlotByTime = useMemo(() => {
    const m = new Map<string, SlotItem>();
    for (const sl of teacherSlots) {
      const sc = schedMap.get(sl.scheduleId);
      const p = sc?.periods.find((row) => row.periodNo === sl.periodNo);
      if (p) m.set(`${sl.dayOfWeek}-${p.startTime}-${p.endTime}`, sl);
    }
    return m;
  }, [teacherSlots, schedMap]);

  const activeEditingSlot = editingCell ? classSlotMap.get(`${editingCell.day}-${editingCell.periodNo}`) ?? null : null;

  // Room & Building Capacity Analyzer for the Rooms tab
  const roomAnalysis = useMemo(() => {
    const termOfferings = offerings.filter((o) => o.yearId === selectedYearId && o.termNumber === selectedTerm);
    const totalOfferingPeriods = termOfferings.reduce((sum, o) => sum + o.periodsPerWeek, 0);
    const teachingPeriodsPerDay = activeSchedule
      ? activeSchedule.periods.filter((p) => !p.isBreak).length
      : 7;
    const daysPerWeek = activeSchedule ? activeSchedule.days.length : 5;
    const weeklySlotsPerRoom = Math.max(1, teachingPeriodsPerDay * daysPerWeek);

    const exclusiveRooms = rooms.filter((r) => !r.shared);
    const sharedRooms = rooms.filter((r) => r.shared);
    const regularClassrooms = exclusiveRooms.filter((r) => r.roomType === "CLASSROOM");
    const specialRooms = exclusiveRooms.filter((r) => r.roomType !== "CLASSROOM");

    const totalWeeklyCapacity = exclusiveRooms.length * weeklySlotsPerRoom;
    const utilizationPct = totalWeeklyCapacity > 0 ? Math.round((totalOfferingPeriods / totalWeeklyCapacity) * 100) : 0;
    // Recommend at least 85% ceiling so timetable solver has breathing room to avoid collisions
    const recommendedExclusiveRooms = Math.max(
      yearClassrooms.length,
      totalOfferingPeriods > 0 ? Math.ceil(totalOfferingPeriods / (weeklySlotsPerRoom * 0.85)) : 0,
    );
    const shortageRooms = Math.max(0, recommendedExclusiveRooms - exclusiveRooms.length);

    // Check per-room overload (exclusive rooms whose assigned offerings exceed weeklySlotsPerRoom)
    const perRoomPeriods = new Map<string, number>();
    for (const o of termOfferings) {
      if (o.roomId) {
        perRoomPeriods.set(o.roomId, (perRoomPeriods.get(o.roomId) ?? 0) + o.periodsPerWeek);
      }
    }
    const overloadedRooms = exclusiveRooms
      .map((r) => ({ room: r, used: perRoomPeriods.get(r.id) ?? 0 }))
      .filter((x) => x.used > weeklySlotsPerRoom);

    return {
      classroomCount: yearClassrooms.length,
      offeringCount: termOfferings.length,
      totalOfferingPeriods,
      weeklySlotsPerRoom,
      exclusiveCount: exclusiveRooms.length,
      regularCount: regularClassrooms.length,
      specialCount: specialRooms.length,
      sharedCount: sharedRooms.length,
      totalWeeklyCapacity,
      utilizationPct,
      recommendedExclusiveRooms,
      shortageRooms,
      overloadedRooms,
    };
  }, [offerings, selectedYearId, selectedTerm, activeSchedule, rooms, yearClassrooms.length]);

  // Build printable items for A4 Landscape (single) or A4 Portrait (2 per page batch)
  const printItems = useMemo((): PrintSheetItem[] => {
    if (printMode === "none" || !activeSchedule) return [];

    const toPrintSlot = (sl: SlotItem) => {
      const sc = schedMap.get(sl.scheduleId);
      const p = sc?.periods.find((row) => row.periodNo === sl.periodNo);
      return {
        dayOfWeek: sl.dayOfWeek,
        periodNo: sl.periodNo,
        subjectCode: sl.subjectCode,
        subjectName: sl.subjectName,
        teacherShortName: sl.teacherShortName,
        classroomLabel: sl.classroomLabel,
        roomCodeOrName: sl.roomCode || sl.roomName,
        startTime: p?.startTime ?? "",
        endTime: p?.endTime ?? "",
      };
    };

    const buildLegend = (list: SlotItem[]) => {
      const map = new Map<string, string>();
      for (const sl of list) {
        if (!map.has(sl.subjectCode)) map.set(sl.subjectCode, sl.subjectName);
      }
      return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
    };

    if (view === "class") {
      const targetRooms =
        printMode === "batch-portrait"
          ? yearClassrooms
          : effectiveClassroom
            ? [effectiveClassroom]
            : [];
      return targetRooms.map((rm) => {
        const rmSlots = slots.filter(
          (sl) => sl.yearId === selectedYearId && sl.termNumber === selectedTerm && sl.classroomId === rm.id,
        );
        const rmSched = (rmSlots[0] ? schedMap.get(rmSlots[0].scheduleId) : null) ?? activeSchedule;
        return {
          id: rm.id,
          title: `ชั้น ${rm.label}`,
          subtitle: `รวม ${rmSlots.length} คาบ/สัปดาห์ · ${rmSched.name}`,
          mode: "class",
          days: rmSched.days,
          columns: rmSched.periods.map((p) => ({
            key: `p-${p.periodNo}`,
            label: p.label,
            startTime: p.startTime,
            endTime: p.endTime,
            isBreak: p.isBreak,
            periodNo: p.periodNo,
          })),
          slots: rmSlots.map(toPrintSlot),
          subjectLegend: buildLegend(rmSlots),
        };
      });
    }

    if (view === "teacher") {
      const teachingStaff =
        printMode === "batch-portrait"
          ? teachers.filter((t) =>
              slots.some((sl) => sl.yearId === selectedYearId && sl.termNumber === selectedTerm && sl.teacherId === t.id),
            )
          : teachers.filter((t) => t.id === selectedTeacherId);
      return teachingStaff.map((t) => {
        const tSlots = slots.filter(
          (sl) => sl.yearId === selectedYearId && sl.termNumber === selectedTerm && sl.teacherId === t.id,
        );
        return {
          id: t.id,
          title: t.name,
          subtitle: `ภาระงานสอนรวม ${tSlots.length} คาบ/สัปดาห์`,
          mode: "teacher",
          days: activeSchedule.days,
          columns: teacherTimeColumns.map((col, idx) => ({
            key: `${col.startTime}-${col.endTime}`,
            label: `ช่วง ${idx + 1}`,
            startTime: col.startTime,
            endTime: col.endTime,
            isBreak: false,
          })),
          slots: tSlots.map(toPrintSlot),
          subjectLegend: buildLegend(tSlots),
        };
      });
    }
    if (view === "room-usage") {
      const targetRooms =
        printMode === "batch-portrait"
          ? rooms.filter((r) =>
              slots.some((sl) => sl.yearId === selectedYearId && sl.termNumber === selectedTerm && sl.roomId === r.id),
            )
          : rooms.filter((r) => r.id === selectedRoomUsageId);
      return targetRooms.map((r) => {
        const rSlots = slots.filter(
          (sl) => sl.yearId === selectedYearId && sl.termNumber === selectedTerm && sl.roomId === r.id,
        );
        return {
          id: r.id,
          title: `${r.code} ${r.name}`,
          subtitle: `ใช้งานรวม ${rSlots.length} คาบ/สัปดาห์${r.building ? ` · ${r.building}` : ""}`,
          mode: "room",
          days: activeSchedule.days,
          columns: teacherTimeColumns.map((col, idx) => ({
            key: `${col.startTime}-${col.endTime}`,
            label: `ช่วง ${idx + 1}`,
            startTime: col.startTime,
            endTime: col.endTime,
            isBreak: false,
          })),
          slots: rSlots.map(toPrintSlot),
          subjectLegend: buildLegend(rSlots),
        };
      });
    }
    return [];
  }, [
    printMode,
    activeSchedule,
    view,
    yearClassrooms,
    effectiveClassroom,
    slots,
    selectedYearId,
    selectedTerm,
    schedMap,
    teachers,
    selectedTeacherId,
    teacherTimeColumns,
    rooms,
    selectedRoomUsageId,
  ]);

  function triggerPrint(mode: "single-landscape" | "batch-portrait") {
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
    }, 120);
  }

  const selectedYearObj = years.find((y) => y.id === selectedYearId);

  const roomSharedMap = useMemo(() => new Map(rooms.map((r) => [r.id, r.shared])), [rooms]);
  const termSlots = useMemo(
    () => slots.filter((sl) => sl.yearId === selectedYearId && sl.termNumber === selectedTerm),
    [slots, selectedYearId, selectedTerm],
  );
  const masterSlotMap = useMemo(() => {
    const m = new Map<string, SlotItem>();
    for (const sl of termSlots) m.set(`${sl.classroomId}-${sl.dayOfWeek}-${sl.periodNo}`, sl);
    return m;
  }, [termSlots]);

  function clientTimesOverlap(a1: string, a2: string, b1: string, b2: string) {
    return a1 < b2 && b1 < a2;
  }

  /** Real-time client conflict check for Click-to-Swap/Move preview (returns null if safe, or Thai reason if blocked). */
  function getSwapConflictReason(
    src: { classroomId: string; scheduleId: string; day: number; periodNo: number },
    destDay: number,
    destPeriodNo: number,
  ): string | null {
    if (src.day === destDay && src.periodNo === destPeriodNo) return null;
    const sc = schedMap.get(src.scheduleId) ?? activeSchedule;
    if (!sc) return "ไม่พบโครงสร้างคาบเรียน";
    const srcP = sc.periods.find((p) => p.periodNo === src.periodNo);
    const destP = sc.periods.find((p) => p.periodNo === destPeriodNo);
    if (!srcP || !destP || srcP.isBreak || destP.isBreak) return "ไม่สามารถย้ายลงคาบพักได้";

    const srcSlot = masterSlotMap.get(`${src.classroomId}-${src.day}-${src.periodNo}`);
    if (!srcSlot) return "ไม่พบคาบต้นทาง";
    const destSlot = masterSlotMap.get(`${src.classroomId}-${destDay}-${destPeriodNo}`) ?? null;

    const validateOne = (slot: SlotItem, day: number, period: PeriodRow): string | null => {
      if (slot.teacherId) {
        const blocked = unavailabilities.find(
          (u) => u.staffId === slot.teacherId && u.dayOfWeek === day && clientTimesOverlap(period.startTime, period.endTime, u.startTime, u.endTime),
        );
        if (blocked) return `ครูติดคาบหลีก (${blocked.reason})`;

        const tConflict = termSlots.find((o) => {
          if (o.classroomId === slot.classroomId || o.dayOfWeek !== day || o.teacherId !== slot.teacherId) return false;
          const osc = schedMap.get(o.scheduleId);
          const op = osc?.periods.find((p) => p.periodNo === o.periodNo);
          return op ? clientTimesOverlap(period.startTime, period.endTime, op.startTime, op.endTime) : o.periodNo === period.periodNo;
        });
        if (tConflict) return `ครูชนกับ ${tConflict.classroomLabel} (${tConflict.subjectCode})`;
      }

      const shared = slot.roomId ? Boolean(roomSharedMap.get(slot.roomId)) : false;
      if (!shared && (slot.roomId || slot.roomName)) {
        const rConflict = termSlots.find((o) => {
          if (o.classroomId === slot.classroomId || o.dayOfWeek !== day) return false;
          const sameRoom = slot.roomId ? o.roomId === slot.roomId : Boolean(slot.roomName && o.roomName === slot.roomName);
          if (!sameRoom) return false;
          const osc = schedMap.get(o.scheduleId);
          const op = osc?.periods.find((p) => p.periodNo === o.periodNo);
          return op ? clientTimesOverlap(period.startTime, period.endTime, op.startTime, op.endTime) : o.periodNo === period.periodNo;
        });
        if (rConflict) return `ห้อง ${slot.roomCode || slot.roomName} ชนกับ ${rConflict.classroomLabel}`;
      }
      return null;
    };

    const err1 = validateOne(srcSlot, destDay, destP);
    if (err1) return err1;
    if (destSlot) {
      const err2 = validateOne(destSlot, src.day, srcP);
      if (err2) return `คาบปลายทางสลับกลับมาไม่ได้: ${err2}`;
    }
    return null;
  }

  function executeSwapOrMove(
    src: { classroomId: string; scheduleId: string; day: number; periodNo: number },
    destDay: number,
    destPeriodNo: number,
  ) {
    const fd = new FormData();
    fd.set("schoolCode", schoolCode);
    fd.set("yearId", selectedYearId);
    fd.set("termNumber", String(selectedTerm));
    fd.set("scheduleId", src.scheduleId);
    fd.set("classroomId", src.classroomId);
    fd.set("fromDay", String(src.day));
    fd.set("fromPeriod", String(src.periodNo));
    fd.set("toDay", String(destDay));
    fd.set("toPeriod", String(destPeriodNo));
    setSwapSource(null);
    startTransition(() => {
      swapAction(fd);
    });
  }

  return (
    <>
      {/* Dedicated Print-Only Area (A4 Landscape Single OR A4 Portrait 2-per-page Batch) */}
      <TimetablePrintArea
        printMode={printMode}
        schoolName={schoolName}
        schoolLogoUrl={schoolLogoUrl}
        academicYear={selectedYearObj?.year ?? null}
        termNumber={selectedTerm}
        directorName={directorName}
        academicHeadName={academicHeadName}
        items={printItems}
      />

      {/* Interactive Back-office UI (hidden during print) */}
      <div className="space-y-6 print:hidden">
        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-3 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "class", label: "ตารางเรียนรายห้อง" },
                { id: "teacher", label: "ตารางสอนรายครู" },
                { id: "room-usage", label: "ตารางการใช้ห้องเรียน" },
                { id: "master", label: "ตารางรวมทั้งโรงเรียน (Master)" },
                { id: "bell", label: `คาบเรียน (${schedules.length})` },
                { id: "rooms", label: `คลังห้องเรียน (${rooms.length})` },
                { id: "unavail", label: `คาบหลีก/ประชุมครู (${unavailabilities.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setView(t.id)}
                className={
                  view === t.id
                    ? "rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs sm:text-sm"
                    : "rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 sm:text-sm dark:text-zinc-300 dark:hover:bg-zinc-800"
                }
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowWorkflowGuide(true)}
              className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
            >
              📖 คู่มือขั้นตอนการใช้งาน
            </button>
            {(view === "class" || view === "teacher" || view === "room-usage") && activeSchedule && (
              <>
                <button
                  type="button"
                  onClick={() => triggerPrint("single-landscape")}
                  className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  พิมพ์ A4 แนวนอน ({view === "class" ? "ห้องเรียนนี้" : view === "teacher" ? "ครูคนนี้" : "ห้องนี้"})
                </button>
                <button
                  type="button"
                  onClick={() => triggerPrint("batch-portrait")}
                  className="rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300"
                >
                  พิมพ์ทั้งหมด A4 แนวตั้ง (2 ตาราง/แผ่น)
                </button>
              </>
            )}
          </div>
        </div>

        {/* Responsive Workflow Guide Popup Modal (Timetable) */}
        {showWorkflowGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-6"
            onClick={() => setShowWorkflowGuide(false)}
          >
            <div
              className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                <div>
                  <h2 className="text-base font-bold text-zinc-900 sm:text-lg dark:text-zinc-100">
                    คู่มือขั้นตอนการใช้งาน — งานจัดตารางเรียน–ตารางสอน
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    ลำดับการทำงานที่แนะนำเพื่อให้ระบบจัดตารางอัตโนมัติแม่นยำ 100% ไม่ชนครู ไม่ชนห้อง และรองรับทุกช่วงชั้น
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWorkflowGuide(false)}
                  className="rounded-lg px-2.5 py-1 text-sm font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  ปิด ✕
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-xs leading-relaxed text-zinc-700 sm:text-sm dark:text-zinc-300">
                <li className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <b className="text-indigo-700 dark:text-indigo-400">ขั้นที่ 1 — ตั้งโครงสร้างคาบเรียน (แท็บ คาบเรียน):</b> สร้างชุดเวลาเรียน (รองรับแยกชุด ม.ต้น / ม.ปลาย ที่พักเที่ยงคนละเวลา ระบบตรวจชนด้วยเวลาจริง HH:MM)
                </li>
                <li className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <b className="text-indigo-700 dark:text-indigo-400">ขั้นที่ 2 — เพิ่มคลังห้องเรียนและตรวจความเพียงพอ (แท็บ คลังห้องเรียน):</b> เพิ่มห้องเรียนปกติ ห้องปฏิบัติการ (วิทย์/คอม/ศิลปะ) และห้องใช้ร่วมกัน (โรงยิม/หอประชุม) ดูแผงวิเคราะห์ด้านบนเพื่อเช็กว่าห้องเพียงพอต่อจำนวนคาบหรือไม่
                </li>
                <li className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <b className="text-indigo-700 dark:text-indigo-400">ขั้นที่ 3 — ตั้งคาบหลีก / ประชุมครู (แท็บ คาบหลีก/ประชุมครู):</b> ระบุวัน–เวลาประชุมผู้บริหารหรือหัวหน้ากลุ่มสาระ ระบบจะไม่จัดสอนในช่วงเวลานั้นเด็ดขาด
                </li>
                <li className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <b className="text-indigo-700 dark:text-indigo-400">ขั้นที่ 4 — ฟิกคาบกิจกรรม / โฮมรูม (ปุ่ม + ฟิกคาบกิจกรรม):</b> ล็อกโฮมรูมคาบ 1 ทุกวัน หรือล็อกลูกเสือ/ชุมนุมพร้อมกันทั้งระดับ โดยเลือกรหัสวิชาจริงจากคลังเพื่อไม่ให้ Auto สุ่มซ้ำ (หากล็อกโฮมรูมคาบ 1 ระบบจะบังคับคาบ 2 ให้เต็มทุกห้องอัตโนมัติ)
                </li>
                <li className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <b className="text-indigo-700 dark:text-indigo-400">ขั้นที่ 5 — กดจัดตารางอัตโนมัติ (✨ Auto-Schedule):</b> ระบบจัดครบทุกห้องพร้อมคงคาบที่ล็อกไว้ รองรับคาบติดกันสูงสุด 4 คาบ (เช่น 2+2, 3+1, 4), กระจายภาระสอนครูทุกวัน และลดคาบว่างฟันหลอกลางวัน
                </li>
                <li className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <b className="text-indigo-700 dark:text-indigo-400">ขั้นที่ 6 — ตรวจสอบ แก้ไข และพิมพ์ A4:</b> เปิดดู <b>ตารางรวมทั้งโรงเรียน (Master)</b> เพื่อไฮไลต์ติดตามครู/ห้อง Lab, ดู <b>ตารางการใช้ห้องเรียน</b>, ใช้ <b>⇄ โหมดคลิกสลับ/ย้ายคาบ</b> (ไฮไลต์สีเขียวช่องที่สลับได้จริง), แล้วกดพิมพ์ A4 แนวนอน หรือ A4 แนวตั้ง (2 ตาราง/แผ่น)
                </li>
              </ol>
            </div>
          </div>
        )}

        {/* VIEW: Room Registry */}
        {view === "rooms" && (
          <div className="space-y-6">
            {/* Automatic Room Capacity & Shortage Analyzer */}
            <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/40 p-5 shadow-2xs dark:border-indigo-900/50 dark:from-indigo-950/30 dark:via-zinc-900 dark:to-sky-950/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-indigo-950 dark:text-indigo-200">
                    วิเคราะห์ความเพียงพอของห้องเรียนและอาคาร (อัตโนมัติ)
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    คำนวณจากจำนวนชั้น/ห้องเรียนจริง + รายวิชาและคาบที่เปิดสอนในปีการศึกษา {selectedYearObj?.year ?? "—"} ({TERM_NUMBER_LABELS[selectedTerm]}) เทียบกับความจุคลังห้องเรียน ({roomAnalysis.weeklySlotsPerRoom} คาบ/ห้อง/สัปดาห์)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select value={selectedYearId} onChange={(e) => setSelectedYearId(e.target.value)} className={`${input} py-1.5 text-xs`}>
                    {years.map((y) => (
                      <option key={y.id} value={y.id}>
                        ปี {y.year}
                      </option>
                    ))}
                  </select>
                  <select value={selectedTerm} onChange={(e) => setSelectedTerm(Number(e.target.value))} className={`${input} py-1.5 text-xs`}>
                    {[1, 2, 0].map((t) => (
                      <option key={t} value={t}>
                        {TERM_NUMBER_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">ชั้น/ห้องเรียนทั้งหมด</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {roomAnalysis.classroomCount} <span className="text-xs font-normal text-zinc-500">ห้อง</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    เปิดสอน {roomAnalysis.offeringCount} รายวิชา
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">ความต้องการคาบเรียนรวม</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-indigo-700 dark:text-indigo-400">
                    {roomAnalysis.totalOfferingPeriods} <span className="text-xs font-normal text-zinc-500">คาบ/สัปดาห์</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    เฉลี่ย {roomAnalysis.classroomCount > 0 ? Math.round(roomAnalysis.totalOfferingPeriods / roomAnalysis.classroomCount) : 0} คาบ/ห้อง
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">ห้องเรียนในคลัง (ไม่รวมห้องร่วม)</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {roomAnalysis.exclusiveCount} <span className="text-xs font-normal text-zinc-500">ห้อง</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    ปกติ {roomAnalysis.regularCount} · ปฏิบัติการ/เฉพาะ {roomAnalysis.specialCount} · ร่วม {roomAnalysis.sharedCount}
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">อัตราใช้ความจุห้องรวม</div>
                  <div
                    className={`mt-1 text-2xl font-bold tabular-nums ${
                      roomAnalysis.exclusiveCount === 0 || roomAnalysis.utilizationPct > 90
                        ? "text-red-600 dark:text-red-400"
                        : roomAnalysis.utilizationPct > 80
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-700 dark:text-emerald-400"
                    }`}
                  >
                    {roomAnalysis.exclusiveCount > 0 ? `${roomAnalysis.utilizationPct}%` : "—"}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    รองรับได้ {roomAnalysis.totalWeeklyCapacity} คาบ/สัปดาห์
                  </div>
                </div>
              </div>

              {/* Actionable Recommendations */}
              <div className="mt-4 space-y-2 text-xs">
                {roomAnalysis.shortageRooms > 0 ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                    <b>คำเตือน — ห้องเรียนอาจไม่พอ:</b> มีชั้นเรียนทั้งหมด <b>{roomAnalysis.classroomCount} ห้อง</b> และต้องใช้ทั้งหมด{" "}
                    <b>{roomAnalysis.totalOfferingPeriods} คาบ/สัปดาห์</b> แต่ในคลังมีห้องใช้งานจริงเพียง{" "}
                    <b>{roomAnalysis.exclusiveCount} ห้อง</b> แนะนำให้เพิ่มห้องเรียน/ห้องปฏิบัติการอีกอย่างน้อย{" "}
                    <b>{roomAnalysis.shortageRooms} ห้อง</b> (เป้าหมายที่แนะนำ ≥ {roomAnalysis.recommendedExclusiveRooms} ห้อง) เพื่อให้จัดตารางได้ไม่ชนกัน
                  </div>
                ) : roomAnalysis.utilizationPct > 85 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                    <b>คำแนะนำ — ห้องเรียนใช้งานค่อนข้างแน่น ({roomAnalysis.utilizationPct}%):</b> อาจจัดตารางชนกันได้ง่ายในบางคาบ แนะนำให้เพิ่มห้องสำรองอีก 1–2 ห้อง หรือตั้งห้องกิจกรรม/ลานกีฬาเป็น &ldquo;ห้องใช้ร่วมกันได้&rdquo;
                  </div>
                ) : roomAnalysis.classroomCount > 0 ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <b>สถานะดี — ห้องเรียนเพียงพอ:</b> จำนวนห้องในคลัง ({roomAnalysis.exclusiveCount} ห้อง) เพียงพอต่อ {roomAnalysis.classroomCount} ชั้นเรียนและ {roomAnalysis.totalOfferingPeriods} คาบเรียนต่อสัปดาห์ (ใช้ความจุ {roomAnalysis.utilizationPct}%)
                  </div>
                ) : null}

                {roomAnalysis.overloadedRooms.length > 0 && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                    <b>พบห้องเฉพาะที่มีคาบเรียนเกินความจุรายสัปดาห์ ({roomAnalysis.weeklySlotsPerRoom} คาบ/สัปดาห์):</b>{" "}
                    {roomAnalysis.overloadedRooms
                      .map(
                        (x) =>
                          `${x.room.code} ${x.room.name} (${x.used}/${roomAnalysis.weeklySlotsPerRoom} คาบ — ต้องหาเพิ่มอย่างน้อย ${Math.ceil(x.used / roomAnalysis.weeklySlotsPerRoom) - 1} ห้อง)`,
                      )
                      .join(", ")}
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-base font-bold">เพิ่มห้องเรียน / ห้องปฏิบัติการเข้าคลัง</h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                การเลือกห้องจากคลังช่วยป้องกันการพิมพ์ชื่อห้องไม่ตรงกัน และทำให้ระบบตรวจจับการชนของห้องเรียนได้แม่นยำ 100%
              </p>
              <form action={roomAction} className="mt-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input type="hidden" name="schoolCode" value={schoolCode} />
                <label className="flex flex-col gap-1 text-sm">
                  <span>รหัสห้อง *</span>
                  <input name="code" required placeholder="เช่น 101, SCI-1" className={input} />
                </label>
                <label className="flex flex-col gap-1 text-sm lg:col-span-2">
                  <span>ชื่อห้องเรียน / ห้องปฏิบัติการ *</span>
                  <input name="name" required placeholder="เช่น อาคาร 1 ห้อง 101 / ห้องคอมพิวเตอร์ 1" className={input} />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span>อาคาร</span>
                  <input name="building" placeholder="เช่น อาคาร 1" className={input} />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span>ประเภทห้อง</span>
                  <select name="roomType" defaultValue="CLASSROOM" className={input}>
                    {ROOM_TYPE_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {ROOM_TYPES[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm lg:col-span-2">
                  <span>หมวด/กลุ่มสาระของห้อง (ไม่บังคับ — สำหรับระบบ Room Pool)</span>
                  <select name="subjectGroup" defaultValue="" className={input}>
                    <option value="">— ห้องทั่วไป (ไม่ระบุหมวดวิชา) —</option>
                    {SUBJECT_GROUP_KEYS.map((k) => (
                      <option key={k} value={k}>
                        หมวด{SUBJECT_GROUPS[k].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm lg:col-span-2">
                  <span>ครูเจ้าของห้องประจำ (ไม่บังคับ)</span>
                  <select name="ownerStaffId" defaultValue="" className={input}>
                    <option value="">— ห้องส่วนกลาง (ไม่มีเจ้าของประจำ) —</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="inline-flex items-center gap-2 text-xs sm:col-span-2 lg:col-span-4">
                  <input type="checkbox" name="shared" />
                  <span>ห้องใช้ร่วมกันได้หลายห้องพร้อมกัน (เช่น ลานกิจกรรม, สนามกีฬา, หอประชุม — ไม่เตือนห้องชน)</span>
                </label>
                <div className="flex items-center justify-end gap-2 lg:col-span-2">
                  <button disabled={roomPending} className={btn("primary", "sm")}>
                    {roomPending ? "กำลังบันทึก…" : "+ เพิ่มห้องเรียน"}
                  </button>
                </div>
              </form>
              {roomState.error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{roomState.error}</p>}
              {roomState.ok && <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">{roomState.ok}</p>}
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-base font-bold">คลังห้องเรียนทั้งหมด ({rooms.length} ห้อง)</h2>
              {rooms.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">ยังไม่มีห้องเรียนในคลัง</p>
              ) : (
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {rooms.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950/40"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-xs font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                            {r.code}
                          </span>
                          <span className="font-semibold">{r.name}</span>
                        </div>
                        <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                          {ROOM_TYPES[r.roomType as RoomTypeKey] ?? r.roomType}
                          {r.building && ` · ${r.building}`}
                          {r.subjectGroup && ` · หมวด${SUBJECT_GROUPS[r.subjectGroup as SubjectGroupKey]?.short ?? r.subjectGroup}`}
                          {r.ownerStaffName && ` · เจ้าของ: ${r.ownerStaffName}`}
                          {r.shared && " · ใช้ร่วมกันได้"}
                        </div>
                      </div>
                      <form action={deleteAcademicRoomAction}>
                        <input type="hidden" name="schoolCode" value={schoolCode} />
                        <input type="hidden" name="id" value={r.id} />
                        <ConfirmButton
                          message={`ลบห้อง "${r.name}" ออกจากคลัง?`}
                          confirmText="ลบห้อง"
                          className="rounded-lg border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                        >
                          ลบ
                        </ConfirmButton>
                      </form>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* VIEW: Teacher Unavailabilities (Executive Meetings / Part-time Constraints) */}
        {view === "unavail" && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-base font-bold">กำหนดคาบหลีก / เวลาประชุมของครูและฝ่ายบริหาร</h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                เช่น ครูที่เป็นรอง ผอ./หัวหน้ากลุ่มสาระต้องประชุมวันอังคาร 13:30–15:10 — ระบบทั้งจัดมือและจัด Auto จะไม่ลงคาบสอนในช่วงเวลานี้เด็ดขาด
              </p>
              <form action={unavailAction} className="mt-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input type="hidden" name="schoolCode" value={schoolCode} />
                <label className="flex flex-col gap-1 text-sm lg:col-span-2">
                  <span>ครู / ผู้บริหาร</span>
                  <select name="staffId" required className={input}>
                    <option value="">— เลือกบุคลากร —</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.position})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span>วัน</span>
                  <select name="dayOfWeek" defaultValue="2" className={input}>
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d.day} value={d.day}>
                        วัน{d.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span>ตั้งแต่เวลา</span>
                  <input type="time" name="startTime" defaultValue="13:30" required className={input} />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span>ถึงเวลา</span>
                  <input type="time" name="endTime" defaultValue="15:10" required className={input} />
                </label>
                <label className="flex flex-col gap-1 text-sm sm:col-span-2 lg:col-span-4">
                  <span>เหตุผล / เงื่อนไข</span>
                  <input name="reason" defaultValue="ประชุมฝ่ายบริหาร" placeholder="เช่น ประชุมฝ่ายบริหาร / สอนพิเศษนอกสถานที่" className={input} />
                </label>
                <button disabled={unavailPending} className={btn("primary", "sm")}>
                  {unavailPending ? "กำลังบันทึก…" : "+ เพิ่มคาบหลีก"}
                </button>
              </form>
              {unavailState.error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{unavailState.error}</p>}
              {unavailState.ok && <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">{unavailState.ok}</p>}
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-base font-bold">รายการคาบหลีกทั้งหมด ({unavailabilities.length})</h2>
              {unavailabilities.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">ยังไม่มีรายการคาบหลีกของครู</p>
              ) : (
                <div className="mt-4 divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                  {unavailabilities.map((u) => (
                    <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                      <div>
                        <span className="font-semibold">{u.staffName}</span>
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          วัน{DAYS_OF_WEEK.find((d) => d.day === u.dayOfWeek)?.label} {u.startTime}–{u.endTime}
                        </span>
                        <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">{u.reason}</span>
                      </div>
                      <form action={deleteTeacherUnavailabilityAction}>
                        <input type="hidden" name="schoolCode" value={schoolCode} />
                        <input type="hidden" name="id" value={u.id} />
                        <ConfirmButton
                          message="ลบเงื่อนไขคาบหลีกนี้?"
                          confirmText="ลบ"
                          className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                        >
                          ลบ
                        </ConfirmButton>
                      </form>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* VIEW: Bell Schedules */}
        {view === "bell" && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/50 p-5 shadow-2xs dark:border-indigo-900/50 dark:from-indigo-950/30 dark:via-zinc-900 dark:to-sky-950/20">
              <h2 className="text-base font-bold text-indigo-950 dark:text-indigo-200">สร้างโครงสร้างคาบเรียนด่วน (1 คลิก)</h2>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                หาก ม.ต้น และ ม.ปลาย พักกลางวันคนละเวลา สามารถสร้างแยก 2 ชุดได้เลย ระบบตรวจชนครู/ห้องด้วยช่วงเวลาจริง (HH:MM) ข้ามโครงสร้างอัตโนมัติ
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(Object.keys(BELL_TEMPLATES) as Array<keyof typeof BELL_TEMPLATES>).map((k) => {
                  const tpl = BELL_TEMPLATES[k];
                  return (
                    <div key={k} className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                      <div>
                        <div className="font-semibold text-sm">{tpl.name}</div>
                        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                          {tpl.periods.filter((p) => !p.isBreak).length} คาบเรียน + พักกลางวัน (จันทร์–ศุกร์)
                        </p>
                      </div>
                      <form action={bellAction}>
                        <input type="hidden" name="schoolCode" value={schoolCode} />
                        <input type="hidden" name="templateKey" value={k} />
                        <button disabled={bellPending} className={btn("primary", "sm")}>
                          {bellPending ? "กำลังสร้าง…" : "+ สร้างจากแม่แบบนี้"}
                        </button>
                      </form>
                    </div>
                  );
                })}
              </div>
              {bellState.error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{bellState.error}</p>}
              {bellState.ok && <p className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">{bellState.ok}</p>}
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold">
                  {editingBellId ? "แก้ไขโครงสร้างคาบเรียน" : "กำหนดคาบเรียนและเวลาพักเอง (Custom Bell Schedule)"}
                </h2>
                {editingBellId && (
                  <button type="button" onClick={resetBellEditor} className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                    + สร้างชุดใหม่แทน
                  </button>
                )}
              </div>
              <form onSubmit={submitWithoutReset(customBellAction)} className="mt-4 space-y-4">
                <input type="hidden" name="schoolCode" value={schoolCode} />
                {editingBellId && <input type="hidden" name="id" value={editingBellId} />}
                <input type="hidden" name="periodsJson" value={JSON.stringify(bellPeriods)} />

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-sm">
                    <span>ชื่อโครงสร้างคาบเรียน *</span>
                    <input name="name" required value={bellName} onChange={(e) => setBellName(e.target.value)} placeholder="เช่น ตารางคาบ ม.ต้น (พักเที่ยง 11:00–11:50)" className={input} />
                  </label>
                  <label className="flex flex-col gap-1 text-sm">
                    <span>ใช้สำหรับช่วงชั้น</span>
                    <select name="stage" value={bellStage} onChange={(e) => setBellStage(e.target.value)} className={input}>
                      <option value="ALL">ใช้ร่วมกันทั้งโรงเรียน</option>
                      {EDUCATION_STAGE_KEYS.map((k) => (
                        <option key={k} value={k}>
                          {EDUCATION_STAGES[k].label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">วันเรียน:</span>
                  {DAYS_OF_WEEK.map((d) => {
                    const checked = bellDays.includes(d.day);
                    return (
                      <label key={d.day} className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          name="days"
                          value={d.day}
                          checked={checked}
                          onChange={() => setBellDays(checked ? bellDays.filter((x) => x !== d.day) : [...bellDays, d.day].sort())}
                        />
                        <span>{d.label}</span>
                      </label>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">รายการคาบเรียนและเวลาพัก ({bellPeriods.length} ช่วง)</span>
                    <button
                      type="button"
                      onClick={() => setBellPeriods([...bellPeriods, { label: `คาบที่ ${bellPeriods.length + 1}`, startTime: "15:10", endTime: "16:00", isBreak: false }])}
                      className="text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
                    >
                      + เพิ่มคาบ
                    </button>
                  </div>
                  <div className="space-y-2">
                    {bellPeriods.map((p, idx) => (
                      <div
                        key={idx}
                        className={`grid grid-cols-12 items-center gap-2 rounded-xl border p-2 text-xs ${
                          p.isBreak ? "border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20" : "border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-950/50"
                        }`}
                      >
                        <input
                          value={p.label}
                          onChange={(e) => setBellPeriods(bellPeriods.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row)))}
                          className={`${input} col-span-4 py-1 text-xs`}
                        />
                        <input
                          type="time"
                          value={p.startTime}
                          onChange={(e) => setBellPeriods(bellPeriods.map((row, i) => (i === idx ? { ...row, startTime: e.target.value } : row)))}
                          className={`${input} col-span-3 py-1 text-xs`}
                        />
                        <input
                          type="time"
                          value={p.endTime}
                          onChange={(e) => setBellPeriods(bellPeriods.map((row, i) => (i === idx ? { ...row, endTime: e.target.value } : row)))}
                          className={`${input} col-span-3 py-1 text-xs`}
                        />
                        <label className="col-span-1 inline-flex items-center justify-center gap-1">
                          <input
                            type="checkbox"
                            checked={p.isBreak}
                            onChange={(e) => setBellPeriods(bellPeriods.map((row, i) => (i === idx ? { ...row, isBreak: e.target.checked } : row)))}
                          />
                          <span>พัก</span>
                        </label>
                        <button type="button" onClick={() => setBellPeriods(bellPeriods.filter((_, i) => i !== idx))} className="col-span-1 text-right text-red-600 dark:text-red-400">
                          ลบ
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button disabled={customBellPending} className={btn("primary", "sm")}>
                    {customBellPending ? "กำลังบันทึก…" : editingBellId ? "บันทึกการแก้ไข" : "บันทึกโครงสร้างคาบเรียนใหม่"}
                  </button>
                  {customBellState.error && <p className="text-sm text-red-600 dark:text-red-400">{customBellState.error}</p>}
                  {customBellState.ok && <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">{customBellState.ok}</p>}
                </div>
              </form>
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-base font-bold">โครงสร้างคาบเรียนทั้งหมด ({schedules.length})</h2>
              <div className="mt-4 space-y-3">
                {schedules.map((sc) => (
                  <div key={sc.id} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{sc.name}</span>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => loadScheduleIntoEditor(sc)} className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300">
                          แก้ไขเวลาคาบ
                        </button>
                        <form action={deleteBellScheduleAction}>
                          <input type="hidden" name="schoolCode" value={schoolCode} />
                          <input type="hidden" name="id" value={sc.id} />
                          <ConfirmButton
                            message={`ลบโครงสร้าง "${sc.name}"?`}
                            detail="คาบตารางสอนที่ใช้โครงสร้างนี้จะถูกลบออกด้วย"
                            confirmText="ยืนยันลบ"
                            className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                          >
                            ลบ
                          </ConfirmButton>
                        </form>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {sc.periods.map((p) => (
                        <div
                          key={p.periodNo}
                          className={
                            p.isBreak
                              ? "rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300"
                              : "rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-800"
                          }
                        >
                          <div className="font-semibold">{p.label}</div>
                          <div className="text-[11px] opacity-80">
                            {p.startTime}–{p.endTime}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* VIEW: Classroom & Teacher Timetables */}
        {(view === "class" || view === "teacher") && (
          <>
            {!activeSchedule || years.length === 0 ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                กรุณาสร้างปีการศึกษาและโครงสร้างคาบเรียนก่อนจัดตารางสอน
              </div>
            ) : (
              <>
                {/* Filters + Auto-Schedule Action Bar */}
                <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="flex flex-col gap-1 text-sm">
                      <span>ปีการศึกษา</span>
                      <select value={selectedYearId} onChange={(e) => setSelectedYearId(e.target.value)} className={input}>
                        {years.map((y) => (
                          <option key={y.id} value={y.id}>
                            ปีการศึกษา {y.year}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                      <span>ภาคเรียน</span>
                      <select value={selectedTerm} onChange={(e) => setSelectedTerm(Number(e.target.value))} className={input}>
                        {[1, 2, 0].map((t) => (
                          <option key={t} value={t}>
                            {TERM_NUMBER_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                      <span>โครงสร้างคาบเรียน</span>
                      <select value={activeSchedule.id} onChange={(e) => setSelectedScheduleId(e.target.value)} className={input}>
                        {schedules.map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            {sc.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {view === "class" ? (
                      <label className="flex flex-col gap-1 text-sm">
                        <span>ห้องเรียน</span>
                        <select
                          value={effectiveClassroomId}
                          onChange={(e) => {
                            const nextRoomId = e.target.value;
                            setSelectedClassroomId(nextRoomId);
                            setEditingCell(null);
                            const roomSlot = slots.find(
                              (sl) => sl.yearId === selectedYearId && sl.termNumber === selectedTerm && sl.classroomId === nextRoomId,
                            );
                            if (roomSlot) {
                              setSelectedScheduleId(roomSlot.scheduleId);
                            } else {
                              const rm = yearClassrooms.find((c) => c.id === nextRoomId);
                              if (rm) {
                                const stage = ["M4", "M5", "M6"].includes(rm.grade)
                                  ? "UPPER_SECONDARY"
                                  : ["M1", "M2", "M3"].includes(rm.grade)
                                    ? "LOWER_SECONDARY"
                                    : rm.grade.startsWith("P")
                                      ? "PRIMARY"
                                      : "EARLY_CHILDHOOD";
                                const matched = schedules.find((sc) => sc.stage === stage);
                                if (matched) setSelectedScheduleId(matched.id);
                              }
                            }
                          }}
                          className={input}
                        >
                          {yearClassrooms.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <label className="flex flex-col gap-1 text-sm">
                        <span>ครูผู้สอน</span>
                        <select value={selectedTeacherId} onChange={(e) => setSelectedTeacherId(e.target.value)} className={input}>
                          {teachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>

                  {view === "class" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSwapMode((v) => !v);
                            setSwapSource(null);
                            setEditingCell(null);
                          }}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                            swapMode
                              ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                              : "border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
                          }`}
                        >
                          {swapMode ? "⇄ โหมดสลับ/ย้ายคาบ: เปิดอยู่ (คลิกปิด)" : "⇄ โหมดคลิกสลับ/ย้ายคาบ"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowFixBar((v) => !v)}
                          className="rounded-xl border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300"
                        >
                          {showFixBar ? "ซ่อนแถบฟิกคาบกิจกรรม" : "+ ฟิกคาบกิจกรรม (ลูกเสือ/ชุมนุม/สวดมนต์)"}
                        </button>
                      </div>

                      <form action={autoAction}>
                        <input type="hidden" name="schoolCode" value={schoolCode} />
                        <input type="hidden" name="yearId" value={selectedYearId} />
                        <input type="hidden" name="termNumber" value={selectedTerm} />
                        <ConfirmButton
                          tone="warning"
                          message="จัดตารางเรียน–ตารางสอนอัตโนมัติทุกห้อง?"
                          detail="ระบบจะคงคาบที่ล็อกไว้ (🔒 เช่น ลูกเสือ/ชุมนุม) และจัดคาบที่เหลือทั้งหมดให้อัตโนมัติ โดยไม่ชนครู/ห้อง/คาบประชุม, คาบแรกเต็ม, ลดคาบว่างฟันหลอกลางวันของนักเรียน, กระจายภาระสอนครูทุกวัน, และวิชาหลักลงเช้า (ลงบ่ายได้แต่เลี่ยงคาบสุดท้าย)"
                          confirmText={autoPending ? "กำลังจัดตาราง…" : "เริ่มจัดตารางอัตโนมัติ"}
                          className={btn("primary", "sm")}
                        >
                          {autoPending ? "กำลังจัดตารางอัตโนมัติ…" : "✨ จัดตารางอัตโนมัติ (Auto-Schedule)"}
                        </ConfirmButton>
                      </form>
                    </div>
                  )}
                  {autoState.error && <p className="text-sm text-red-600 dark:text-red-400">{autoState.error}</p>}
                  {autoState.ok && (
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                      {autoState.ok}
                    </div>
                  )}
                </section>

                {/* 1-Click Fix Activity Period Bar */}
                {view === "class" && showFixBar && (
                  <section className="rounded-2xl border border-teal-300 bg-teal-50/60 p-4 dark:border-teal-900/60 dark:bg-teal-950/30">
                    <h3 className="text-sm font-bold text-teal-950 dark:text-teal-200">
                      ฟิกและล็อกคาบกิจกรรมร่วมทั้งระดับ/ช่วงชั้น (เชื่อมรหัสวิชาจริง — ตัวจัด Auto จะไม่ทับและไม่สุ่มซ้ำ)
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {["ลูกเสือ–เนตรนารี", "กิจกรรมชุมนุม", "สวดมนต์สุดสัปดาห์", "โฮมรูม", "กิจกรรมแนะแนว"].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            setFixSubjectId("");
                            setActivityNameInput(chip);
                          }}
                          className="rounded-full border border-teal-300 bg-white px-2.5 py-0.5 text-xs text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-zinc-900 dark:text-teal-300"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={submitWithoutReset(fixAction)} className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
                      <input type="hidden" name="schoolCode" value={schoolCode} />
                      <input type="hidden" name="yearId" value={selectedYearId} />
                      <input type="hidden" name="termNumber" value={selectedTerm} />
                      <input type="hidden" name="scheduleId" value={activeSchedule.id} />
                      <label className="flex flex-col gap-1 text-xs sm:col-span-2 lg:col-span-2">
                        <span>เลือกจากรหัสวิชาในคลังหลักสูตร (แนะนำ)</span>
                        <select
                          name="subjectId"
                          value={fixSubjectId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setFixSubjectId(id);
                            const found = subjects.find((s) => s.id === id);
                            if (found) {
                              if (found.gradeLevel !== "ALL") setFixTargetStage(found.gradeLevel);
                              setFixPeriodCount(Math.max(1, Math.min(3, found.hoursPerWeek)));
                            }
                          }}
                          className={input}
                        >
                          <option value="">— หรือสร้าง/พิมพ์ชื่อกิจกรรมใหม่ด้านขวา —</option>
                          {subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.kind === "ACTIVITY" ? "★ " : ""}
                              {s.code} · {s.nameTh} ({s.gradeLevel === "ALL" ? "ทุกชั้น" : gradeLabel(s.gradeLevel)} · {s.hoursPerWeek} คาบ)
                            </option>
                          ))}
                        </select>
                      </label>
                      {!fixSubjectId ? (
                        <label className="flex flex-col gap-1 text-xs">
                          <span>ชื่อกิจกรรมใหม่</span>
                          <input
                            name="activityName"
                            required
                            value={activityNameInput}
                            onChange={(e) => setActivityNameInput(e.target.value)}
                            className={input}
                          />
                        </label>
                      ) : (
                        <input type="hidden" name="activityName" value="" />
                      )}
                      <label className="flex flex-col gap-1 text-xs">
                        <span>ระดับชั้นเป้าหมาย</span>
                        <select
                          name="targetStage"
                          value={fixTargetStage}
                          onChange={(e) => setFixTargetStage(e.target.value)}
                          className={input}
                        >
                          <optgroup label="ตามช่วงชั้น">
                            <option value="ALL">ทุกห้องเรียนในโรงเรียน</option>
                            <option value="EARLY_CHILDHOOD">อนุบาล (อ.1–อ.3)</option>
                            <option value="PRIMARY">ประถมทั้งหมด (ป.1–ป.6)</option>
                            <option value="PRIMARY_LOWER">ประถมต้น (ป.1–ป.3)</option>
                            <option value="PRIMARY_UPPER">ประถมปลาย (ป.4–ป.6)</option>
                            <option value="LOWER_SECONDARY">มัธยมต้น (ม.1–ม.3)</option>
                            <option value="UPPER_SECONDARY">มัธยมปลาย (ม.4–ม.6)</option>
                          </optgroup>
                          <optgroup label="เฉพาะระดับชั้น">
                            {GRADE_KEYS.map((g) => (
                              <option key={g} value={g}>
                                เฉพาะชั้น {GRADE_LEVELS[g].label}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span>วัน</span>
                        <select name="dayOfWeek" defaultValue="3" className={input}>
                          <option value="0">ทุกวันเรียน (จันทร์–ศุกร์ — โฮมรูม)</option>
                          {DAYS_OF_WEEK.filter((d) => activeSchedule.days.includes(d.day)).map((d) => (
                            <option key={d.day} value={d.day}>
                              วัน{d.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span>เริ่มคาบ</span>
                        <select
                          name="periodNo"
                          defaultValue={String(activeSchedule.periods.find((p) => !p.isBreak)?.periodNo ?? 1)}
                          className={input}
                        >
                          {activeSchedule.periods
                            .filter((p) => !p.isBreak)
                            .map((p) => (
                              <option key={p.periodNo} value={p.periodNo}>
                                {p.label} ({p.startTime}–{p.endTime})
                              </option>
                            ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span>จำนวนคาบติดกัน</span>
                        <select
                          name="periodCount"
                          value={fixPeriodCount}
                          onChange={(e) => setFixPeriodCount(Number(e.target.value))}
                          className={input}
                        >
                          <option value={1}>1 คาบ</option>
                          <option value={2}>2 คาบติดกัน</option>
                          <option value={3}>3 คาบติดกัน</option>
                        </select>
                      </label>
                      <div className="flex items-end">
                        <button disabled={fixPending} className={`${btn("primary", "sm")} w-full`}>
                          {fixPending ? "กำลังล็อกคาบ…" : "🔒 ฟิกคาบกิจกรรมนี้"}
                        </button>
                      </div>
                    </form>
                    {fixState.error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{fixState.error}</p>}
                    {fixState.ok && <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">{fixState.ok}</p>}
                  </section>
                )}

                {/* CLASSROOM TIMETABLE GRID */}
                {view === "class" && effectiveClassroomId && (
                  <div className="space-y-4">
                    {slotState.error && (
                      <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                        {slotState.error}
                      </div>
                    )}
                    {slotState.ok && (
                      <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {slotState.ok}
                      </div>
                    )}

                    {swapState.error && (
                      <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                        {swapState.error}
                      </div>
                    )}
                    {swapState.ok && (
                      <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {swapState.ok}
                      </div>
                    )}
                    {swapMode && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-300 bg-blue-50/80 px-4 py-2.5 text-xs text-blue-950 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200">
                        <div>
                          {swapSource ? (
                            <>
                              <b>กำลังเลือกคาบต้นทาง:</b> วัน{DAYS_OF_WEEK.find((d) => d.day === swapSource.day)?.label}{" "}
                              {activeSchedule.periods.find((p) => p.periodNo === swapSource.periodNo)?.label} — คลิกช่อง{" "}
                              <span className="font-bold text-emerald-700 dark:text-emerald-400">สีเขียว</span> เพื่อย้ายหรือสลับคาบทันที (ช่องสีแดงคือชนครู/ห้อง ชี้เมาส์ดูเหตุผลได้)
                            </>
                          ) : (
                            <>
                              <b>โหมดคลิกสลับ/ย้ายคาบ:</b> คลิกเลือกคาบที่มีวิชาเพื่อเป็นต้นทาง ระบบจะไฮไลต์สีเขียวช่องที่สลับหรือย้ายไปได้จริงโดยไม่ชนครู/ห้อง
                            </>
                          )}
                        </div>
                        {swapSource && (
                          <button
                            type="button"
                            onClick={() => setSwapSource(null)}
                            className="rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100 dark:border-blue-700 dark:bg-zinc-900 dark:text-blue-300"
                          >
                            ยกเลิกที่เลือก
                          </button>
                        )}
                      </div>
                    )}

                    {editingCell && !swapMode && (
                      <div className="rounded-2xl border border-indigo-300 bg-indigo-50/60 p-4 dark:border-indigo-800 dark:bg-indigo-950/30">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm font-semibold text-indigo-950 dark:text-indigo-200">
                            กำหนดรายวิชา: วัน{DAYS_OF_WEEK.find((d) => d.day === editingCell.day)?.label} ·{" "}
                            {activeSchedule.periods.find((p) => p.periodNo === editingCell.periodNo)?.label}
                          </div>
                          <button type="button" onClick={() => setEditingCell(null)} className="text-xs text-zinc-500 hover:underline dark:text-zinc-400">
                            ปิด
                          </button>
                        </div>
                        {classOfferings.length === 0 ? (
                          <p className="mt-2 text-xs text-amber-800 dark:text-amber-300">ห้องนี้ยังไม่ได้เปิดสอนรายวิชา</p>
                        ) : (
                          <div className="mt-3 flex flex-wrap items-end gap-3">
                            <form onSubmit={submitWithoutReset(slotAction)} className="flex flex-wrap items-end gap-2">
                              <input type="hidden" name="schoolCode" value={schoolCode} />
                              <input type="hidden" name="yearId" value={selectedYearId} />
                              <input type="hidden" name="termNumber" value={selectedTerm} />
                              <input type="hidden" name="scheduleId" value={activeSchedule.id} />
                              <input type="hidden" name="classroomId" value={effectiveClassroomId} />
                              <input type="hidden" name="dayOfWeek" value={editingCell.day} />
                              <input type="hidden" name="periodNo" value={editingCell.periodNo} />
                              <label className="flex flex-col gap-1 text-xs">
                                <span>เลือกรายวิชา</span>
                                <select
                                  name="offeringId"
                                  required
                                  key={`${editingCell.day}-${editingCell.periodNo}-${activeEditingSlot?.offeringId ?? ""}`}
                                  defaultValue={activeEditingSlot?.offeringId ?? ""}
                                  className={input}
                                >
                                  <option value="">— เลือกรายวิชา —</option>
                                  {classOfferings.map((o) => {
                                    const used = scheduledCountByOffering.get(o.id) ?? 0;
                                    return (
                                      <option key={o.id} value={o.id}>
                                        {o.subjectCode} {o.subjectName} ({used}/{o.periodsPerWeek} คาบ)
                                        {o.teacherName ? ` · ${o.teacherName}` : ""}
                                      </option>
                                    );
                                  })}
                                </select>
                              </label>
                              {rooms.length > 0 ? (
                                <label className="flex flex-col gap-1 text-xs">
                                  <span>เลือกห้องจากคลัง</span>
                                  <select
                                    name="roomId"
                                    key={`rm-${editingCell.day}-${editingCell.periodNo}-${activeEditingSlot?.roomId ?? ""}`}
                                    defaultValue={activeEditingSlot?.roomId ?? ""}
                                    className={input}
                                  >
                                    <option value="">— ใช้ห้องประจำรายวิชา —</option>
                                    {rooms.map((r) => (
                                      <option key={r.id} value={r.id}>
                                        {r.code} · {r.name}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              ) : (
                                <label className="flex flex-col gap-1 text-xs">
                                  <span>ห้องเรียน</span>
                                  <input name="roomName" defaultValue={activeEditingSlot?.roomName ?? ""} placeholder="เช่น 214" className={input} />
                                </label>
                              )}
                              <label className="inline-flex items-center gap-1.5 pb-2 text-xs">
                                <input type="checkbox" name="isLocked" defaultChecked={activeEditingSlot?.isLocked ?? false} />
                                <span>ล็อกคาบ (🔒)</span>
                              </label>
                              <button disabled={slotPending} className={btn("primary", "sm")}>
                                {slotPending ? "กำลังตรวจชน…" : "บันทึกคาบนี้"}
                              </button>
                            </form>
                            {activeEditingSlot && (
                              <>
                                <form action={toggleSlotLockAction}>
                                  <input type="hidden" name="schoolCode" value={schoolCode} />
                                  <input type="hidden" name="id" value={activeEditingSlot.id} />
                                  <input type="hidden" name="isLocked" value={activeEditingSlot.isLocked ? "false" : "true"} />
                                  <button className={btn("secondary", "sm")}>
                                    {activeEditingSlot.isLocked ? "ปลดล็อกคาบ" : "🔒 ล็อกคาบ"}
                                  </button>
                                </form>
                                <form action={deleteTimetableSlotAction}>
                                  <input type="hidden" name="schoolCode" value={schoolCode} />
                                  <input type="hidden" name="id" value={activeEditingSlot.id} />
                                  <ConfirmButton message="ล้างรายวิชาในคาบนี้?" confirmText="ล้างคาบ" className={btn("danger", "sm")}>
                                    ล้างคาบนี้
                                  </ConfirmButton>
                                </form>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                      <table
                        className="w-full table-fixed border-collapse text-center text-xs"
                        style={{
                          minWidth: `${Math.max(
                            760,
                            96 +
                              activeSchedule.periods.reduce((acc, p) => acc + (p.isBreak ? 56 : 116), 0),
                          )}px`,
                        }}
                      >
                        <colgroup>
                          <col className="w-24" />
                          {activeSchedule.periods.map((p) => (
                            <col key={p.periodNo} className={p.isBreak ? "w-14" : undefined} />
                          ))}
                        </colgroup>
                        <thead>
                          <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
                            <th className="border-r border-zinc-200 p-2.5 font-semibold dark:border-zinc-800">วัน / คาบ</th>
                            {activeSchedule.periods.map((p) => (
                              <th
                                key={p.periodNo}
                                className={`border-r border-zinc-200 px-1.5 py-2 last:border-r-0 dark:border-zinc-800 ${
                                  p.isBreak ? "bg-amber-50/70 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300" : ""
                                }`}
                              >
                                <div className="truncate font-semibold">{p.label}</div>
                                <div className="mt-0.5 text-[10px] font-normal tabular-nums text-zinc-500 dark:text-zinc-400">
                                  {p.startTime}–{p.endTime}
                                </div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                          {DAYS_OF_WEEK.filter((d) => activeSchedule.days.includes(d.day)).map((d) => (
                            <tr key={d.day}>
                              <td className="border-r border-zinc-200 bg-zinc-50/70 p-2.5 font-semibold dark:border-zinc-800 dark:bg-zinc-950/60">
                                {d.label}
                              </td>
                              {activeSchedule.periods.map((p) => {
                                if (p.isBreak) {
                                  return (
                                    <td
                                      key={p.periodNo}
                                      className="border-r border-zinc-200 bg-amber-50/40 p-1 align-middle text-[10px] font-medium text-amber-700 last:border-r-0 dark:border-zinc-800 dark:bg-amber-950/20 dark:text-amber-400"
                                    >
                                      พัก
                                    </td>
                                  );
                                }
                                const sl = classSlotMap.get(`${d.day}-${p.periodNo}`);
                                const grp = sl ? SUBJECT_GROUPS[sl.subjectGroup as SubjectGroupKey] : null;
                                const isSelected = !swapMode && editingCell?.day === d.day && editingCell?.periodNo === p.periodNo;
                                const isSwapSrc =
                                  swapMode &&
                                  swapSource?.classroomId === effectiveClassroomId &&
                                  swapSource.day === d.day &&
                                  swapSource.periodNo === p.periodNo;
                                const swapConflict =
                                  swapMode && swapSource && swapSource.classroomId === effectiveClassroomId && !isSwapSrc
                                    ? getSwapConflictReason(swapSource, d.day, p.periodNo)
                                    : null;
                                const isSwapValidTarget =
                                  swapMode && swapSource && swapSource.classroomId === effectiveClassroomId && !isSwapSrc && !swapConflict;

                                return (
                                  <td
                                    key={p.periodNo}
                                    title={swapConflict ? `ย้ายไม่ได้: ${swapConflict}` : isSwapValidTarget ? "คลิกเพื่อย้าย/สลับมาช่องนี้" : undefined}
                                    onClick={() => {
                                      if (swapPending) return;
                                      if (!swapMode) {
                                        setEditingCell({ day: d.day, periodNo: p.periodNo });
                                        return;
                                      }
                                      if (!swapSource || swapSource.classroomId !== effectiveClassroomId) {
                                        if (sl) {
                                          setSwapSource({
                                            classroomId: effectiveClassroomId,
                                            scheduleId: sl.scheduleId || activeSchedule.id,
                                            day: d.day,
                                            periodNo: p.periodNo,
                                          });
                                        }
                                      } else if (isSwapSrc) {
                                        setSwapSource(null);
                                      } else if (!swapConflict) {
                                        executeSwapOrMove(swapSource, d.day, p.periodNo);
                                      }
                                    }}
                                    className={`h-[72px] overflow-hidden border-r border-zinc-200 p-1.5 align-middle transition last:border-r-0 dark:border-zinc-800 ${
                                      isSwapSrc
                                        ? "cursor-pointer bg-blue-100/80 ring-2 ring-inset ring-blue-600 dark:bg-blue-950/60"
                                        : isSwapValidTarget
                                          ? "cursor-pointer bg-emerald-50/90 ring-2 ring-inset ring-emerald-500/70 hover:bg-emerald-100/90 dark:bg-emerald-950/35 dark:hover:bg-emerald-950/60"
                                          : swapConflict
                                            ? "cursor-not-allowed bg-red-50/70 opacity-60 dark:bg-red-950/30"
                                            : isSelected
                                              ? "cursor-pointer ring-2 ring-inset ring-indigo-500"
                                              : "cursor-pointer hover:bg-indigo-50/60 dark:hover:bg-indigo-950/30"
                                    }`}
                                  >
                                    {sl ? (
                                      <div
                                        className={`flex h-full min-w-0 flex-col items-center justify-center rounded-lg px-1.5 py-1 text-center ${grp?.badge ?? "bg-zinc-100 dark:bg-zinc-800"}`}
                                      >
                                        <div className="flex max-w-full items-center justify-center gap-1 font-mono text-[10px] font-bold">
                                          <span className="truncate">{sl.subjectCode}</span>
                                          {sl.isLocked && (
                                            <span className="shrink-0" title="คาบล็อก">
                                              🔒
                                            </span>
                                          )}
                                        </div>
                                        <div className="mt-0.5 w-full truncate font-semibold leading-tight" title={sl.teacherShortName || sl.subjectName}>
                                          {sl.teacherShortName || sl.subjectName}
                                        </div>
                                        <div className="mt-0.5 w-full truncate text-[10px] opacity-80" title={sl.roomName || sl.roomCode || ""}>
                                          {sl.roomCode || sl.roomName || "—"}
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex h-full items-center justify-center text-[11px] text-zinc-400 dark:text-zinc-600">
                                        + ลงวิชา
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* TEACHER TIMETABLE GRID */}
                {view === "teacher" && selectedTeacherId && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                      <div>
                        <span className="font-semibold">ตารางสอน: {teachers.find((t) => t.id === selectedTeacherId)?.name}</span>
                        <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                          ปีการศึกษา {selectedYearObj?.year} ({TERM_NUMBER_LABELS[selectedTerm]})
                        </span>
                      </div>
                      <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                        ภาระงานสอนรวม {teacherSlots.length} คาบ/สัปดาห์
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                      <table
                        className="w-full table-fixed border-collapse text-center text-xs"
                        style={{ minWidth: `${Math.max(760, 96 + teacherTimeColumns.length * 112)}px` }}
                      >
                        <colgroup>
                          <col className="w-24" />
                          {teacherTimeColumns.map((col) => (
                            <col key={`${col.startTime}-${col.endTime}`} />
                          ))}
                        </colgroup>
                        <thead>
                          <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
                            <th className="border-r border-zinc-200 p-2.5 font-semibold dark:border-zinc-800">วัน / เวลา</th>
                            {teacherTimeColumns.map((col, idx) => (
                              <th key={`${col.startTime}-${col.endTime}`} className="border-r border-zinc-200 px-1.5 py-2 last:border-r-0 dark:border-zinc-800">
                                <div className="truncate font-semibold">ช่วง {idx + 1}</div>
                                <div className="mt-0.5 text-[10px] font-normal tabular-nums text-zinc-500 dark:text-zinc-400">
                                  {col.startTime}–{col.endTime}
                                </div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                          {DAYS_OF_WEEK.filter((d) => activeSchedule.days.includes(d.day)).map((d) => (
                            <tr key={d.day}>
                              <td className="border-r border-zinc-200 bg-zinc-50/70 p-2.5 font-semibold dark:border-zinc-800 dark:bg-zinc-950/60">
                                {d.label}
                              </td>
                              {teacherTimeColumns.map((col) => {
                                const sl = teacherSlotByTime.get(`${d.day}-${col.startTime}-${col.endTime}`);
                                const blocked = unavailabilities.find(
                                  (u) =>
                                    u.staffId === selectedTeacherId &&
                                    u.dayOfWeek === d.day &&
                                    u.startTime < col.endTime &&
                                    col.startTime < u.endTime,
                                );
                                const grp = sl ? SUBJECT_GROUPS[sl.subjectGroup as SubjectGroupKey] : null;
                                return (
                                  <td
                                    key={`${col.startTime}-${col.endTime}`}
                                    className="h-[72px] overflow-hidden border-r border-zinc-200 p-1.5 align-middle last:border-r-0 dark:border-zinc-800"
                                  >
                                    {sl ? (
                                      <div
                                        className={`flex h-full min-w-0 flex-col items-center justify-center rounded-lg px-1.5 py-1 text-center ${grp?.badge ?? "bg-zinc-100 dark:bg-zinc-800"}`}
                                      >
                                        <div className="w-full truncate font-mono text-[10px] font-bold">{sl.subjectCode}</div>
                                        <div className="mt-0.5 w-full truncate font-semibold leading-tight">{sl.classroomLabel}</div>
                                        <div className="mt-0.5 w-full truncate text-[10px] opacity-80">{sl.roomCode || sl.roomName || "—"}</div>
                                      </div>
                                    ) : blocked ? (
                                      <div
                                        className="flex h-full items-center justify-center rounded-lg border border-dashed border-amber-300 bg-amber-50/60 px-1.5 py-1 text-[10px] font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300"
                                        title={blocked.reason}
                                      >
                                        <span className="line-clamp-2">{blocked.reason}</span>
                                      </div>
                                    ) : (
                                      <div className="h-full" />
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* VIEW: Room Usage Timetable (ตารางการใช้ห้องเรียน / ห้องปฏิบัติการ) */}
        {view === "room-usage" && (
          <div className="space-y-4">
            {!activeSchedule || rooms.length === 0 ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                กรุณาสร้างโครงสร้างคาบเรียนและเพิ่มห้องเรียนในแท็บ <b>คลังห้องเรียน</b> ก่อนดูตารางการใช้ห้อง
              </div>
            ) : (
              (() => {
                const activeRoom = rooms.find((r) => r.id === selectedRoomUsageId) ?? rooms[0];
                const roomSlots = termSlots.filter((sl) => sl.roomId === activeRoom.id);
                const roomSlotsByTime = new Map<string, SlotItem[]>();
                for (const sl of roomSlots) {
                  const sc = schedMap.get(sl.scheduleId);
                  const p = sc?.periods.find((row) => row.periodNo === sl.periodNo);
                  if (p) {
                    const k = `${sl.dayOfWeek}-${p.startTime}-${p.endTime}`;
                    const arr = roomSlotsByTime.get(k) ?? [];
                    arr.push(sl);
                    roomSlotsByTime.set(k, arr);
                  }
                }
                const pct =
                  roomAnalysis.weeklySlotsPerRoom > 0
                    ? Math.round((roomSlots.length / roomAnalysis.weeklySlotsPerRoom) * 100)
                    : 0;

                return (
                  <>
                    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="flex flex-col gap-1 text-sm">
                          <span>ปีการศึกษา</span>
                          <select value={selectedYearId} onChange={(e) => setSelectedYearId(e.target.value)} className={input}>
                            {years.map((y) => (
                              <option key={y.id} value={y.id}>
                                ปีการศึกษา {y.year}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1 text-sm">
                          <span>ภาคเรียน</span>
                          <select value={selectedTerm} onChange={(e) => setSelectedTerm(Number(e.target.value))} className={input}>
                            {[1, 2, 0].map((t) => (
                              <option key={t} value={t}>
                                {TERM_NUMBER_LABELS[t]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1 text-sm lg:col-span-2">
                          <span>เลือกห้องเรียน / ห้องปฏิบัติการ</span>
                          <select
                            value={activeRoom.id}
                            onChange={(e) => setSelectedRoomUsageId(e.target.value)}
                            className={input}
                          >
                            {rooms.map((r) => {
                              const used = termSlots.filter((sl) => sl.roomId === r.id).length;
                              return (
                                <option key={r.id} value={r.id}>
                                  {r.code} · {r.name} ({ROOM_TYPES[r.roomType as RoomTypeKey] ?? r.roomType}) — ใช้ {used} คาบ/สัปดาห์
                                </option>
                              );
                            })}
                          </select>
                        </label>
                      </div>
                    </section>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                      <div>
                        <span className="font-semibold">
                          ตารางการใช้ห้อง: {activeRoom.code} · {activeRoom.name}
                        </span>
                        <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                          {ROOM_TYPES[activeRoom.roomType as RoomTypeKey] ?? activeRoom.roomType}
                          {activeRoom.building ? ` · ${activeRoom.building}` : ""}
                          {activeRoom.shared ? " · ห้องใช้ร่วมกันได้" : ""}
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          !activeRoom.shared && pct > 90
                            ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                            : "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
                        }`}
                      >
                        ใช้งาน {roomSlots.length} / {roomAnalysis.weeklySlotsPerRoom} คาบ/สัปดาห์ ({pct}%)
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                      <table
                        className="w-full table-fixed border-collapse text-center text-xs"
                        style={{ minWidth: `${Math.max(760, 96 + teacherTimeColumns.length * 112)}px` }}
                      >
                        <colgroup>
                          <col className="w-24" />
                          {teacherTimeColumns.map((col) => (
                            <col key={`${col.startTime}-${col.endTime}`} />
                          ))}
                        </colgroup>
                        <thead>
                          <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
                            <th className="border-r border-zinc-200 p-2.5 font-semibold dark:border-zinc-800">วัน / เวลา</th>
                            {teacherTimeColumns.map((col, idx) => (
                              <th
                                key={`${col.startTime}-${col.endTime}`}
                                className="border-r border-zinc-200 px-1.5 py-2 last:border-r-0 dark:border-zinc-800"
                              >
                                <div className="truncate font-semibold">ช่วง {idx + 1}</div>
                                <div className="mt-0.5 text-[10px] font-normal tabular-nums text-zinc-500 dark:text-zinc-400">
                                  {col.startTime}–{col.endTime}
                                </div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                          {DAYS_OF_WEEK.filter((d) => activeSchedule.days.includes(d.day)).map((d) => (
                            <tr key={d.day}>
                              <td className="border-r border-zinc-200 bg-zinc-50/70 p-2.5 font-semibold dark:border-zinc-800 dark:bg-zinc-950/60">
                                {d.label}
                              </td>
                              {teacherTimeColumns.map((col) => {
                                const list = roomSlotsByTime.get(`${d.day}-${col.startTime}-${col.endTime}`) ?? [];
                                const first = list[0];
                                const grp = first ? SUBJECT_GROUPS[first.subjectGroup as SubjectGroupKey] : null;
                                return (
                                  <td
                                    key={`${col.startTime}-${col.endTime}`}
                                    className="h-[72px] overflow-hidden border-r border-zinc-200 p-1.5 align-middle last:border-r-0 dark:border-zinc-800"
                                  >
                                    {list.length > 0 ? (
                                      <div
                                        className={`flex h-full min-w-0 flex-col items-center justify-center rounded-lg px-1.5 py-1 text-center ${
                                          grp?.badge ?? "bg-zinc-100 dark:bg-zinc-800"
                                        }`}
                                        title={list.map((s) => `${s.classroomLabel} ${s.subjectCode} (${s.teacherName})`).join(" | ")}
                                      >
                                        <div className="w-full truncate font-mono text-[10px] font-bold">
                                          {list.length > 1 ? `${list.length} ห้องร่วม` : first.subjectCode}
                                        </div>
                                        <div className="mt-0.5 w-full truncate font-semibold leading-tight">
                                          {list.length > 1 ? list.map((s) => s.classroomLabel).join(", ") : first.classroomLabel}
                                        </div>
                                        <div className="mt-0.5 w-full truncate text-[10px] opacity-80">
                                          {first.teacherShortName || first.subjectName}
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex h-full items-center justify-center text-[10px] text-zinc-300 dark:text-zinc-700">
                                        ว่าง
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                );
              })()
            )}
          </div>
        )}

        {/* VIEW: Master Timetable Board (All Classrooms × Periods) */}
        {view === "master" && (
          <div className="space-y-4">
            {!activeSchedule || years.length === 0 ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                กรุณาสร้างปีการศึกษาและโครงสร้างคาบเรียนก่อนใช้งานตารางรวมทั้งโรงเรียน
              </div>
            ) : (
              <>
                <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                        ตารางหลักใหญ่รวมทั้งโรงเรียน (Master Board — {yearClassrooms.length} ห้องเรียน)
                      </h2>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        เห็นภาพรวมทุกห้องเรียนในจอเดียว · ไฮไลต์ติดตามครูหรือห้องปฏิบัติการได้ทันที · เปิดโหมดสลับ/ย้ายคาบเพื่อแก้ตารางในห้องเดียวกันได้เลย
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSwapMode((v) => !v);
                        setSwapSource(null);
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        swapMode
                          ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                          : "border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
                      }`}
                    >
                      {swapMode ? "⇄ โหมดสลับ/ย้ายคาบ: เปิดอยู่" : "⇄ เปิดโหมดคลิกสลับ/ย้ายคาบ"}
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <label className="flex flex-col gap-1 text-xs">
                      <span>ปีการศึกษา</span>
                      <select value={selectedYearId} onChange={(e) => setSelectedYearId(e.target.value)} className={input}>
                        {years.map((y) => (
                          <option key={y.id} value={y.id}>
                            ปีการศึกษา {y.year}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs">
                      <span>ภาคเรียน</span>
                      <select value={selectedTerm} onChange={(e) => setSelectedTerm(Number(e.target.value))} className={input}>
                        {[1, 2, 0].map((t) => (
                          <option key={t} value={t}>
                            {TERM_NUMBER_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs">
                      <span>โครงสร้างคาบเรียน</span>
                      <select value={activeSchedule.id} onChange={(e) => setSelectedScheduleId(e.target.value)} className={input}>
                        {schedules.map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            {sc.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs">
                      <span>ไฮไลต์ครู (ดูทุกห้องที่สอน)</span>
                      <select
                        value={masterHighlightTeacherId}
                        onChange={(e) => setMasterHighlightTeacherId(e.target.value)}
                        className={input}
                      >
                        <option value="">— แสดงปกติทุกคน —</option>
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs">
                      <span>ไฮไลต์ห้องเรียน / ห้องปฏิบัติการ</span>
                      <select
                        value={masterHighlightRoomId}
                        onChange={(e) => setMasterHighlightRoomId(e.target.value)}
                        className={input}
                      >
                        <option value="">— แสดงปกติทุกห้อง —</option>
                        {rooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.code} · {r.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Day Filter Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                    <span className="mr-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">แสดงวัน:</span>
                    {DAYS_OF_WEEK.filter((d) => activeSchedule.days.includes(d.day)).map((d) => (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => setMasterDay(d.day)}
                        className={
                          masterDay === d.day
                            ? "rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white"
                            : "rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        }
                      >
                        วัน{d.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setMasterDay(0)}
                      className={
                        masterDay === 0
                          ? "rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white"
                          : "rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                      }
                    >
                      รวมทั้งสัปดาห์ ({activeSchedule.days.length} วัน)
                    </button>
                  </div>
                </section>

                {swapState.error && (
                  <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                    {swapState.error}
                  </div>
                )}
                {swapState.ok && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {swapState.ok}
                  </div>
                )}

                {(() => {
                  const daysToRender =
                    masterDay === 0
                      ? DAYS_OF_WEEK.filter((d) => activeSchedule.days.includes(d.day))
                      : DAYS_OF_WEEK.filter((d) => d.day === masterDay);
                  const periodsPerDay = activeSchedule.periods;
                  const totalCols = daysToRender.length * periodsPerDay.length;
                  const hasSpotlight = Boolean(masterHighlightTeacherId || masterHighlightRoomId);

                  return (
                    <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                      <table
                        className="w-full table-fixed border-collapse text-center text-xs"
                        style={{
                          minWidth: `${Math.max(760, 92 + totalCols * (masterDay === 0 ? 84 : 112))}px`,
                        }}
                      >
                        <colgroup>
                          <col className="w-[92px]" />
                          {daysToRender.map((d) =>
                            periodsPerDay.map((p) => (
                              <col
                                key={`${d.day}-${p.periodNo}`}
                                className={p.isBreak ? (masterDay === 0 ? "w-8" : "w-12") : undefined}
                              />
                            )),
                          )}
                        </colgroup>
                        <thead>
                          {masterDay === 0 && (
                            <tr className="border-b border-zinc-200 bg-zinc-100/80 dark:border-zinc-800 dark:bg-zinc-900">
                              <th className="sticky left-0 z-10 border-r border-zinc-200 bg-zinc-100 p-2 font-bold dark:border-zinc-800 dark:bg-zinc-900">
                                ห้องเรียน
                              </th>
                              {daysToRender.map((d) => (
                                <th
                                  key={d.day}
                                  colSpan={periodsPerDay.length}
                                  className="border-r border-zinc-300 p-1.5 font-bold text-indigo-800 last:border-r-0 dark:border-zinc-700 dark:text-indigo-300"
                                >
                                  วัน{d.label}
                                </th>
                              ))}
                            </tr>
                          )}
                          <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
                            <th className="sticky left-0 z-10 border-r border-zinc-200 bg-zinc-50 p-2 font-semibold dark:border-zinc-800 dark:bg-zinc-950">
                              {masterDay === 0 ? "ชั้น / ห้อง" : `ห้อง / ${daysToRender[0]?.label ?? ""}`}
                            </th>
                            {daysToRender.map((d) =>
                              periodsPerDay.map((p) => (
                                <th
                                  key={`${d.day}-${p.periodNo}`}
                                  className={`border-r border-zinc-200 px-1 py-1.5 last:border-r-0 dark:border-zinc-800 ${
                                    p.isBreak ? "bg-amber-50/70 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300" : ""
                                  }`}
                                >
                                  <div className="truncate text-[11px] font-semibold">
                                    {p.isBreak ? "พัก" : masterDay === 0 ? `ค.${p.periodNo}` : p.label}
                                  </div>
                                  {!p.isBreak && masterDay !== 0 && (
                                    <div className="text-[10px] font-normal tabular-nums text-zinc-500 dark:text-zinc-400">
                                      {p.startTime}–{p.endTime}
                                    </div>
                                  )}
                                </th>
                              )),
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                          {yearClassrooms.map((rm) => (
                            <tr key={rm.id}>
                              <td className="sticky left-0 z-10 border-r border-zinc-200 bg-zinc-50 p-2 font-bold text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedClassroomId(rm.id);
                                    setView("class");
                                  }}
                                  className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
                                  title="คลิกเพื่อเปิดหน้าจัดตารางของห้องนี้"
                                >
                                  {rm.label}
                                </button>
                              </td>
                              {daysToRender.map((d) =>
                                periodsPerDay.map((p) => {
                                  if (p.isBreak) {
                                    return (
                                      <td
                                        key={`${d.day}-${p.periodNo}`}
                                        className="border-r border-zinc-200 bg-amber-50/35 p-0.5 text-[9px] text-amber-700 last:border-r-0 dark:border-zinc-800 dark:bg-amber-950/15 dark:text-amber-400"
                                      >
                                        พัก
                                      </td>
                                    );
                                  }

                                  const sl = masterSlotMap.get(`${rm.id}-${d.day}-${p.periodNo}`);
                                  const grp = sl ? SUBJECT_GROUPS[sl.subjectGroup as SubjectGroupKey] : null;

                                  const isMatchSpotlight =
                                    hasSpotlight &&
                                    Boolean(sl) &&
                                    (!masterHighlightTeacherId || sl?.teacherId === masterHighlightTeacherId) &&
                                    (!masterHighlightRoomId || sl?.roomId === masterHighlightRoomId);

                                  const isSwapSrc =
                                    swapMode &&
                                    swapSource?.classroomId === rm.id &&
                                    swapSource.day === d.day &&
                                    swapSource.periodNo === p.periodNo;
                                  const swapConflict =
                                    swapMode && swapSource && swapSource.classroomId === rm.id && !isSwapSrc
                                      ? getSwapConflictReason(swapSource, d.day, p.periodNo)
                                      : null;
                                  const isSwapValid =
                                    swapMode && swapSource && swapSource.classroomId === rm.id && !isSwapSrc && !swapConflict;

                                  return (
                                    <td
                                      key={`${d.day}-${p.periodNo}`}
                                      title={
                                        swapConflict
                                          ? `ย้ายไม่ได้: ${swapConflict}`
                                          : sl
                                            ? `${rm.label} · ${sl.subjectCode} ${sl.subjectName} (${sl.teacherName || "ไม่ระบุครู"}) ห้อง ${sl.roomName || "—"}`
                                            : `${rm.label} · ว่าง (คลิกเพื่อจัดการ)`
                                      }
                                      onClick={() => {
                                        if (swapPending) return;
                                        if (swapMode) {
                                          if (!swapSource || swapSource.classroomId !== rm.id) {
                                            if (sl) {
                                              setSwapSource({
                                                classroomId: rm.id,
                                                scheduleId: sl.scheduleId || activeSchedule.id,
                                                day: d.day,
                                                periodNo: p.periodNo,
                                              });
                                            }
                                          } else if (isSwapSrc) {
                                            setSwapSource(null);
                                          } else if (!swapConflict) {
                                            executeSwapOrMove(swapSource, d.day, p.periodNo);
                                          }
                                        } else {
                                          setSelectedClassroomId(rm.id);
                                          setEditingCell({ day: d.day, periodNo: p.periodNo });
                                          setView("class");
                                        }
                                      }}
                                      className={`h-[60px] overflow-hidden border-r border-zinc-200 p-1 align-middle transition last:border-r-0 dark:border-zinc-800 ${
                                        isSwapSrc
                                          ? "cursor-pointer bg-blue-100/80 ring-2 ring-inset ring-blue-600 dark:bg-blue-950/60"
                                          : isSwapValid
                                            ? "cursor-pointer bg-emerald-50/90 ring-2 ring-inset ring-emerald-500/70 hover:bg-emerald-100/90 dark:bg-emerald-950/35"
                                            : swapConflict
                                              ? "cursor-not-allowed bg-red-50/70 opacity-50 dark:bg-red-950/30"
                                              : "cursor-pointer hover:bg-indigo-50/50 dark:hover:bg-indigo-950/25"
                                      }`}
                                    >
                                      {sl ? (
                                        <div
                                          className={`flex h-full min-w-0 flex-col items-center justify-center rounded-md px-1 py-0.5 text-center transition ${
                                            grp?.badge ?? "bg-zinc-100 dark:bg-zinc-800"
                                          } ${
                                            hasSpotlight
                                              ? isMatchSpotlight
                                                ? "ring-2 ring-indigo-600 dark:ring-indigo-400"
                                                : "opacity-25"
                                              : ""
                                          }`}
                                        >
                                          <div className="w-full truncate font-mono text-[10px] font-bold">
                                            {sl.subjectCode}
                                            {sl.isLocked ? "🔒" : ""}
                                          </div>
                                          <div className="w-full truncate text-[10px] font-medium leading-tight">
                                            {sl.teacherShortName || sl.subjectName}
                                          </div>
                                          {masterDay !== 0 && (
                                            <div className="w-full truncate text-[9px] opacity-80">
                                              {sl.roomCode || sl.roomName || "—"}
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <div className="h-full" />
                                      )}
                                    </td>
                                  );
                                }),
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
