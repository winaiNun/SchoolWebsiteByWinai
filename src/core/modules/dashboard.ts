import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { MODULE_KEYS, type ModuleKey } from "@/core/site/modules";
import type { IconName } from "@/components/icons/registry";
import type { Tone } from "@/components/backoffice/styles";

/**
 * Dashboard cards from modules (PLAN §18.5): each module adds its own stat cards and shortcuts to the
 * back-office home page, so a new module shows up there by adding one provider here — the page itself
 * doesn't change. Providers run only when their module is on; they check the role themselves.
 */

type Role = "SCHOOL_ADMIN" | "TEACHER" | "STUDENT";
export type DashCtx = { schoolId: string; code: string; userId: string; role: Role; modules: Record<ModuleKey, boolean> };
export type DashStat = { label: string; value: number; href: string; icon: IconName; tone: Tone; note?: string; alert?: boolean };
export type DashAction = { href: string; label: string; icon: IconName };
type Contribution = { stats?: DashStat[]; actions?: DashAction[] };
type Provider = (c: DashCtx, base: string) => Promise<Contribution | null>;

const fmt = new Intl.NumberFormat("th-TH");
const isStaff = (r: Role) => r !== "STUDENT";

const PROVIDERS: Partial<Record<ModuleKey, Provider>> = {
  news: async (c, base) => {
    if (!isStaff(c.role)) return null;
    const isAdmin = c.role === "SCHOOL_ADMIN";
    const mine = isAdmin ? {} : { authorId: c.userId };
    const db = tenantDb(c.schoolId);
    const [published, pending, drafts, totals] = await Promise.all([
      db.post.count({ where: { ...mine, status: "PUBLISHED" } }),
      db.post.count({ where: { ...mine, status: "PENDING" } }),
      db.post.count({ where: { ...mine, status: { in: ["DRAFT", "REJECTED"] } } }),
      db.post.aggregate({ where: { ...mine, status: "PUBLISHED" }, _sum: { viewCount: true, likeCount: true } }),
    ]);
    return {
      stats: [
        { label: isAdmin ? "ข่าวที่เผยแพร่" : "ข่าวของฉันที่เผยแพร่", value: published, href: `${base}/news?status=PUBLISHED`, icon: "approved", tone: "green" },
        { label: isAdmin ? "ข่าวรออนุมัติ" : "ข่าวที่ส่งรออนุมัติ", value: pending, href: `${base}/news?status=PENDING`, icon: "clock", tone: "amber", alert: isAdmin && pending > 0 },
        { label: "ฉบับร่าง / ส่งกลับแก้ไข", value: drafts, href: `${base}/news?status=DRAFT`, icon: "edit", tone: "gray" },
        {
          label: "ยอดเข้าชมข่าว",
          value: totals._sum.viewCount ?? 0,
          href: `${base}/news?status=PUBLISHED`,
          icon: "eye",
          tone: "blue",
          note: `ถูกใจ ${fmt.format(totals._sum.likeCount ?? 0)}`,
        },
      ],
      actions: [{ href: `${base}/news/new`, label: "เขียนข่าวใหม่", icon: "add" }],
    };
  },

  gallery: async (c, base) => {
    if (!isStaff(c.role)) return null;
    const db = tenantDb(c.schoolId);
    const [albums, drafts] = await Promise.all([db.album.count(), db.album.count({ where: { status: "DRAFT" } })]);
    return {
      stats: [{ label: "อัลบั้มภาพ", value: albums, href: `${base}/gallery`, icon: "gallery", tone: "pink", note: drafts ? `ยังไม่เผยแพร่ ${fmt.format(drafts)}` : undefined }],
      actions: [{ href: `${base}/gallery`, label: "สร้างอัลบั้มภาพ", icon: "camera" }],
    };
  },

  pages: async (c, base) => {
    if (c.role === "STUDENT") return null;
    const db = tenantDb(c.schoolId);
    const own = c.role === "SCHOOL_ADMIN" ? {} : { ownerId: c.userId }; // teachers: pages they created
    const [total, unpublished] = await Promise.all([db.page.count({ where: own }), db.page.count({ where: { ...own, OR: [{ publishedAt: null }, { dirty: true }] } })]);
    return {
      stats: [{ label: "หน้าเนื้อหา", value: total, href: `${base}/pages`, icon: "document", tone: "gray", note: unpublished ? `ร่าง/ยังไม่เผยแพร่ ${fmt.format(unpublished)}` : undefined }],
      actions: [{ href: `${base}/pages/new`, label: "สร้างหน้าเนื้อหา", icon: "document" }],
    };
  },
  students: async (c, base) => {
    if (!isStaff(c.role)) return null;
    const db = tenantDb(c.schoolId);
    const [active, year] = await Promise.all([db.student.count({ where: { status: "ACTIVE" } }), db.academicYear.findFirst({ where: { isCurrent: true }, select: { year: true, _count: { select: { classrooms: true } } } })]);
    return {
      stats: [
        {
          label: "นักเรียนที่กำลังศึกษา",
          value: active,
          href: `${base}/students`,
          icon: "student",
          tone: "violet",
          note: year ? `ปีการศึกษา ${year.year} · ${fmt.format(year._count.classrooms)} ห้อง` : "ยังไม่ได้ตั้งปีการศึกษา",
        },
      ],
      actions: c.role === "SCHOOL_ADMIN" ? [{ href: `${base}/students/import`, label: "นำเข้าจาก DMC", icon: "download" }] : [],
    };
  },

  staff: async (c, base) => {
    if (c.role !== "SCHOOL_ADMIN") return null;
    const db = tenantDb(c.schoolId);
    const [active, pending] = await Promise.all([db.staff.count({ where: { status: "ACTIVE" } }), db.staff.count({ where: { status: "PENDING" } })]);
    return {
      stats: [
        {
          label: "บุคลากร",
          value: active,
          href: `${base}/staff`,
          icon: "directory",
          tone: "blue",
          note: pending ? `รออนุมัติลงทะเบียน ${fmt.format(pending)}` : undefined,
          alert: pending > 0,
        },
      ],
      actions: [{ href: `${base}/staff/new`, label: "เพิ่มบุคลากร", icon: "person" }],
    };
  },
};

/** Stat cards + shortcuts from every module that is on, in manifest order. */
export async function dashboardContributions(c: DashCtx) {
  const base = `/${c.code}/manage`;
  const parts = await Promise.all(MODULE_KEYS.filter((k) => c.modules[k] && PROVIDERS[k]).map((k) => PROVIDERS[k]!(c, base)));
  return {
    stats: parts.flatMap((p) => p?.stats ?? []),
    actions: parts.flatMap((p) => p?.actions ?? []),
  };
}
