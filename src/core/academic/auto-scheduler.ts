import { resolveBlockChunks } from "./meta";

/**
 * Pure TypeScript Timetable Auto-Scheduler Engine.
 * Enforces Hard Constraints (real clock-time teacher/room overlaps, teacher unavailability, locked slots,
 * explicit blockPattern chunks e.g. 2+2, 3+1, 4 without crossing breaks, 1 chunk per day) and optimizes
 * Soft Constraints (Period 1 filled, no internal student gaps, teacher daily balance, MORNING/AFTERNOON).
 */

export type SchedulerPeriod = {
  periodNo: number;
  startTime: string;
  endTime: string;
  isBreak: boolean;
};

export type SchedulerSchedule = {
  id: string;
  stage: string;
  days: number[];
  periods: SchedulerPeriod[];
};

export type SchedulerRoom = {
  id: string;
  name: string;
  building: string | null;
  subjectGroup: string | null;
  ownerStaffId: string | null;
  shared: boolean;
};

export type SchedulerOffering = {
  id: string;
  classroomId: string;
  classroomGrade: string;
  classroomLabel: string;
  scheduleId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  teacherId: string | null;
  roomId: string | null;
  roomName: string | null;
  roomPool?: string | null; // "GROUP:MATH" | "BUILDING:อาคาร 1" | "ANY"
  roomShared: boolean;
  periodsPerWeek: number;
  blockSize: number; // 1 or 2 (fallback when blockPattern is not set)
  blockPattern?: string | null; // e.g. "2+2", "3+1", "4", "2+1+1", "1+1+1+1"
  preferredTime: string; // ANY | MORNING | AFTERNOON
  maxPerDay: number;
};

export type SchedulerLockedSlot = {
  classroomId: string;
  scheduleId: string;
  offeringId: string;
  teacherId: string | null;
  roomId: string | null;
  roomName: string | null;
  roomShared: boolean;
  dayOfWeek: number;
  periodNo: number;
  note: string | null;
};

