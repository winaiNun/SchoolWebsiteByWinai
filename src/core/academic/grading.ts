/**
 * OBEC Thailand grading scale (ปพ.5 / GPAX) and attendance status metadata (client-safe).
 */

export const GRADE_CHOICES = ["4", "3.5", "3", "2.5", "2", "1.5", "1", "0", "ร", "มส", "ผ", "มผ"] as const;
export type ObecGrade = (typeof GRADE_CHOICES)[number];

export const SPECIAL_GRADES = new Set<string>(["ร", "มส", "ผ", "มผ"]);

export function computeObecGrade(totalScore: number, isActivity = false): { grade: ObecGrade; gradePoint: number | null } {
  if (isActivity) {
    return totalScore >= 50 ? { grade: "ผ", gradePoint: null } : { grade: "มผ", gradePoint: null };
  }
  if (totalScore >= 80) return { grade: "4", gradePoint: 4.0 };
  if (totalScore >= 75) return { grade: "3.5", gradePoint: 3.5 };
  if (totalScore >= 70) return { grade: "3", gradePoint: 3.0 };
  if (totalScore >= 65) return { grade: "2.5", gradePoint: 2.5 };
  if (totalScore >= 60) return { grade: "2", gradePoint: 2.0 };
  if (totalScore >= 55) return { grade: "1.5", gradePoint: 1.5 };
  if (totalScore >= 50) return { grade: "1", gradePoint: 1.0 };
  return { grade: "0", gradePoint: 0.0 };
}

export function gradeToPoint(grade: string | null | undefined): number | null {
  if (!grade) return null;
  const map: Record<string, number> = {
    "4": 4.0,
    "3.5": 3.5,
    "3": 3.0,
    "2.5": 2.5,
    "2": 2.0,
    "1.5": 1.5,
    "1": 1.0,
    "0": 0.0,
  };
  return grade in map ? map[grade] : null;
}

export type AttendanceStatus = "PRESENT" | "LATE" | "ACTIVITY" | "SICK" | "LEAVE" | "ABSENT";

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { label: string; short: string; cls: string; countsAsPresent: boolean }
> = {
  PRESENT: {
    label: "มาเรียน",
    short: "มา",
    cls: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800",
    countsAsPresent: true,
  },
  LATE: {
    label: "มาสาย",
    short: "สาย",
    cls: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800",
    countsAsPresent: true,
  },
  ACTIVITY: {
    label: "กิจกรรม (นับเวลาเรียน)",
    short: "กิจกรรม",
    cls: "bg-cyan-100 text-cyan-800 border-cyan-300 dark:bg-cyan-950 dark:text-cyan-300 dark:border-cyan-800",
    countsAsPresent: true,
  },
  SICK: {
    label: "ลาป่วย",
    short: "ป่วย",
    cls: "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950 dark:text-sky-300 dark:border-sky-800",
    countsAsPresent: false,
  },
  LEAVE: {
    label: "ลากิจ",
    short: "ลา",
    cls: "bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800",
    countsAsPresent: false,
  },
  ABSENT: {
    label: "ขาดเรียน",
    short: "ขาด",
    cls: "bg-red-100 text-red-800 border-red-300 dark:bg-red-950 dark:text-red-300 dark:border-red-800",
    countsAsPresent: false,
  },
};

export const ACTIVITY_QUICK_TAGS = ["แข่งทักษะ", "นักกีฬา", "สภานักเรียน", "ห้องพยาบาล", "ไปราชการกับครู"] as const;

export const ATTENDANCE_STATUSES = Object.keys(ATTENDANCE_STATUS_META) as AttendanceStatus[];
