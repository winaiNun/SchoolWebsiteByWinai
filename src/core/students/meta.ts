/** Student statuses, event kinds and export field groups — client-safe (PLAN §19). */
import type { StudentEventKind, StudentStatus } from "@/generated/prisma/enums";

export const STUDENT_STATUS: Record<StudentStatus, { text: string; cls: string }> = {
  ACTIVE: { text: "กำลังศึกษา", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  TRANSFERRED_OUT: { text: "ย้ายออก", cls: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
  DROPPED_OUT: { text: "ออกกลางคัน", cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  SUSPENDED: { text: "พักการเรียน", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  GRADUATED: { text: "จบการศึกษา", cls: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300" },
  DISCHARGED: { text: "จำหน่าย", cls: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
  DECEASED: { text: "เสียชีวิต", cls: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
};

export const EVENT_KIND: Record<StudentEventKind, string> = {
  ENROLLED: "เข้าเรียนใหม่",
  TRANSFERRED_IN: "ย้ายเข้า",
  TRANSFERRED_OUT: "ย้ายออก",
  DROPPED_OUT: "ออกกลางคัน / ลาออก",
  RETURNED: "กลับเข้าเรียน",
  SUSPENDED: "พักการเรียน",
  REPEATED: "ซ้ำชั้น",
  CLASS_CHANGED: "ย้ายห้อง",
  NAME_CHANGED: "เปลี่ยนชื่อ-สกุล",
  GRADUATED: "จบการศึกษา",
  DISCHARGED: "จำหน่าย",
  DECEASED: "เสียชีวิต",
};

/** Status a student has after an event (events that don't change status are absent). */
export const STATUS_AFTER: Partial<Record<StudentEventKind, StudentStatus>> = {
  ENROLLED: "ACTIVE",
  TRANSFERRED_IN: "ACTIVE",
  RETURNED: "ACTIVE",
  TRANSFERRED_OUT: "TRANSFERRED_OUT",
  DROPPED_OUT: "DROPPED_OUT",
  SUSPENDED: "SUSPENDED",
  GRADUATED: "GRADUATED",
  DISCHARGED: "DISCHARGED",
  DECEASED: "DECEASED",
};

/** Events an admin can record by hand on a student's page. */
export const MANUAL_EVENTS: StudentEventKind[] = ["TRANSFERRED_OUT", "DROPPED_OUT", "RETURNED", "SUSPENDED", "GRADUATED", "DISCHARGED", "DECEASED"];

/** Export field groups (PLAN §19.6). general is always allowed to teachers. */
export const FIELD_GROUPS = {
  general: { label: "ทั่วไป", hint: "เลขที่ เลขประจำตัว ชื่อ สกุล เพศ ชั้น/ห้อง" },
  private: { label: "ส่วนตัว", hint: "วันเกิด อายุ ที่อยู่ ผู้ปกครอง บิดา มารดา" },
  sensitive: { label: "อ่อนไหว", hint: "เลขประจำตัวประชาชน ความด้อยโอกาส น้ำหนัก ส่วนสูง กลุ่มเลือด" },
} as const;
export type FieldGroup = keyof typeof FIELD_GROUPS;
export const isFieldGroup = (v: string): v is FieldGroup => v in FIELD_GROUPS;

/**
 * Parts of the record a student (later: guardian) may edit themselves once student accounts exist (PLAN §19.6).
 * `dmc: true` = DMC also sends it, so the next import overwrites the edit unless the school updates DMC too.
 */
export const SELF_EDIT_FIELDS = {
  photo: { label: "รูปนักเรียน", dmc: false },
  englishName: { label: "ชื่อ–สกุลภาษาอังกฤษ (สำหรับ ปพ.1 / GPAX)", dmc: false },
  contactPhone: { label: "เบอร์โทรศัพท์ / อีเมลนักเรียน", dmc: false },
  address: { label: "ที่อยู่ปัจจุบัน", dmc: true },
  contacts: { label: "ผู้ปกครอง บิดา มารดา (ชื่อ อาชีพ เบอร์โทร)", dmc: true },
  parentNationalId: { label: "เลขบัตรประชาชน 13 หลัก บิดา–มารดา–ผู้ปกครอง (ส่ง GPAX)", dmc: false },
  religion: { label: "ศาสนา", dmc: true },
  bloodGroup: { label: "กลุ่มเลือด", dmc: true },
} as const;
export type SelfEditField = keyof typeof SELF_EDIT_FIELDS;
export const isSelfEditField = (v: string): v is SelfEditField => v in SELF_EDIT_FIELDS;