export type SchedulerUnavailability = {
  staffId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

export type ScheduledSlotOutput = {
  classroomId: string;
  scheduleId: string;
  offeringId: string;
  teacherId: string | null;
  roomId: string | null;
  roomName: string | null;
  dayOfWeek: number;
  periodNo: number;
  isLocked: boolean;
  note: string | null;
};

export type AutoScheduleResult = {
  slots: ScheduledSlotOutput[];
  unplaced: { classroomLabel: string; subjectCode: string; subjectName: string; missingPeriods: number; reason: string }[];
  stats: {
    totalPlaced: number;
    lockedPreserved: number;
    period1FilledCount: number;
    period1TotalDays: number;
    emptyDaysCount: number;
    internalGapsCount: number;
  };
};

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function timesOverlap(a1: string, a2: string, b1: string, b2: string): boolean {
  return timeToMinutes(a1) < timeToMinutes(b2) && timeToMinutes(b1) < timeToMinutes(a2);
}

type Interval = { day: number; start: string; end: string };

export function runAutoScheduler(params: {
  schedules: SchedulerSchedule[];
  offerings: SchedulerOffering[];
  lockedSlots: SchedulerLockedSlot[];
  unavailabilities: SchedulerUnavailability[];
  rooms?: SchedulerRoom[];
}): AutoScheduleResult {
  const { schedules, offerings, lockedSlots, unavailabilities, rooms = [] } = params;
  const schedMap = new Map(schedules.map((s) => [s.id, s]));

  // Booking registries for O(small) real clock-time overlap checks
  const teacherBookings = new Map<string, Interval[]>();
  const roomBookings = new Map<string, Interval[]>();
  const classroomCellUsed = new Set<string>(); // `${classroomId}-${day}-${periodNo}`
  const classroomDayCount = new Map<string, number>(); // `${classroomId}-${day}` -> count
  const classroomPeriodAcrossDaysCount = new Map<string, number>(); // `${classroomId}-${periodNo}` -> how many days this periodNo is filled
  const teacherDayCount = new Map<string, number>(); // `${teacherId}-${day}` -> count
  const offeringDayCount = new Map<string, number>(); // `${offeringId}-${day}` -> count
  const offeringScheduledCount = new Map<string, number>(); // offeringId -> count

  const addInterval = (map: Map<string, Interval[]>, key: string, iv: Interval) => {
    const arr = map.get(key) ?? [];
    arr.push(iv);
    map.set(key, arr);
  };

  // Pre-load teacher unavailabilities into teacherBookings
  for (const u of unavailabilities) {
    addInterval(teacherBookings, u.staffId, { day: u.dayOfWeek, start: u.startTime, end: u.endTime });
  }

  const output: ScheduledSlotOutput[] = [];

  // Pre-load locked slots
  for (const sl of lockedSlots) {
    const sc = schedMap.get(sl.scheduleId);
    const p = sc?.periods.find((row) => row.periodNo === sl.periodNo);
    if (!sc || !p) continue;

    classroomCellUsed.add(`${sl.classroomId}-${sl.dayOfWeek}-${sl.periodNo}`);
    classroomDayCount.set(`${sl.classroomId}-${sl.dayOfWeek}`, (classroomDayCount.get(`${sl.classroomId}-${sl.dayOfWeek}`) ?? 0) + 1);
    classroomPeriodAcrossDaysCount.set(
      `${sl.classroomId}-${sl.periodNo}`,
      (classroomPeriodAcrossDaysCount.get(`${sl.classroomId}-${sl.periodNo}`) ?? 0) + 1,
    );
    if (sl.teacherId) {
      teacherDayCount.set(`${sl.teacherId}-${sl.dayOfWeek}`, (teacherDayCount.get(`${sl.teacherId}-${sl.dayOfWeek}`) ?? 0) + 1);
    }
    offeringDayCount.set(`${sl.offeringId}-${sl.dayOfWeek}`, (offeringDayCount.get(`${sl.offeringId}-${sl.dayOfWeek}`) ?? 0) + 1);
    offeringScheduledCount.set(sl.offeringId, (offeringScheduledCount.get(sl.offeringId) ?? 0) + 1);

    const iv = { day: sl.dayOfWeek, start: p.startTime, end: p.endTime };
    if (sl.teacherId) addInterval(teacherBookings, sl.teacherId, iv);
    const roomKey = !sl.roomShared ? (sl.roomId ?? sl.roomName) : null;
    if (roomKey) addInterval(roomBookings, roomKey, iv);

    output.push({
      classroomId: sl.classroomId,
      scheduleId: sl.scheduleId,
      offeringId: sl.offeringId,
      teacherId: sl.teacherId,
      roomId: sl.roomId,
      roomName: sl.roomName,
      dayOfWeek: sl.dayOfWeek,
      periodNo: sl.periodNo,
      isLocked: true,
      note: sl.note,
    });
  }

  const isFree = (map: Map<string, Interval[]>, key: string | null, day: number, start: string, end: string) => {
    if (!key) return true;
    const list = map.get(key);
    if (!list) return true;
    return !list.some((iv) => iv.day === day && timesOverlap(start, end, iv.start, iv.end));
  };

  /** Pick the best available concrete room from a Room Pool ("GROUP:MATH" | "BUILDING:..." | "ANY") for a block of periods.
   * Priority: 1) Teacher's owned room -> 2) Unowned department/building room -> 3) Any other free room in pool. */
  const pickPoolRoom = (
    pool: string,
    teacherId: string | null,
    day: number,
    periodsToCheck: SchedulerPeriod[],
  ): SchedulerRoom | null => {
    const candidates = rooms.filter((r) => {
      if (pool === "ANY") return !r.shared;
      if (pool.startsWith("GROUP:")) return r.subjectGroup === pool.slice(6);
      if (pool.startsWith("BUILDING:")) return r.building === pool.slice(9);
      return false;
    });
    if (candidates.length === 0) return null;

    // Sort candidates: teacher's own room first, then unowned common rooms, then other owners' free rooms
    const ordered = [...candidates].sort((a, b) => {
      const rank = (r: SchedulerRoom) => (teacherId && r.ownerStaffId === teacherId ? 0 : !r.ownerStaffId ? 1 : 2);
      return rank(a) - rank(b);
    });

    for (const r of ordered) {
      if (r.shared || periodsToCheck.every((p) => isFree(roomBookings, r.id, day, p.startTime, p.endTime))) {
        return r;
      }
    }
    return null;
  };

  // Track locked period numbers per (classroomId, day) so if Period 1 is locked (e.g. Homeroom),
  // Period 2 becomes the first unlocked teaching period that MUST be filled!
  const lockedPeriodNosByClassDay = new Map<string, Set<number>>();
  for (const sl of lockedSlots) {
    const k = `${sl.classroomId}-${sl.dayOfWeek}`;
    const set = lockedPeriodNosByClassDay.get(k) ?? new Set<number>();
    set.add(sl.periodNo);
    lockedPeriodNosByClassDay.set(k, set);
  }
  const getFirstUnlockedTeachingPeriodNo = (classroomId: string, day: number, teachingPeriods: SchedulerPeriod[]) => {
    const lockedSet = lockedPeriodNosByClassDay.get(`${classroomId}-${day}`);
    const firstUnlocked = teachingPeriods.find((tp) => !lockedSet?.has(tp.periodNo));
    return firstUnlocked?.periodNo ?? teachingPeriods[0]?.periodNo ?? 1;
  };
  // Pre-compute resource scarcity (total demanded periods per room & per teacher) so scarce labs/teachers are scheduled first
  const roomDemand = new Map<string, number>();
  const teacherDemand = new Map<string, number>();
  for (const off of offerings) {
    const rk = !off.roomShared ? (off.roomId ?? off.roomName) : null;
    if (rk) roomDemand.set(rk, (roomDemand.get(rk) ?? 0) + off.periodsPerWeek);
    if (off.teacherId) teacherDemand.set(off.teacherId, (teacherDemand.get(off.teacherId) ?? 0) + off.periodsPerWeek);
  }

  // Build scheduling tasks from explicit blockPattern (e.g. "2+2", "3+1", "4", "1+1+1+1") or fallback blockSize
  type Task = {
    offering: SchedulerOffering;
    size: number;
    enforceOneChunkPerDay: boolean;
    priority: number;
  };
  const tasks: Task[] = [];

  for (const off of offerings) {
    const already = offeringScheduledCount.get(off.id) ?? 0;
    const remaining = Math.max(0, off.periodsPerWeek - already);
    if (remaining === 0) continue;

    const sc = schedMap.get(off.scheduleId);
    const maxDays = sc ? sc.days.length : 5;
    const chunks = resolveBlockChunks(off.blockPattern, remaining, off.blockSize);
    // Keep 1 chunk per day whenever chunks fit in the school's working days (e.g. 2+2 -> 2 separate days, 3+1 -> 2 separate days)
    const enforceOneChunkPerDay = chunks.length <= maxDays;

    const rk = !off.roomShared ? (off.roomId ?? off.roomName) : null;
    const rDem = rk ? (roomDemand.get(rk) ?? 0) : 0;
    const tDem = off.teacherId ? (teacherDemand.get(off.teacherId) ?? 0) : 0;

    for (const chunkSize of chunks) {
      tasks.push({
        offering: off,
        size: chunkSize,
        enforceOneChunkPerDay,
        // Prioritize: larger consecutive blocks > scarce rooms/labs > busy teachers > preferred time
        priority:
          chunkSize * 100 +
          Math.min(60, rDem * 2) +
          Math.min(35, tDem) +
          (off.preferredTime !== "ANY" ? 20 : 0) +
          off.periodsPerWeek * 2,
      });
    }
  }

  // Most-constrained-first ordering (interleave classrooms so higher grades like ม.6 aren't starved)
  tasks.sort((a, b) => b.priority - a.priority || a.offering.id.localeCompare(b.offering.id));

  const unplacedTasks: Task[] = [];
  const unplacedMap = new Map<string, { classroomLabel: string; subjectCode: string; subjectName: string; missingPeriods: number; reason: string }>();

  for (const task of tasks) {
    const off = task.offering;
    const sc = schedMap.get(off.scheduleId);
    if (!sc) continue;

    const sortedPeriods = [...sc.periods].sort((a, b) => a.periodNo - b.periodNo);
    const teachingPeriods = sortedPeriods.filter((p) => !p.isBreak);
    const breakIdx = sortedPeriods.findIndex((p) => p.isBreak);
    const lastTeachingPeriodNo = teachingPeriods[teachingPeriods.length - 1]?.periodNo ?? 1;
    const roomKey = !off.roomShared ? (off.roomId ?? off.roomName) : null;
    const effectiveMaxPerDay = Math.max(task.size, off.maxPerDay);

    type Candidate = { day: number; indices: number[]; score: number; pickedRoom: SchedulerRoom | null };
    let best: Candidate | null = null;

    for (const day of sc.days) {
      const usedTodayForOff = offeringDayCount.get(`${off.id}-${day}`) ?? 0;
      if (task.enforceOneChunkPerDay && usedTodayForOff > 0) continue;
      if (!task.enforceOneChunkPerDay && usedTodayForOff + task.size > effectiveMaxPerDay) continue;

      const dayTotal = classroomDayCount.get(`${off.classroomId}-${day}`) ?? 0;
      const teacherToday = off.teacherId ? (teacherDayCount.get(`${off.teacherId}-${day}`) ?? 0) : 0;
      const firstTeachingPeriodNo = getFirstUnlockedTeachingPeriodNo(off.classroomId, day, teachingPeriods);

      // Pre-compute occupied teaching indices for this classroom on this day
      const occupiedTeachIdx = new Set<number>();
      teachingPeriods.forEach((tp, tIdx) => {
        if (classroomCellUsed.has(`${off.classroomId}-${day}-${tp.periodNo}`)) {
          occupiedTeachIdx.add(tIdx);
        }
      });

      for (let i = 0; i < sortedPeriods.length; i++) {
        if (i + task.size > sortedPeriods.length) break;
        const indices: number[] = [];
        const periodsToCheck: SchedulerPeriod[] = [];
        let crossesBreak = false;
        for (let k = 0; k < task.size; k++) {
          const pk = sortedPeriods[i + k];
          if (pk.isBreak) {
            crossesBreak = true;
            break;
          }
          indices.push(i + k);
          periodsToCheck.push(pk);
        }
        if (crossesBreak) continue; // NEVER cross a break!

        // Check hard constraints for all periods in this block
        let ok = true;
        let pickedRoom: SchedulerRoom | null = null;
        for (const p of periodsToCheck) {
          if (classroomCellUsed.has(`${off.classroomId}-${day}-${p.periodNo}`)) {
            ok = false;
            break;
          }
          if (!isFree(teacherBookings, off.teacherId, day, p.startTime, p.endTime)) {
            ok = false;
            break;
          }
          if (!off.roomPool && !isFree(roomBookings, roomKey, day, p.startTime, p.endTime)) {
            ok = false;
            break;
          }
        }
        if (ok && off.roomPool) {
          pickedRoom = pickPoolRoom(off.roomPool, off.teacherId, day, periodsToCheck);
          if (!pickedRoom) ok = false;
        }
        if (!ok) continue;

        // Compute soft-constraint score
        let score = 0;

        // 1. Period 1 priority! (Strongly prefer filling Period 1 if it's still empty)
        if (periodsToCheck.some((p) => p.periodNo === firstTeachingPeriodNo)) {
          score += 120;
        }

        // 2. Student Every-Day Balance (prefer days with fewer classes so no day is empty or overloaded)
        score += Math.max(0, 8 - dayTotal) * 26;

        // 3. Teacher Every-Day Balance (spread teacher's workload across all working days, avoid overloading 1 day)
        if (off.teacherId) {
          score += Math.max(0, 6 - teacherToday) * 22;
          if (teacherToday >= 5) score -= 45;
        }

        // 4. Student Contiguity & Avoid Internal Gaps ("ฟันหลอ")
        // Compute teaching-index span if we place this block
        const candTeachIndices = periodsToCheck.map((p) => teachingPeriods.findIndex((tp) => tp.periodNo === p.periodNo));
        const allOccupied = new Set(occupiedTeachIdx);
        for (const ti of candTeachIndices) allOccupied.add(ti);

        const minTi = Math.min(...allOccupied);
        const maxTi = Math.max(...allOccupied);
        let internalGaps = 0;
        for (let t = minTi; t <= maxTi; t++) {
          if (!allOccupied.has(t)) internalGaps++;
        }
        // Penalize internal gaps heavily; reward touching an existing occupied slot (contiguous block)
        score -= internalGaps * 42;
        const touchesNeighbor = candTeachIndices.some((ti) => occupiedTeachIdx.has(ti - 1) || occupiedTeachIdx.has(ti + 1));
        if (occupiedTeachIdx.size > 0 && touchesNeighbor) {
          score += 36;
        }

        // 5. Avoid leaving the exact same period empty across every day of the week
        // Reward filling periods that currently have fewer days filled (unless it's the last period where trailing free slots naturally belong)
        for (const p of periodsToCheck) {
          const filledDaysForPeriod = classroomPeriodAcrossDaysCount.get(`${off.classroomId}-${p.periodNo}`) ?? 0;
          if (p.periodNo !== lastTeachingPeriodNo) {
            score += Math.max(0, sc.days.length - filledDaysForPeriod) * 8;
          }
        }

        // 6. Morning / Afternoon preference
        // Core subjects (MORNING, e.g. Math/Science) strongly prefer morning, CAN go in early/mid afternoon if needed,
        // but strongly AVOID the very last period of the day!
        const isMorning = breakIdx === -1 ? i < Math.ceil(sortedPeriods.length / 2) : i < breakIdx;
        const hitsLastPeriod = periodsToCheck.some((p) => p.periodNo === lastTeachingPeriodNo);
        if (off.preferredTime === "MORNING") {
          if (isMorning) {
            score += 48;
          } else if (hitsLastPeriod) {
            score -= 95;
          } else {
            score -= 8; // Early/mid afternoon is acceptable for Math/Core subjects
          }
        } else if (off.preferredTime === "AFTERNOON") {
          score += !isMorning ? 48 : -28;
        }

        // 7. Front-load compactness + Lab block alignment (prefer clean consecutive packing so Labs don't fragment into 1-period holes)
        score += Math.max(0, 12 - i) * 5;
        if (task.size === 2) {
          const halfOffset = breakIdx !== -1 && i > breakIdx ? i - (breakIdx + 1) : i;
          if (halfOffset % 2 === 0) score += 14;
        }

        if (!best || score > best.score) {
          best = { day, indices, score, pickedRoom };
        }
      }
    }

    if (best) {
      const placedPeriods = best.indices.map((idx) => sortedPeriods[idx]);
      const finalRoomId = best.pickedRoom ? best.pickedRoom.id : off.roomId;
      const finalRoomName = best.pickedRoom ? best.pickedRoom.name : off.roomName;
      const finalRoomKey = best.pickedRoom ? (best.pickedRoom.shared ? null : best.pickedRoom.id) : roomKey;
      for (const p of placedPeriods) {
        classroomCellUsed.add(`${off.classroomId}-${best.day}-${p.periodNo}`);
        classroomPeriodAcrossDaysCount.set(
          `${off.classroomId}-${p.periodNo}`,
          (classroomPeriodAcrossDaysCount.get(`${off.classroomId}-${p.periodNo}`) ?? 0) + 1,
        );
        const iv = { day: best.day, start: p.startTime, end: p.endTime };
        if (off.teacherId) addInterval(teacherBookings, off.teacherId, iv);
        if (finalRoomKey) addInterval(roomBookings, finalRoomKey, iv);

        output.push({
          classroomId: off.classroomId,
          scheduleId: off.scheduleId,
          offeringId: off.id,
          teacherId: off.teacherId,
          roomId: finalRoomId,
          roomName: finalRoomName,
          dayOfWeek: best.day,
          periodNo: p.periodNo,
          isLocked: false,
          note: null,
        });
      }
      classroomDayCount.set(`${off.classroomId}-${best.day}`, (classroomDayCount.get(`${off.classroomId}-${best.day}`) ?? 0) + placedPeriods.length);
      if (off.teacherId) {
        teacherDayCount.set(`${off.teacherId}-${best.day}`, (teacherDayCount.get(`${off.teacherId}-${best.day}`) ?? 0) + placedPeriods.length);
      }
      offeringDayCount.set(`${off.id}-${best.day}`, (offeringDayCount.get(`${off.id}-${best.day}`) ?? 0) + placedPeriods.length);
      offeringScheduledCount.set(off.id, (offeringScheduledCount.get(off.id) ?? 0) + placedPeriods.length);
    } else {
      unplacedTasks.push(task);
    }
  }

  // Helper to remove a single booked interval
  const offeringById = new Map(offerings.map((o) => [o.id, o]));
  const removeInterval = (map: Map<string, Interval[]>, key: string | null, day: number, start: string, end: string) => {
    if (!key) return;
    const arr = map.get(key);
    if (!arr) return;
    const idx = arr.findIndex((iv) => iv.day === day && iv.start === start && iv.end === end);
    if (idx !== -1) arr.splice(idx, 1);
  };

  // Pass 1.5: Unplaced Repair Pass (1-step relocation of a blocking unlocked slot in the same classroom OR same room/teacher)
  for (const task of unplacedTasks) {
    const off = task.offering;
    const sc = schedMap.get(off.scheduleId);
    if (!sc) continue;
    const sortedPeriods = [...sc.periods].sort((a, b) => a.periodNo - b.periodNo);
    const roomKey = !off.roomShared ? (off.roomId ?? off.roomName) : null;
    let repaired = false;

    for (const day of sc.days) {
      if (repaired) break;
      const usedToday = offeringDayCount.get(`${off.id}-${day}`) ?? 0;
      if (task.enforceOneChunkPerDay && usedToday > 0) continue;

      for (let i = 0; i <= sortedPeriods.length - task.size; i++) {
        if (repaired) break;
        const periodsToCheck: SchedulerPeriod[] = [];
        let crossesBreak = false;
        for (let k = 0; k < task.size; k++) {
          if (sortedPeriods[i + k].isBreak) {
            crossesBreak = true;
            break;
          }
          periodsToCheck.push(sortedPeriods[i + k]);
        }
        if (crossesBreak) continue;

        // Check if teacher & room are free, and find blocking slots in the same classroom
        const teacherOk = periodsToCheck.every((p) => isFree(teacherBookings, off.teacherId, day, p.startTime, p.endTime));
        const roomOk = periodsToCheck.every((p) => isFree(roomBookings, roomKey, day, p.startTime, p.endTime));
        if (!teacherOk || !roomOk) continue;

        const blockers = periodsToCheck
          .map((p) => output.find((s) => s.classroomId === off.classroomId && s.dayOfWeek === day && s.periodNo === p.periodNo))
          .filter((s): s is ScheduledSlotOutput => Boolean(s));

        if (blockers.length === 0 || blockers.some((b) => b.isLocked)) continue;
        // Only relocate single-period blockers (1 or 2 individual single-period slots)
        const blockerSiblingsOk = blockers.every(
          (b) => output.filter((s) => s.offeringId === b.offeringId && s.dayOfWeek === b.dayOfWeek).length === 1,
        );
        if (!blockerSiblingsOk) continue;

        // Try to find valid new homes for every blocker in the same classroom
        const plannedMoves: { blocker: ScheduledSlotOutput; newDay: number; newPeriod: SchedulerPeriod; oldPeriod: SchedulerPeriod }[] = [];
        const tempBlockedCells = new Set<string>(periodsToCheck.map((p) => `${off.classroomId}-${day}-${p.periodNo}`));
        let allCanMove = true;

        for (const b of blockers) {
          const bOff = offeringById.get(b.offeringId);
          if (!bOff) {
            allCanMove = false;
            break;
          }
          const bOldP = sortedPeriods.find((p) => p.periodNo === b.periodNo)!;
          const bRoomKey = !bOff.roomShared ? (b.roomId ?? b.roomName) : null;

          let foundMove: { newDay: number; newPeriod: SchedulerPeriod } | null = null;
          for (const nd of sc.days) {
            if (nd !== day && (offeringDayCount.get(`${b.offeringId}-${nd}`) ?? 0) > 0) continue;
            for (const np of sortedPeriods) {
              if (np.isBreak) continue;
              const cellKey = `${off.classroomId}-${nd}-${np.periodNo}`;
              if (classroomCellUsed.has(cellKey) || tempBlockedCells.has(cellKey)) continue;
              if (!isFree(teacherBookings, b.teacherId, nd, np.startTime, np.endTime)) continue;
              if (!isFree(roomBookings, bRoomKey, nd, np.startTime, np.endTime)) continue;
              foundMove = { newDay: nd, newPeriod: np };
              break;
            }
            if (foundMove) break;
          }
          if (!foundMove) {
            allCanMove = false;
            break;
          }
          tempBlockedCells.add(`${off.classroomId}-${foundMove.newDay}-${foundMove.newPeriod.periodNo}`);
          plannedMoves.push({ blocker: b, newDay: foundMove.newDay, newPeriod: foundMove.newPeriod, oldPeriod: bOldP });
        }

        if (!allCanMove) continue;

        // Execute moves
        for (const mv of plannedMoves) {
          const b = mv.blocker;
          const bOff = offeringById.get(b.offeringId)!;
          const bRoomKey = !bOff.roomShared ? (b.roomId ?? b.roomName) : null;
          classroomCellUsed.delete(`${b.classroomId}-${b.dayOfWeek}-${mv.oldPeriod.periodNo}`);
          classroomCellUsed.add(`${b.classroomId}-${mv.newDay}-${mv.newPeriod.periodNo}`);
          removeInterval(teacherBookings, b.teacherId, b.dayOfWeek, mv.oldPeriod.startTime, mv.oldPeriod.endTime);
          if (b.teacherId) addInterval(teacherBookings, b.teacherId, { day: mv.newDay, start: mv.newPeriod.startTime, end: mv.newPeriod.endTime });
          removeInterval(roomBookings, bRoomKey, b.dayOfWeek, mv.oldPeriod.startTime, mv.oldPeriod.endTime);
          if (bRoomKey) addInterval(roomBookings, bRoomKey, { day: mv.newDay, start: mv.newPeriod.startTime, end: mv.newPeriod.endTime });
          classroomDayCount.set(`${b.classroomId}-${b.dayOfWeek}`, (classroomDayCount.get(`${b.classroomId}-${b.dayOfWeek}`) ?? 1) - 1);
          classroomDayCount.set(`${b.classroomId}-${mv.newDay}`, (classroomDayCount.get(`${b.classroomId}-${mv.newDay}`) ?? 0) + 1);
          offeringDayCount.set(`${b.offeringId}-${b.dayOfWeek}`, (offeringDayCount.get(`${b.offeringId}-${b.dayOfWeek}`) ?? 1) - 1);
          offeringDayCount.set(`${b.offeringId}-${mv.newDay}`, (offeringDayCount.get(`${b.offeringId}-${mv.newDay}`) ?? 0) + 1);
          b.dayOfWeek = mv.newDay;
          b.periodNo = mv.newPeriod.periodNo;
        }

        // Place the unplaced task!
        for (const p of periodsToCheck) {
          classroomCellUsed.add(`${off.classroomId}-${day}-${p.periodNo}`);
          const iv = { day, start: p.startTime, end: p.endTime };
          if (off.teacherId) addInterval(teacherBookings, off.teacherId, iv);
          if (roomKey) addInterval(roomBookings, roomKey, iv);
          output.push({
            classroomId: off.classroomId,
            scheduleId: off.scheduleId,
            offeringId: off.id,
            teacherId: off.teacherId,
            roomId: off.roomId,
            roomName: off.roomName,
            dayOfWeek: day,
            periodNo: p.periodNo,
            isLocked: false,
            note: null,
          });
        }
        classroomDayCount.set(`${off.classroomId}-${day}`, (classroomDayCount.get(`${off.classroomId}-${day}`) ?? 0) + periodsToCheck.length);
        if (off.teacherId) teacherDayCount.set(`${off.teacherId}-${day}`, (teacherDayCount.get(`${off.teacherId}-${day}`) ?? 0) + periodsToCheck.length);
        offeringDayCount.set(`${off.id}-${day}`, (offeringDayCount.get(`${off.id}-${day}`) ?? 0) + periodsToCheck.length);
        offeringScheduledCount.set(off.id, (offeringScheduledCount.get(off.id) ?? 0) + periodsToCheck.length);
        repaired = true;
      }
    }

    if (!repaired) {
      const prev = unplacedMap.get(off.id);
      if (prev) {
        prev.missingPeriods += task.size;
      } else {
        unplacedMap.set(off.id, {
          classroomLabel: off.classroomLabel,
          subjectCode: off.subjectCode,
          subjectName: off.subjectName,
          missingPeriods: task.size,
          reason:
            task.size >= 2
              ? `ไม่พบคาบติดกัน ${task.size} คาบที่ครูและห้องว่างตรงกัน (ไม่คร่อมพักเที่ยง)`
              : "เงื่อนไขครู/ห้อง/ห้ามซ้ำวันแน่นเกินไป",
        });
      }
    }
  }

  // Pass 2: Student Gap Compaction & Last-Period Core Swap (slides single-period AND double-period unlocked slots inward to close internal gaps)
  for (let pass = 0; pass < 4; pass++) {
    let improved = false;
    const dayOfferingSlots = new Map<string, ScheduledSlotOutput[]>();
    for (const sl of output) {
      const k = `${sl.offeringId}-${sl.dayOfWeek}`;
      const arr = dayOfferingSlots.get(k) ?? [];
      arr.push(sl);
      dayOfferingSlots.set(k, arr);
    }

    const classroomIds = Array.from(new Set(offerings.map((o) => o.classroomId)));
    for (const classroomId of classroomIds) {
      const sampleOff = offerings.find((o) => o.classroomId === classroomId);
      if (!sampleOff) continue;
      const sc = schedMap.get(sampleOff.scheduleId);
      if (!sc) continue;
      const allPeriodsSorted = [...sc.periods].sort((a, b) => a.periodNo - b.periodNo);
      const teachPeriods = allPeriodsSorted.filter((p) => !p.isBreak);
      const breakIdx = allPeriodsSorted.findIndex((p) => p.isBreak);
      const lastPeriodNo = teachPeriods[teachPeriods.length - 1]?.periodNo;

      for (const day of sc.days) {
        const daySlots = output.filter((s) => s.classroomId === classroomId && s.dayOfWeek === day);
        if (daySlots.length === 0) continue;

        // 2A. Close internal gaps: slide latest unlocked 1-period OR 2-period block earlier into empty gap(s)
        const emptyPeriods = teachPeriods.filter((tp) => !classroomCellUsed.has(`${classroomId}-${day}-${tp.periodNo}`));
        if (emptyPeriods.length > 0) {
          const sortedDesc = [...daySlots].sort((a, b) => b.periodNo - a.periodNo);
          const triedOfferings = new Set<string>();
          for (const sl of sortedDesc) {
            if (sl.isLocked || triedOfferings.has(sl.offeringId)) continue;
            triedOfferings.add(sl.offeringId);
            const siblings = (dayOfferingSlots.get(`${sl.offeringId}-${day}`) ?? []).sort((a, b) => a.periodNo - b.periodNo);
            if (siblings.length > 2 || siblings.some((s) => s.isLocked)) continue;
            const off = offeringById.get(sl.offeringId);
            if (!off) continue;
            const roomKey = !off.roomShared ? (sl.roomId ?? sl.roomName) : null;

            if (siblings.length === 1) {
              const oldP = teachPeriods.find((tp) => tp.periodNo === sl.periodNo);
              if (!oldP) continue;
              const targetP = emptyPeriods.find((ep) => {
                if (ep.periodNo >= sl.periodNo) return false;
                if (off.preferredTime === "AFTERNOON" && breakIdx !== -1 && ep.periodNo < breakIdx + 1) return false;
                if (!isFree(teacherBookings, sl.teacherId, day, ep.startTime, ep.endTime)) return false;
                if (!isFree(roomBookings, roomKey, day, ep.startTime, ep.endTime)) return false;
                return true;
              });
              if (targetP) {
                classroomCellUsed.delete(`${classroomId}-${day}-${oldP.periodNo}`);
                classroomCellUsed.add(`${classroomId}-${day}-${targetP.periodNo}`);
                removeInterval(teacherBookings, sl.teacherId, day, oldP.startTime, oldP.endTime);
                if (sl.teacherId) addInterval(teacherBookings, sl.teacherId, { day, start: targetP.startTime, end: targetP.endTime });
                removeInterval(roomBookings, roomKey, day, oldP.startTime, oldP.endTime);
                if (roomKey) addInterval(roomBookings, roomKey, { day, start: targetP.startTime, end: targetP.endTime });
                sl.periodNo = targetP.periodNo;
                improved = true;
                break;
              }
            } else if (siblings.length === 2) {
              // Slide a 2-period consecutive block 1 slot earlier if the period immediately before it is empty & not a break
              const firstIdx = allPeriodsSorted.findIndex((p) => p.periodNo === siblings[0].periodNo);
              const secondIdx = allPeriodsSorted.findIndex((p) => p.periodNo === siblings[1].periodNo);
              if (firstIdx <= 0 || secondIdx !== firstIdx + 1) continue;
              const prevP = allPeriodsSorted[firstIdx - 1];
              const lastP = allPeriodsSorted[secondIdx];
              if (prevP.isBreak) continue;
              if (classroomCellUsed.has(`${classroomId}-${day}-${prevP.periodNo}`)) continue;
              if (!isFree(teacherBookings, sl.teacherId, day, prevP.startTime, prevP.endTime)) continue;
              if (!isFree(roomBookings, roomKey, day, prevP.startTime, prevP.endTime)) continue;

              // Slide [firstIdx, secondIdx] -> [firstIdx - 1, firstIdx]
              classroomCellUsed.delete(`${classroomId}-${day}-${lastP.periodNo}`);
              classroomCellUsed.add(`${classroomId}-${day}-${prevP.periodNo}`);
              removeInterval(teacherBookings, sl.teacherId, day, lastP.startTime, lastP.endTime);
              if (sl.teacherId) addInterval(teacherBookings, sl.teacherId, { day, start: prevP.startTime, end: prevP.endTime });
              removeInterval(roomBookings, roomKey, day, lastP.startTime, lastP.endTime);
              if (roomKey) addInterval(roomBookings, roomKey, { day, start: prevP.startTime, end: prevP.endTime });
              siblings[1].periodNo = siblings[0].periodNo;
              siblings[0].periodNo = prevP.periodNo;
              improved = true;
              break;
            }
          }
        }

        // 2B. If a MORNING (core) subject landed on the very last period, try swapping it with an unlocked single-period non-MORNING slot earlier in the same day
        const lastSlot = daySlots.find((s) => s.periodNo === lastPeriodNo && !s.isLocked);
        if (lastSlot) {
          const lastOff = offeringById.get(lastSlot.offeringId);
          const lastSiblings = dayOfferingSlots.get(`${lastSlot.offeringId}-${day}`) ?? [];
          if (lastOff?.preferredTime === "MORNING" && lastSiblings.length === 1) {
            const lastP = teachPeriods.find((tp) => tp.periodNo === lastSlot.periodNo)!;
            const lastRoomKey = !lastOff.roomShared ? (lastSlot.roomId ?? lastSlot.roomName) : null;

            for (const earlier of daySlots) {
              if (earlier.periodNo >= lastSlot.periodNo || earlier.isLocked) continue;
              const earlierOff = offeringById.get(earlier.offeringId);
              const earlierSiblings = dayOfferingSlots.get(`${earlier.offeringId}-${day}`) ?? [];
              if (!earlierOff || earlierOff.preferredTime === "MORNING" || earlierSiblings.length !== 1) continue;
              const earlierP = teachPeriods.find((tp) => tp.periodNo === earlier.periodNo)!;
              const earlierRoomKey = !earlierOff.roomShared ? (earlier.roomId ?? earlier.roomName) : null;

              // Temporarily free both slots to check swap feasibility
              removeInterval(teacherBookings, lastSlot.teacherId, day, lastP.startTime, lastP.endTime);
              removeInterval(roomBookings, lastRoomKey, day, lastP.startTime, lastP.endTime);
              removeInterval(teacherBookings, earlier.teacherId, day, earlierP.startTime, earlierP.endTime);
              removeInterval(roomBookings, earlierRoomKey, day, earlierP.startTime, earlierP.endTime);

              const canSwap =
                isFree(teacherBookings, lastSlot.teacherId, day, earlierP.startTime, earlierP.endTime) &&
                isFree(roomBookings, lastRoomKey, day, earlierP.startTime, earlierP.endTime) &&
                isFree(teacherBookings, earlier.teacherId, day, lastP.startTime, lastP.endTime) &&
                isFree(roomBookings, earlierRoomKey, day, lastP.startTime, lastP.endTime);

              if (canSwap) {
                if (lastSlot.teacherId) addInterval(teacherBookings, lastSlot.teacherId, { day, start: earlierP.startTime, end: earlierP.endTime });
                if (lastRoomKey) addInterval(roomBookings, lastRoomKey, { day, start: earlierP.startTime, end: earlierP.endTime });
                if (earlier.teacherId) addInterval(teacherBookings, earlier.teacherId, { day, start: lastP.startTime, end: lastP.endTime });
                if (earlierRoomKey) addInterval(roomBookings, earlierRoomKey, { day, start: lastP.startTime, end: lastP.endTime });
                const tmp = lastSlot.periodNo;
                lastSlot.periodNo = earlier.periodNo;
                earlier.periodNo = tmp;
                improved = true;
                break;
              } else {
                // Restore original bookings
                if (lastSlot.teacherId) addInterval(teacherBookings, lastSlot.teacherId, { day, start: lastP.startTime, end: lastP.endTime });
                if (lastRoomKey) addInterval(roomBookings, lastRoomKey, { day, start: lastP.startTime, end: lastP.endTime });
                if (earlier.teacherId) addInterval(teacherBookings, earlier.teacherId, { day, start: earlierP.startTime, end: earlierP.endTime });
                if (earlierRoomKey) addInterval(roomBookings, earlierRoomKey, { day, start: earlierP.startTime, end: earlierP.endTime });
              }
            }
          }
        }
      }
    }
    if (!improved) break;
  }

  // Calculate quality metrics (Period 1 coverage, Empty days, and Internal Student Gaps)
  const classroomScheduleMap = new Map<string, string>();
  for (const off of offerings) classroomScheduleMap.set(off.classroomId, off.scheduleId);
  let period1FilledCount = 0;
  let period1TotalDays = 0;
  let emptyDaysCount = 0;
  let internalGapsCount = 0;
  for (const [classroomId, scheduleId] of classroomScheduleMap.entries()) {
    const sc = schedMap.get(scheduleId);
    if (!sc) continue;
    const teachPeriods = [...sc.periods].sort((a, b) => a.periodNo - b.periodNo).filter((p) => !p.isBreak);
    for (const day of sc.days) {
      period1TotalDays++;
      const firstP = getFirstUnlockedTeachingPeriodNo(classroomId, day, teachPeriods);
      if (classroomCellUsed.has(`${classroomId}-${day}-${firstP}`)) {
        period1FilledCount++;
      }
      if ((classroomDayCount.get(`${classroomId}-${day}`) ?? 0) === 0) {
        emptyDaysCount++;
      } else {
        const filledIdx: number[] = [];
        teachPeriods.forEach((tp, idx) => {
          if (classroomCellUsed.has(`${classroomId}-${day}-${tp.periodNo}`)) filledIdx.push(idx);
        });
        if (filledIdx.length >= 2) {
          const span = filledIdx[filledIdx.length - 1] - filledIdx[0] + 1;
          internalGapsCount += Math.max(0, span - filledIdx.length);
        }
      }
    }
  }

  return {
    slots: output,
    unplaced: Array.from(unplacedMap.values()),
    stats: {
      totalPlaced: output.length,
      lockedPreserved: lockedSlots.length,
      period1FilledCount,
      period1TotalDays,
      emptyDaysCount,
      internalGapsCount,
    },
  };
}
