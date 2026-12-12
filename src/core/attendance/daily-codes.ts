/**
 * Daily (homeroom / morning line-up) attendance — client-safe codes and date helpers.
 *
 * Storage is compact (see DailyAttendanceMonth): one row per student per month holding a
 * 31-character string, one character per day. A school of 2,500 students uses ~25,000 rows a
 * year instead of ~500,000 (one row per student per day), and each row is ~100 bytes.
 */
import { ATTENDANCE_STATUS_META, type AttendanceStatus } from "@/core/academic/grading";

export const UNCHECKED = ".";

/** Character stored for each status. Order = order of the buttons on the check sheet. */
export const DAILY_CODES = [
  { code: "P", status: "PRESENT" },
  { code: "L", status: "LATE" },
  { code: "A", status: "ABSENT" },
  { code: "K", status: "LEAVE" },
  { code: "S", status: "SICK" },
  { code: "E", status: "ACTIVITY" },
] as const satisfies readonly { code: string; status: AttendanceStatus }[];

export type DailyCode = (typeof DAILY_CODES)[number]["code"];
export const DAILY_CODE_SET = new Set<string>(DAILY_CODES.map((c) => c.code));
export const isDailyCode = (c: string): c is DailyCode => DAILY_CODE_SET.has(c);

export function dailyMeta(code: string) {
  const c = DAILY_CODES.find((d) => d.code === code);
  return c ? { ...ATTENDANCE_STATUS_META[c.status], code: c.code, status: c.status } : null;
}

/** counted as "at school" for the % figures (present, late, school activity) */
export const isAtSchool = (code: string) => code === "P" || code === "L" || code === "E";

export type DailyCounts = { total: number; present: number; late: number; absent: number; sick: number; leave: number; activity: number };
export const emptyCounts = (): DailyCounts => ({ total: 0, present: 0, late: 0, absent: 0, sick: 0, leave: 0, activity: 0 });

export function countCodes(codes: Iterable<string>): DailyCounts {
  const c = emptyCounts();
  for (const x of codes) {
    if (!isDailyCode(x)) continue;
    c.total++;
    if (x === "P") c.present++;
    else if (x === "L") c.late++;
    else if (x === "A") c.absent++;
    else if (x === "S") c.sick++;
    else if (x === "K") c.leave++;
    else if (x === "E") c.activity++;
  }
  return c;
}

export function addCounts(a: DailyCounts, b: DailyCounts): DailyCounts {
  return {
    total: a.total + b.total,
    present: a.present + b.present,
    late: a.late + b.late,
    absent: a.absent + b.absent,
    sick: a.sick + b.sick,
    leave: a.leave + b.leave,
    activity: a.activity + b.activity,
  };
}

/** % at school (present + late + activity) of those checked; null when nothing was checked */
export function attendancePct(c: DailyCounts): number | null {
  if (c.total === 0) return null;
  return Math.round(((c.present + c.late + c.activity) / c.total) * 1000) / 10;
}

/* ---------- dates (Asia/Bangkok, as YYYY-MM-DD strings) ---------- */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function bangkokToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function bangkokNowHHMM(now = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
}

export function isIsoDate(s: string | undefined | null): s is string {
  if (!s || !ISO_DATE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** UTC midnight Date for a @db.Date column */
export const dateValue = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const isoOf = (d: Date) => d.toISOString().slice(0, 10);
export const monthStartIso = (iso: string) => `${iso.slice(0, 7)}-01`;
/** 1-based day of month = position in the month string */
export const dayOfMonth = (iso: string) => Number(iso.slice(8, 10));

export function addDays(iso: string, n: number): string {
  const d = dateValue(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return isoOf(d);
}

/** ISO weekday 1 = Monday … 7 = Sunday */
export function isoWeekday(iso: string): number {
  const w = dateValue(iso).getUTCDay();
  return w === 0 ? 7 : w;
}

/** the last `n` school days up to and including `iso` (by weekday only) */
export function lastSchoolDays(iso: string, n: number, schoolDays: number[]): string[] {
  const out: string[] = [];
  let d = iso;
  for (let guard = 0; out.length < n && guard < n * 3 + 14; guard++) {
    if (schoolDays.includes(isoWeekday(d))) out.unshift(d);
    d = addDays(d, -1);
  }
  return out;
}

export function thaiDate(iso: string, opts: Intl.DateTimeFormatOptions = { dateStyle: "full" }): string {
  return dateValue(iso).toLocaleDateString("th-TH", { ...opts, timeZone: "UTC" });
}

export const DEFAULT_DAILY_SETTINGS = { lineUpTime: "07:45", lateAfter: "08:00", remindAfter: "08:30", schoolDays: [1, 2, 3, 4, 5], editDays: 7 };
export type DailySettings = typeof DEFAULT_DAILY_SETTINGS;
export const isHHMM = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const WEEKDAY_LABELS: Record<number, string> = { 1: "จ.", 2: "อ.", 3: "พ.", 4: "พฤ.", 5: "ศ.", 6: "ส.", 7: "อา." };
