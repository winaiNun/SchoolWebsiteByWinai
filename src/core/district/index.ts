import "server-only";
import { platformDb } from "@/core/tenant/db";
import type { DistrictShareStatus } from "@/generated/prisma/client";

export type AffiliatedSchoolSummary = {
  id: string;
  code: string;
  slug: string | null;
  name: string;
  status: string;
  addressLine: string | null;
  postcode: string | null;
  logoKey: string | null;
  slogan: string | null;
  primaryColor: string;
  phone: string | null;
  publishedPostCount: number;
  staffCount: number;
  studentCount: number;
};

export type DistrictSharedPostItem = {
  id: string;
  title: string;
  body: string;
  coverKey: string | null;
  externalUrl: string | null;
  publishedAt: Date | null;
  districtShareStatus: DistrictShareStatus;
  districtSharedAt: Date | null;
  districtReviewedAt: Date | null;
  school: {
    id: string;
    code: string;
    slug: string | null;
    name: string;
    logoKey: string | null;
  };
};

/** Public URL segment for any tenant site (prefers human-friendly slug when set). */
export function tenantPathSegment(site: { code: string; slug: string | null }): string {
  return site.slug || site.code;
}

/** List all schools affiliated with an Education Area (DISTRICT) site. */
export async function getAffiliatedSchools(districtId: string): Promise<AffiliatedSchoolSummary[]> {
  const rows = await platformDb().school.findMany({
    where: { parentSiteId: districtId, status: { not: "SUSPENDED" } },
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      code: true,
      slug: true,
      name: true,
      status: true,
      addressLine: true,
      postcode: true,
      settings: { select: { logoKey: true, motto: true, primaryColor: true, phone: true } },
      _count: {
        select: {
          posts: { where: { status: "PUBLISHED" } },
          staff: { where: { status: "ACTIVE" } },
          students: true,
        },
      },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    slug: r.slug,
    name: r.name,
    status: r.status,
    addressLine: r.addressLine,
    postcode: r.postcode,
    logoKey: r.settings?.logoKey ?? null,
    slogan: r.settings?.motto ?? null,
    primaryColor: r.settings?.primaryColor ?? "#1d4ed8",
    phone: r.settings?.phone ?? null,
    publishedPostCount: r._count.posts,
    staffCount: r._count.staff,
    studentCount: r._count.students,
  }));
}

/** Count of PENDING school-shared posts waiting for this district's review. */
export async function getPendingDistrictShareCount(districtId: string): Promise<number> {
  return platformDb().post.count({
    where: {
      school: { parentSiteId: districtId },
      status: "PUBLISHED",
      districtShareStatus: "PENDING",
    },
  });
}

/** List news posts shared by affiliated schools to this district. */
export async function getDistrictSharedPosts(
  districtId: string,
  opts?: { status?: DistrictShareStatus | "ALL"; limit?: number },
): Promise<DistrictSharedPostItem[]> {
  const status = opts?.status ?? "APPROVED";
  const rows = await platformDb().post.findMany({
    where: {
      school: { parentSiteId: districtId },
      status: "PUBLISHED",
      districtShareStatus: status === "ALL" ? { not: "NONE" } : status,
    },
    orderBy: [{ districtSharedAt: "desc" }, { publishedAt: "desc" }],
    take: opts?.limit ?? 30,
    select: {
      id: true,
      title: true,
      body: true,
      coverKey: true,
      externalUrl: true,
      publishedAt: true,
      districtShareStatus: true,
      districtSharedAt: true,
      districtReviewedAt: true,
      school: {
        select: {
          id: true,
          code: true,
          slug: true,
          name: true,
          settings: { select: { logoKey: true } },
        },
      },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    body: r.body,
    coverKey: r.coverKey,
    externalUrl: r.externalUrl,
    publishedAt: r.publishedAt,
    districtShareStatus: r.districtShareStatus,
    districtSharedAt: r.districtSharedAt,
    districtReviewedAt: r.districtReviewedAt,
    school: {
      id: r.school.id,
      code: r.school.code,
      slug: r.school.slug,
      name: r.school.name,
      logoKey: r.school.settings?.logoKey ?? null,
    },
  }));
}

/** Approve or reject a post shared by an affiliated school (verifies parentSiteId ownership). */
export async function reviewDistrictSharedPost(
  districtId: string,
  postId: string,
  decision: "APPROVED" | "REJECTED",
  reviewerUserId: string,
): Promise<{ ok: boolean; schoolCode?: string; error?: string }> {
  const db = platformDb();
  const post = await db.post.findFirst({
    where: { id: postId, school: { parentSiteId: districtId } },
    select: { id: true, school: { select: { code: true } } },
  });
  if (!post) return { ok: false, error: "ไม่พบข่าวที่ส่งมาจากโรงเรียนในสังกัด" };

  await db.post.update({
    where: { id: post.id },
    data: {
      districtShareStatus: decision,
      districtReviewedAt: new Date(),
      districtReviewedById: reviewerUserId,
    },
  });
  return { ok: true, schoolCode: post.school.code };
}

/** Fetch parent Education Area info for a school (null if not linked to a district site). */
export async function getParentDistrict(parentSiteId: string | null | undefined) {
  if (!parentSiteId) return null;
  return platformDb().school.findUnique({
    where: { id: parentSiteId },
    select: { id: true, code: true, slug: true, name: true, siteType: true },
  });
}
