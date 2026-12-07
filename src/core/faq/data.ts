import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import type { PublicFaqItem } from "./meta";

/**
 * Cached published FAQs for a school, including shared FAQs from parent district (if any).
 */
export async function getPublicFaqs(schoolId: string, parentSiteId: string | null): Promise<PublicFaqItem[]> {
  "use cache";
  cacheForSchool(schoolId);

  const ownRows = await tenantDb(schoolId).schoolFaq.findMany({
    where: { status: "PUBLISHED", answer: { not: null } },
    orderBy: [{ pinned: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  let districtRows: typeof ownRows = [];
  if (parentSiteId) {
    cacheForSchool(parentSiteId);
    districtRows = await tenantDb(parentSiteId).schoolFaq.findMany({
      where: { status: "PUBLISHED", shareWithChildren: true, answer: { not: null } },
      orderBy: [{ pinned: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
      take: 40,
    });
  }

  return [
    ...ownRows.map((r) => ({
      id: r.id,
      category: r.category,
      question: r.question,
      answer: r.answer ?? "",
      askedByName: r.askedByName,
      pinned: r.pinned,
      fromDistrict: false,
    })),
    ...districtRows.map((r) => ({
      id: r.id,
      category: r.category,
      question: r.question,
      answer: r.answer ?? "",
      askedByName: r.askedByName,
      pinned: r.pinned,
      fromDistrict: true,
    })),
  ];
}
