import "server-only";
import { tenantDb, platformDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { mediaUrl } from "@/core/site/urls";
import {
  POPUP_ASPECT_RATIOS,
  POPUP_FREQUENCIES,
  POPUP_MEDIA_KINDS,
  type PopupAspectRatio,
  type PopupFrequency,
  type PopupMediaKind,
  type PublicPopupItem,
} from "./meta";

/**
 * Cached public welcome popups for a school (including active district-shared popups from parentSiteId).
 * Date filtering runs client-side in Bangkok time so cached HTML activates/expires right on schedule.
 */
export async function getPublicPopups(
  schoolId: string,
  schoolCode: string,
  parentSiteId: string | null,
): Promise<PublicPopupItem[]> {
  "use cache";
  cacheForSchool(schoolId);

  const ownRows = await tenantDb(schoolId).schoolPopup.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    take: 5,
  });

  let districtRows: (typeof ownRows[number] & { parentCode: string })[] = [];
  if (parentSiteId) {
    cacheForSchool(parentSiteId);
    const parent = await platformDb().school.findUnique({ where: { id: parentSiteId }, select: { code: true } });
    if (parent) {
      const shared = await tenantDb(parentSiteId).schoolPopup.findMany({
        where: { active: true, shareWithChildren: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        take: 3,
      });
      districtRows = shared.map((r) => ({ ...r, parentCode: parent.code }));
    }
  }

  const mapRow = (r: typeof ownRows[number], code: string, fromDistrict: boolean): PublicPopupItem => ({
    id: r.id,
    title: r.title,
    mediaKind: r.mediaKind in POPUP_MEDIA_KINDS ? (r.mediaKind as PopupMediaKind) : "IMAGE",
    imageUrl: r.imageKey ? mediaUrl(code, r.imageKey) : null,
    videoUrl: r.videoKey ? mediaUrl(code, r.videoKey) : null,
    youtubeUrl: r.youtubeUrl,
    aspectRatio: r.aspectRatio in POPUP_ASPECT_RATIOS ? (r.aspectRatio as PopupAspectRatio) : "4:5",
    linkUrl: r.linkUrl,
    linkLabel: r.linkLabel,
    frequency: r.frequency in POPUP_FREQUENCIES ? (r.frequency as PopupFrequency) : "daily",
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    fromDistrict,
  });

  return [
    ...ownRows.map((r) => mapRow(r, schoolCode, false)),
    ...districtRows.map((r) => mapRow(r, r.parentCode, true)),
  ].slice(0, 6);
}
