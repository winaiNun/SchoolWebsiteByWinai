/**
 * Announcements from the super admin to school dashboards (PLAN §18.6) — client-safe constants.
 */

export const ANNOUNCEMENT_LIMITS = { title: 120, body: 600, button: 40, link: 500 } as const;

/** Most cards a dashboard shows at once (highest priority first). */
export const MAX_ON_DASHBOARD = 3;

/** Button targets inside the school's back office ("manage:<path>"). */
export const MANAGE_TARGETS = {
  "": "หน้าแรกหลังบ้าน",
  modules: "เปิด/ปิดระบบ",
  settings: "ตั้งค่าเว็บไซต์",
  labels: "ข้อความและสีหัวข้อ",
  "news/new": "เขียนข่าวใหม่",
  gallery: "แกลเลอรีภาพ",
  slideshows: "สไลด์โชว์",
  users: "จัดการผู้ใช้",
} as const;
export type ManageTarget = keyof typeof MANAGE_TARGETS;
export const isManageTarget = (v: string): v is ManageTarget => v in MANAGE_TARGETS;
/** Pages only school admins can open — the button is hidden for other roles. */
const ADMIN_ONLY_TARGETS: ManageTarget[] = ["modules", "settings", "labels", "slideshows", "users"];

export const AUDIENCES = { ADMINS: "แอดมินโรงเรียนเท่านั้น", MEMBERS: "ทุกคนที่เข้าหลังบ้านได้ (ครู/ผู้ใช้)" } as const;

/** Where a stored link goes, for one school and user. External links open in a new tab. */
export function resolveLink(link: string | null, schoolCode: string, isAdmin = true): { href: string; external: boolean } | null {
  if (!link) return null;
  if (link.startsWith("manage:")) {
    const path = link.slice(7);
    if (!isManageTarget(path) || (!isAdmin && ADMIN_ONLY_TARGETS.includes(path))) return null;
    return { href: `/${schoolCode}/manage${path ? `/${path}` : ""}`, external: false };
  }
  return /^https:\/\//.test(link) ? { href: link, external: true } : null;
}

/** Served URL of a platform image (announcements). */
export const platformMediaUrl = (key: string) => `/platform-media/${key}`;
