import "server-only";
import { tenantDb, platformDb } from "@/core/tenant/db";
import { MODULE_KEYS, type ModuleKey } from "@/core/site/modules";
import type { IconName } from "@/components/icons/registry";

/**
 * Back-office search (Ctrl+K, PLAN §18.5): each module answers a query with links into its own pages.
 * Providers run only when their module is on and decide for themselves who may see what — e.g.
 * student records are SCHOOL_ADMIN only, same as the student page (PDPA §14).
 */

type Role = "SCHOOL_ADMIN" | "TEACHER" | "STUDENT";
export type SearchCtx = { schoolId: string; code: string; userId: string; role: Role; modules: Record<ModuleKey, boolean> };
export type SearchHit = { id: string; title: string; detail?: string; href: string; icon: IconName };
export type SearchGroup = { key: string; title: string; hits: SearchHit[] };
type Provider = (c: SearchCtx, words: string[], base: string) => Promise<SearchGroup | null>;

const TAKE = 5;
const ci = (w: string) => ({ contains: w, mode: "insensitive" as const });
const POST_STATUS = { DRAFT: "ฉบับร่าง", PENDING: "รออนุมัติ", PUBLISHED: "เผยแพร่แล้ว", REJECTED: "ส่งกลับแก้ไข" } as const;

/** Split into words (max 4) so "สมชาย ใจดี" matches first + last name. */
export function searchWords(q: string) {
  return q.trim().replace(/\s+/g, " ").slice(0, 60).split(" ").filter(Boolean).slice(0, 4);
}

const PROVIDERS: Partial<Record<ModuleKey, Provider>> = {
  news: async (c, words, base) => {
    if (c.role === "STUDENT") return null;
    const rows = await tenantDb(c.schoolId).post.findMany({
      where: { AND: words.map((w) => ({ title: ci(w) })), ...(c.role === "SCHOOL_ADMIN" ? {} : { authorId: c.userId }) },
      orderBy: { updatedAt: "desc" },
      take: TAKE,
      select: { id: true, title: true, status: true },
    });
    return { key: "news", title: "ข่าว", hits: rows.map((p) => ({ id: p.id, title: p.title, detail: POST_STATUS[p.status], href: `${base}/news/${p.id}`, icon: "news" })) };
  },
  pages: async (c, words, base) => {
    if (c.role === "STUDENT") return null;
    const rows = await tenantDb(c.schoolId).page.findMany({
      where: { AND: words.map((w) => ({ OR: [{ title: ci(w) }, { slug: ci(w) }] })), ...(c.role === "SCHOOL_ADMIN" ? {} : { ownerId: c.userId }) },
      orderBy: { updatedAt: "desc" },
      take: TAKE,
      select: { id: true, title: true, slug: true, publishedAt: true },
    });
    return {
      key: "pages",
      title: "หน้าเนื้อหา",
      hits: rows.map((p) => ({ id: p.id, title: p.title, detail: `/p/${p.slug}${p.publishedAt ? "" : " · ยังไม่เผยแพร่"}`, href: `${base}/pages/${p.id}`, icon: "document" })),
    };
  },
  gallery: async (c, words, base) => {
    if (c.role === "STUDENT") return null;
    const rows = await tenantDb(c.schoolId).album.findMany({
      where: { AND: words.map((w) => ({ title: ci(w) })) },
      orderBy: { updatedAt: "desc" },
      take: TAKE,
      select: { id: true, title: true, status: true },
    });
    return {
      key: "gallery",
      title: "อัลบั้มภาพ",
      hits: rows.map((a) => ({ id: a.id, title: a.title, detail: a.status === "PUBLISHED" ? "เผยแพร่แล้ว" : "ฉบับร่าง", href: `${base}/gallery/${a.id}`, icon: "gallery" })),
    };
  },
  students: async (c, words, base) => {
    if (c.role !== "SCHOOL_ADMIN") return null;
    const rows = await tenantDb(c.schoolId).student.findMany({
      where: { AND: words.map((w) => ({ OR: [{ studentCode: { startsWith: w } }, { person: { firstName: ci(w) } }, { person: { lastName: ci(w) } }] })) },
      orderBy: [{ status: "asc" }, { studentCode: "asc" }],
      take: TAKE,
      select: { id: true, studentCode: true, status: true, person: { select: { prefix: true, firstName: true, lastName: true } } },
    });
    return {
      key: "students",
      title: "นักเรียน",
      hits: rows.map((s) => ({
        id: s.id,
        title: `${s.person.prefix ?? ""}${s.person.firstName} ${s.person.lastName}`,
        detail: `เลขประจำตัว ${s.studentCode}${s.status === "ACTIVE" ? "" : " · ไม่ได้กำลังศึกษา"}`,
        href: `${base}/students/${s.id}`,
        icon: "student",
      })),
    };
  },
  staff: async (c, words, base) => {
    if (c.role !== "SCHOOL_ADMIN") return null;
    const rows = await tenantDb(c.schoolId).staff.findMany({
      where: { AND: words.map((w) => ({ OR: [{ position: ci(w) }, { person: { firstName: ci(w) } }, { person: { lastName: ci(w) } }] })) },
      orderBy: [{ status: "asc" }, { sortOrder: "asc" }],
      take: TAKE,
      select: { id: true, position: true, status: true, person: { select: { prefix: true, firstName: true, lastName: true } } },
    });
    return {
      key: "staff",
      title: "บุคลากร",
      hits: rows.map((s) => ({
        id: s.id,
        title: `${s.person.prefix ?? ""}${s.person.firstName} ${s.person.lastName}`,
        detail: s.position + (s.status === "PENDING" ? " · รออนุมัติ" : s.status === "INACTIVE" ? " · ไม่ได้ปฏิบัติงานแล้ว" : ""),
        href: `${base}/staff/${s.id}`,
        icon: "directory",
      })),
    };
  },
};

export async function searchSchool(c: SearchCtx, q: string): Promise<SearchGroup[]> {
  const words = searchWords(q);
  if (!words.length) return [];
  const base = `/${c.code}/manage`;
  const groups = await Promise.all(MODULE_KEYS.filter((k) => c.modules[k] && PROVIDERS[k]).map((k) => PROVIDERS[k]!(c, words, base)));
  return groups.filter((g): g is SearchGroup => Boolean(g?.hits.length));
}

/** Super admin: schools (name / code) and platform announcements. */
export async function searchPlatform(q: string): Promise<SearchGroup[]> {
  const words = searchWords(q);
  if (!words.length) return [];
  const db = platformDb();
  const [schools, announcements] = await Promise.all([
    db.school.findMany({
      where: { AND: words.map((w) => ({ OR: [{ name: ci(w) }, { code: { startsWith: w } }] })) },
      orderBy: { name: "asc" },
      take: 8,
      select: { id: true, name: true, code: true },
    }),
    db.announcement.findMany({ where: { AND: words.map((w) => ({ title: ci(w) })) }, orderBy: { createdAt: "desc" }, take: TAKE, select: { id: true, title: true } }),
  ]);
  return [
    { key: "schools", title: "โรงเรียน", hits: schools.map((s) => ({ id: s.id, title: s.name, detail: s.code, href: `/admin/schools/${s.id}`, icon: "school" as const })) },
    { key: "announcements", title: "ประกาศถึงโรงเรียน", hits: announcements.map((a) => ({ id: a.id, title: a.title, href: `/admin/announcements/${a.id}`, icon: "announcement" as const })) },
  ].filter((g) => g.hits.length > 0);
}
