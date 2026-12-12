/**
 * Module manifest (PLAN §18.5) — client-safe. Every module declares here what it is, what it needs
 * and where it appears; the modules page, back-office menu and announcement targeting read this.
 * Missing rows in school_modules mean "default".
 *
 * Adding a module: add an entry, its labels group (src/core/site/labels.ts), its tables (with RLS),
 * and optionally providers for the approvals inbox (src/core/approvals), dashboard cards
 * (src/core/modules/dashboard.ts) and Ctrl+K search (src/core/modules/search.ts).
 */
import type { IconName } from "@/components/icons/registry";
import type { LabelGroup } from "@/core/site/labels";

type Role = "SCHOOL_ADMIN" | "TEACHER" | "STUDENT";
export type ModuleCategory = "website" | "school";

/** Back-office sidebar groups, in display order ("main" has no heading). */
/**
 * Back-office menu sections — short noun labels (modern app style, no "ฝ่าย" prefix).
 * academic/people/budget/general map to the 4 กลุ่มบริหารงาน of a school; `full` is the
 * official name shown as a tooltip. Order here = order in the sidebar; empty sections are hidden.
 */
export const NAV_GROUPS = {
  main: { label: "", full: "", icon: "dashboard", tone: "zinc" },
  content: { label: "ข่าวสาร", full: "ข่าวและประชาสัมพันธ์", icon: "news", tone: "sky" },
  website: { label: "หน้าเว็บ", full: "หน้าเว็บและการแสดงผล", icon: "design", tone: "violet" },
  registry: { label: "ทะเบียนนักเรียน", full: "งานทะเบียนนักเรียน", icon: "student", tone: "emerald" },
  affairs: { label: "กิจการนักเรียน", full: "งานกิจการนักเรียน (เช็คชื่อรายวัน ดูแลช่วยเหลือ)", icon: "care", tone: "rose" },
  academic: { label: "วิชาการ", full: "กลุ่มบริหารงานวิชาการ", icon: "library", tone: "blue" },
  people: { label: "บุคลากร", full: "กลุ่มบริหารงานบุคคล", icon: "staff", tone: "amber" },
  budget: { label: "งบประมาณ", full: "กลุ่มบริหารงานงบประมาณ", icon: "budget", tone: "lime" },
  general: { label: "บริหารทั่วไป", full: "กลุ่มบริหารงานทั่วไป", icon: "building", tone: "orange" },
  system: { label: "ตั้งค่า", full: "ตั้งค่าระบบ", icon: "settings", tone: "zinc" },
} as const satisfies Record<string, { label: string; full: string; icon: IconName; tone: string }>;
export type NavGroupKey = keyof typeof NAV_GROUPS;
export type ModuleManifest = {
  label: string;
  description: string;
  icon: IconName;
  category: ModuleCategory;
  default: boolean;
  /** other modules that must be on first */
  dependsOn?: readonly string[];
  /** back-office menu entries (path under /{code}/manage) */
  manageNav?: readonly { path: string; label: string; icon: IconName; group: NavGroupKey; roles: readonly Role[] }[];
  /** labels groups this module owns (shown together on the labels page) */
  labelGroups?: readonly LabelGroup[];
  /** school tables this module owns (all school_id + RLS) */
  tables?: readonly string[];
};

const STAFF_ROLES = ["SCHOOL_ADMIN", "TEACHER"] as const;
const ADMIN = ["SCHOOL_ADMIN"] as const;

