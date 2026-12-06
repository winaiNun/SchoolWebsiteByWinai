import "server-only";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { canAccessCentralMedia, getSchoolAccessContext } from "@/core/entitlements";
import { centralMediaUrl, type MediaKindKey } from "./meta";
import { mediaUrl } from "@/core/site/urls";

export type PublicMediaEntry = {
  id: string;
  itemId: string;
  source: "school" | "central";
  title: string;
  summary: string | null;
  kind: MediaKindKey;
  subjectGroup: string | null;
  gradeLevels: string[];
  tags: string[];
  coverUrl: string | null;
  url: string | null;
  authorName: string | null;
  pinned: boolean;
  viewCount: number;
  likeCount: number;
  createdAt: string;
};

/**
 * Unified public media library for a school: its own published PUBLIC items +
 * enabled central media picks that the school currently has entitlement to show.
 */
export async function getPublicMediaLibrary(schoolId: string, schoolCode: string): Promise<PublicMediaEntry[]> {
  "use cache";
  cacheForSchool(schoolId);
  const tdb = tenantDb(schoolId);

  const [access, ownItems, picks] = await Promise.all([
    getSchoolAccessContext(schoolId),
    tdb.schoolMediaItem.findMany({
      where: { published: true, visibility: "PUBLIC", approvalStatus: "APPROVED" },
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
    }),
    tdb.schoolCentralMediaPick.findMany({
      where: { enabled: true },
      orderBy: [{ pinned: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
      include: { centralMedia: true },
    }),
  ]);

  const creatorIds = Array.from(
    new Set(ownItems.map((m) => (!m.authorName ? m.createdByUserId : null)).filter((v): v is string => Boolean(v))),
  );
  const creators = creatorIds.length
    ? await platformDb().user.findMany({ where: { id: { in: creatorIds } }, select: { id: true, name: true } })
    : [];
  const creatorMap = new Map(creators.map((u) => [u.id, u.name]));

  const centralEntries: PublicMediaEntry[] = [];
  for (const p of picks) {
    const m = p.centralMedia;
    if (!m.published) continue;
    if (!canAccessCentralMedia(access, m)) continue;
    centralEntries.push({
      id: `central:${m.id}`,
      itemId: m.id,
      source: "central",
      title: p.customLabel || m.title,
      summary: m.summary,
      kind: m.kind,
      subjectGroup: m.subjectGroup,
      gradeLevels: m.gradeLevels,
      tags: m.tags,
      coverUrl: m.coverKey ? centralMediaUrl(m.coverKey) : null,
      url: m.externalUrl,
      authorName: null,
      pinned: p.pinned,
      viewCount: m.viewCount,
      likeCount: m.likeCount,
      createdAt: p.createdAt.toISOString(),
    });
  }

  const schoolEntries: PublicMediaEntry[] = ownItems.map((m) => ({
    id: `school:${m.id}`,
    itemId: m.id,
    source: "school",
    title: m.title,
    summary: m.summary,
    kind: m.kind,
    subjectGroup: m.subjectGroup,
    gradeLevels: m.gradeLevels,
    tags: m.tags,
    coverUrl: m.coverKey ? mediaUrl(schoolCode, m.coverKey) : null,
    url: m.externalUrl,
    authorName: m.authorName || (m.createdByUserId ? (creatorMap.get(m.createdByUserId) ?? null) : null),
    pinned: m.pinned,
    viewCount: m.viewCount,
    likeCount: m.likeCount,
    createdAt: m.createdAt.toISOString(),
  }));

  return [
    ...schoolEntries.filter((e) => e.pinned),
    ...centralEntries.filter((e) => e.pinned),
    ...schoolEntries.filter((e) => !e.pinned),
    ...centralEntries.filter((e) => !e.pinned),
  ];
}
