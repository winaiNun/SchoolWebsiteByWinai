import "server-only";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { MODULES, type ModuleKey } from "@/core/site/modules";
import type { Announcement, Prisma, SchoolRole } from "@/generated/prisma/client";
import { MAX_ON_DASHBOARD, platformMediaUrl, resolveLink } from "./meta";

type Target = Pick<Announcement, "provinceCodes" | "areaIds" | "affiliations" | "missingModule">;

const isModule = (m: string | null): m is ModuleKey => !!m && m in MODULES;

/** Schools an announcement targets (for the "reaches N schools" count). */
export function targetSchoolsWhere(a: Target): Prisma.SchoolWhereInput {
  const where: Prisma.SchoolWhereInput = {
    status: { not: "SUSPENDED" },
    ...(a.provinceCodes.length > 0 && { provinceCode: { in: a.provinceCodes } }),
    ...(a.areaIds.length > 0 && { educationAreaId: { in: a.areaIds } }),
    ...(a.affiliations.length > 0 && { affiliation: { in: a.affiliations } }),
  };
  if (isModule(a.missingModule)) {
    const m = a.missingModule;
    // A missing row means the module's default — so "not switched on" depends on it
    Object.assign(
      where,
      MODULES[m].default ? { modules: { some: { module: m, enabled: false } } } : { NOT: { modules: { some: { module: m, enabled: true } } } },
    );
  }
  return where;
}

export type DashboardAnnouncement = {
  id: string;
  title: string;
  body: string;
  image: string | null;
  buttonText: string | null;
  href: string | null;
  external: boolean;
  dismissible: boolean;
};

/**
 * Live announcements for one user on one school's dashboard: published, inside its dates,
 * matching the school's province/area/affiliation and modules, the user's role, and not dismissed.
 */
export async function getDashboardAnnouncements(opts: {
  school: { id: string; code: string };
  userId: string;
  role: SchoolRole;
  modules: Record<ModuleKey, boolean>;
}): Promise<DashboardAnnouncement[]> {
  const { school, userId, role, modules } = opts;
  const now = new Date();
  const pdb = platformDb();
  const info = await pdb.school.findUnique({ where: { id: school.id }, select: { provinceCode: true, educationAreaId: true, affiliation: true } });
  if (!info) return [];

  const anyOf = <T,>(field: string, value: T | null): Prisma.AnnouncementWhereInput =>
    ({ OR: [{ [field]: { isEmpty: true } }, ...(value !== null ? [{ [field]: { has: value } }] : [])] }) as Prisma.AnnouncementWhereInput;

  const [rows, dismissed] = await Promise.all([
    pdb.announcement.findMany({
      where: {
        published: true,
        ...(role !== "SCHOOL_ADMIN" && { audience: "MEMBERS" }),
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
          anyOf("provinceCodes", info.provinceCode),
          anyOf("areaIds", info.educationAreaId),
          anyOf("affiliations", info.affiliation),
        ],
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      take: 20,
    }),
    tenantDb(school.id).announcementEvent.findMany({ where: { userId, kind: "DISMISS" }, select: { announcementId: true } }),
  ]);
  const hidden = new Set(dismissed.map((d) => d.announcementId));

  return rows
    .filter((a) => !(a.dismissible && hidden.has(a.id)))
    .filter((a) => !isModule(a.missingModule) || !modules[a.missingModule])
    .slice(0, MAX_ON_DASHBOARD)
    .map((a) => {
      const link = resolveLink(a.link, school.code, role === "SCHOOL_ADMIN");
      return {
        id: a.id,
        title: a.title,
        body: a.body,
        image: a.imageKey ? platformMediaUrl(a.imageKey) : null,
        buttonText: link ? a.buttonText || "ดูรายละเอียด" : null,
        href: link?.href ?? null,
        external: link?.external ?? false,
        dismissible: a.dismissible,
      };
    });
}
