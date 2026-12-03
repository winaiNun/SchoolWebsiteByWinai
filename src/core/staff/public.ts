import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { LEADER_RANK, fullName, initialOfName, normalizeChart, type ChartRow, type LeadershipKey, type UnitKindKey, type UnitRoleKey } from "./meta";

export type PublicPerson = {
  id: string;
  name: string;
  initial: string;
  photoKey: string | null;
  position: string;
  standing: string | null;
  leadership: LeadershipKey;
  leaderTitle: string | null;
  major: string | null;
  education: string | null;
  /** only when the person allowed it */
  phone: string | null;
  email: string | null;
  units: { unitId: string; role: UnitRoleKey }[];
};
export type PublicUnit = { id: string; name: string; kind: UnitKindKey; description: string | null };
export type Directory = { people: PublicPerson[]; units: PublicUnit[]; chart: ChartRow[] };

/**
 * Public staff directory + org chart data (PLAN §20): active people the school chose to show,
 * ordered leaders first, then by sort order. Contact details only with the person's consent.
 * Cached per school; back-office staff actions call refreshSite.
 */
export async function getDirectory(schoolId: string): Promise<Directory> {
  "use cache";
  cacheForSchool(schoolId);
  const tdb = tenantDb(schoolId);
  const [staff, units, settings] = await Promise.all([
    tdb.staff.findMany({
      where: { status: "ACTIVE", showInDirectory: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { person: { select: { prefix: true, firstName: true, lastName: true } }, assignments: { select: { unitId: true, role: true } } },
    }),
    tdb.orgUnit.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, kind: true, description: true } }),
    tdb.schoolSettings.findUnique({ where: { schoolId }, select: { orgChart: true } }),
  ]);
  const people = staff
    .map((s) => ({
      id: s.id,
      name: fullName(s.person),
      initial: initialOfName(s.person),
      photoKey: s.photoKey,
      position: s.position,
      standing: s.standing,
      leadership: s.leadership,
      leaderTitle: s.leadershipTitle,
      major: s.major,
      education: s.education,
      phone: s.showContact ? s.phone : null,
      email: s.showContact ? s.email : null,
      units: s.assignments,
    }))
    .sort((a, b) => LEADER_RANK[a.leadership] - LEADER_RANK[b.leadership]); // stable: keeps sortOrder inside a tier
  return { people, units, chart: normalizeChart(settings?.orgChart) };
}