export const MODULES = {
  news: {
    label: "ข่าวประชาสัมพันธ์",
    description: "เขียนข่าว ส่งตรวจ เผยแพร่ ข่าวภายนอก ไฟล์แนบ",
    icon: "news",
    category: "website",
    default: true,
    manageNav: [{ path: "/news", label: "ข่าว", icon: "news", group: "content", roles: STAFF_ROLES }],
    labelGroups: ["news"],
    tables: ["posts", "post_stats"],
  },
  gallery: {
    label: "แกลเลอรีภาพ / อัลบั้มกิจกรรม",
    description: "อัลบั้มภาพกิจกรรม ซิงก์จากโฟลเดอร์ Google Drive ได้",
    icon: "gallery",
    category: "website",
    default: true,
    manageNav: [{ path: "/gallery", label: "แกลเลอรี", icon: "gallery", group: "content", roles: STAFF_ROLES }],
    labelGroups: ["gallery"],
    tables: ["albums", "album_photos"],
  },
  pages: {
    label: "หน้าเนื้อหา",
    description: "สร้างหน้าเอง เช่น ประวัติ ITA รับสมัคร — ร่าง/เผยแพร่ ครูร่างแล้วส่งอนุมัติ ฝัง PDF สไลด์ วิดีโอ",
    icon: "document",
    category: "website",
    default: true,
    manageNav: [{ path: "/pages", label: "หน้าเนื้อหา", icon: "document", group: "website", roles: STAFF_ROLES }],
    labelGroups: ["pages"],
    tables: ["pages", "page_revisions"],
  },
  mediaLibrary: {
    label: "คลังสื่อการเรียนรู้",
    description: "เพิ่มคลังสื่อของโรงเรียนเอง และเลือกดึงสื่อจากคลังส่วนกลางมาแสดงบนเว็บไซต์",
    icon: "library",
    category: "website",
    default: true,
    manageNav: [{ path: "/media-library", label: "คลังสื่อการเรียนรู้", icon: "library", group: "content", roles: STAFF_ROLES }],
    labelGroups: ["mediaLibrary"],
    tables: ["school_media_items", "school_central_media_picks"],
  },
  topicHub: {
    label: "ศูนย์ข้อมูลและบอร์ดหัวข้อ (สมศ. / ป้ายลิงก์ / Drive)",
    description: "แอดมินสร้างหัวข้อและกำหนดรูปแบบ (ชื่อ+ลิงก์, ป้ายภาพลิงก์, โฟลเดอร์ Google Drive) ให้ครูเพิ่มข้อมูลได้",
    icon: "ita",
    category: "website",
    default: true,
    manageNav: [{ path: "/hub", label: "ศูนย์ข้อมูล / ITA", icon: "ita", group: "general", roles: STAFF_ROLES }],
    labelGroups: ["topicHub"],
    tables: ["topic_boards", "topic_sections", "topic_items"],
  },
  orders: {
    label: "ระบบค้นหาคำสั่งโรงเรียน",
    description: "บันทึกคำสั่งโรงเรียนพร้อมวันที่ เลขที่คำสั่ง (รองรับเลขไทย) ลิงก์ Google Drive หรืออัปโหลด PDF พร้อมระบบกรองและมอบหมายสิทธิ์ครู",
    icon: "document",
    category: "website",
    default: true,
    manageNav: [{ path: "/orders", label: "คำสั่งโรงเรียน", icon: "document", group: "general", roles: STAFF_ROLES }],
    labelGroups: ["orders"],
    tables: ["school_orders"],
  },
  eServices: {
    label: "ศูนย์รวมบริการ E-Service (ไอคอนแอป)",
    description: "รวมลิงก์บริการภายในและภายนอกสไตล์ไอคอนแอปมือถือ แสดงทั้งในหน้าแรกและปุ่มลอยมุมขวาล่าง เลือกดึงจากส่วนกลางหรือเพิ่มเองได้",
    icon: "modules",
    category: "website",
    default: true,
    manageNav: [{ path: "/e-services", label: "บริการ E-Service", icon: "modules", group: "general", roles: STAFF_ROLES }],
    labelGroups: ["eServices"],
    tables: ["school_e_services"],
  },
  about: { label: "เกี่ยวกับโรงเรียน", description: "ประวัติ วิสัยทัศน์ และส่วนที่เลือกแสดง", icon: "about", category: "website", default: true, labelGroups: ["about"] },
  contact: { label: "ติดต่อเรา", description: "ที่อยู่ แผนที่ เบอร์โทร อีเมล", icon: "phone", category: "website", default: true, labelGroups: ["contact"] },
  pwa: { label: "ติดตั้งเป็นแอปบนมือถือ (PWA)", description: "ผู้ปกครองกดติดตั้งเว็บเป็นแอปบนมือถือได้", icon: "mobile", category: "website", default: true },
  students: {
    label: "นักเรียน (ทะเบียน นำเข้า DMC และสารสนเทศนักเรียน)",
    description: "ปีการศึกษา ภาคเรียน ชั้น/ห้อง นำเข้า DMC ย้อนได้ 7 วัน ตัวช่วยขึ้นปีใหม่ สารสนเทศบนเว็บ",
    icon: "student",
    category: "school",
    default: false,
    manageNav: [
      { path: "/students", label: "รายชื่อนักเรียน", icon: "student", group: "registry", roles: STAFF_ROLES },
      { path: "/students/years", label: "ปีการศึกษา / ภาคเรียน", icon: "calendar", group: "registry", roles: ADMIN },
      { path: "/students/import", label: "นำเข้าจาก DMC", icon: "download", group: "registry", roles: ADMIN },
      { path: "/students/numbers", label: "จัดเลขที่ในห้อง", icon: "checklist", group: "registry", roles: ADMIN },
      { path: "/students/photos", label: "รูปนักเรียน", icon: "camera", group: "registry", roles: ADMIN },
      { path: "/students/accounts", label: "บัญชีนักเรียน", icon: "key", group: "registry", roles: ADMIN },
    ],
    labelGroups: ["studentStats"],
    tables: ["academic_years", "terms", "classrooms", "students", "student_enrollments", "student_events", "student_contacts", "student_snapshots", "dmc_imports"],
  },
  staff: {
    label: "บุคลากร (ทำเนียบ โครงสร้างการบริหาร ลงทะเบียนครู)",
    description: "ครูลงทะเบียนเองด้วยรหัสโรงเรียน ทำเนียบ และผังโครงสร้างที่จัดแถว/คอลัมน์ได้",
    icon: "directory",
    category: "school",
    default: false,
    manageNav: [{ path: "/staff", label: "บุคลากร", icon: "directory", group: "people", roles: ADMIN }],
    labelGroups: ["staff"],
    tables: ["staff", "org_units", "staff_assignments"],
  },
  dailyAttendance: {
    label: "เช็คชื่อรายวัน (เข้าแถว/โฮมรูม โดยครูที่ปรึกษา + สารสนเทศรายวัน)",
    description: "ครูที่ปรึกษาเช็คชื่อตอนเข้าแถวบนมือถือ แดชบอร์ดมาเรียนรายวัน ห้องที่ยังไม่เช็ค นักเรียนที่ต้องติดตาม",
    icon: "checklist",
    category: "school",
    default: false,
    dependsOn: ["students"],
    manageNav: [
      { path: "/attendance", label: "สารสนเทศมาเรียนรายวัน", icon: "stats", group: "affairs", roles: STAFF_ROLES },
      { path: "/attendance/check", label: "เช็คชื่อเข้าแถว", icon: "checklist", group: "affairs", roles: STAFF_ROLES },
      { path: "/attendance/settings", label: "ครูที่ปรึกษา · เวลาเข้าแถว", icon: "settings", group: "affairs", roles: ADMIN },
    ],
    labelGroups: ["dailyAttendance"],
    tables: ["classroom_advisors", "daily_attendance_months", "daily_room_checks", "daily_attendance_notes", "daily_attendance_settings"],
  },
  academic: {
    label: "ฝ่ายบริหารวิชาการ (หลักสูตร ตารางเรียน–สอน ทะเบียน เช็คชื่อ วัดผล)",
    description: "ระบบบริหารวิชาการครบวงจร เปิดสิทธิ์โดยผู้ดูแลแพลตฟอร์ม รองรับปฐมวัย ประถม มัธยม และอื่น ๆ",
    icon: "library",
    category: "school",
    default: false,
    manageNav: [
      { path: "/academic", label: "ภาพรวมวิชาการ", icon: "library", group: "academic", roles: STAFF_ROLES },
      { path: "/academic/curriculum", label: "งานหลักสูตร/รายวิชา", icon: "document", group: "academic", roles: STAFF_ROLES },
      { path: "/academic/timetable", label: "ตารางเรียน–ตารางสอน", icon: "calendar", group: "academic", roles: STAFF_ROLES },
      { path: "/academic/gradebook", label: "ลงทะเบียน·เช็คชื่อ·ปพ.5", icon: "approved", group: "academic", roles: STAFF_ROLES },
      { path: "/academic/measurement", label: "ศูนย์งานวัดผล·ติดตามคะแนน", icon: "transparency", group: "academic", roles: STAFF_ROLES },
    ],
    labelGroups: ["academic"],
    tables: [
      "academic_programs",
      "academic_subjects",
      "academic_course_offerings",
      "academic_bell_schedules",
      "academic_bell_periods",
      "academic_timetable_slots",
      "academic_rooms",
      "academic_teacher_unavailabilities",
    ],
  },
} as const satisfies Record<string, ModuleManifest>;

export type ModuleKey = keyof typeof MODULES;
export const MODULE_KEYS = Object.keys(MODULES) as ModuleKey[];
export const isModuleKey = (k: string): k is ModuleKey => k in MODULES;
export const manifestOf = (k: ModuleKey): ModuleManifest => MODULES[k];

export function resolveModules(rows: { module: string; enabled: boolean }[]) {
  const result = Object.fromEntries(MODULE_KEYS.map((k) => [k, MODULES[k].default])) as Record<ModuleKey, boolean>;
  for (const r of rows) if (r.module in result) result[r.module as ModuleKey] = r.enabled;
  // a module whose dependency is off is off too
  for (const k of MODULE_KEYS) for (const d of manifestOf(k).dependsOn ?? []) if (isModuleKey(d) && !result[d]) result[k] = false;
  return result;
}

/** Back-office menu entries of the modules that are on, for this role. */
export function moduleManageNav(on: Record<ModuleKey, boolean>, role: Role) {
  return MODULE_KEYS.filter((k) => on[k]).flatMap((k) => (manifestOf(k).manageNav ?? []).filter((n) => n.roles.includes(role)).map((n) => ({ ...n, module: k })));
}
