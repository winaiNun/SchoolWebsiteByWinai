import "server-only";
import { platformDb } from "@/core/tenant/db";
import { listProvinces } from "@/core/school-info/geo";
import { MODULES, MODULE_KEYS } from "@/core/site/modules";

/** Choices for the announcement form's target section. */
export async function loadTargetChoices() {
  const pdb = platformDb();
  const [provinces, counts, areas] = await Promise.all([
    listProvinces(),
    pdb.school.groupBy({ by: ["provinceCode"], _count: { _all: true } }),
    pdb.educationArea.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const n = (code: number) => counts.find((c) => c.provinceCode === code)?._count._all ?? 0;
  return {
    // provinces with schools first, then the rest (alphabetical inside each)
    provinces: provinces.map((p) => ({ code: p.code, name: p.name, schools: n(p.code) })).sort((a, b) => Number(b.schools > 0) - Number(a.schools > 0)),
    areas,
    modules: MODULE_KEYS.map((k) => ({ key: k, label: MODULES[k].label })),
  };
}
