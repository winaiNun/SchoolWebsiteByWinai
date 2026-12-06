import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { mediaUrl } from "@/core/site/urls";
import { isIconName, type IconName } from "@/components/icons/registry";
import type { PublicEServiceItem } from "./meta";

/** Load enabled E-Services for a school (used by home section and floating App Launcher popup). */
export async function getSchoolEServices(schoolId: string, schoolCode: string): Promise<PublicEServiceItem[]> {
  const rows = await tenantDb(schoolId).schoolEService.findMany({
    where: { enabled: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    iconType: r.iconType === "IMAGE" && r.iconKey ? "IMAGE" : "ICON",
    iconName: (isIconName(r.iconName) ? r.iconName : "globe") as IconName,
    iconColor: r.iconColor || "#2563eb",
    iconUrl: r.iconKey
      ? r.iconIsPlatform
        ? `/platform-media/${r.iconKey}`
        : mediaUrl(schoolCode, r.iconKey)
      : null,
    url: r.url,
    accessMode: r.accessMode === "AUTH_REQUIRED" ? "AUTH_REQUIRED" : "PUBLIC",
    openNewTab: r.openNewTab,
    showOnHome: r.showOnHome,
    showInPopup: r.showInPopup,
  }));
}
