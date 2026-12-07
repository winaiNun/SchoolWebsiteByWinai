import "server-only";
import { cache } from "react";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { getSchoolByCode } from "@/core/tenant/school";
import { resolveModules } from "./modules";
import { normalizePageSections } from "./sections";
import { isTheme, HEX_COLOR } from "./themes";
import { DEFAULT_FONT, isFont } from "./fonts-meta";
import { normalizeLayout } from "./layout";
import { normalizeLabels } from "./labels";
import { normalizeFooterLinks } from "./footer-links";
import { normalizeMenu } from "./menu";
import { isIconName } from "@/components/icons/registry";
import { isEServiceHomeMode, isEServiceStyle } from "@/core/e-services/meta";

/** Everything the public site and PWA need for one school (cached per school, see core/tenant/cache). */
export const getSite = cache(async (code: string) => {
  const school = await getSchoolByCode(code);
  if (!school) return null;
  return loadSite(school);
});

async function loadSite(school: {
  id: string;
  code: string;
  slug: string | null;
  siteType: "SCHOOL" | "EDUCATION_AREA" | "ORGANIZATION" | "PERSONAL";
  parentSiteId: string | null;
  name: string;
  status: "ACTIVE" | "GRACE" | "SUSPENDED";
}) {
  "use cache";
  cacheForSchool(school.id);
  const tdb = tenantDb(school.id);
  const [settings, moduleRows, parentSettings] = await Promise.all([
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id } }),
    tdb.schoolModule.findMany(),
    school.parentSiteId
      ? (() => {
          cacheForSchool(school.parentSiteId);
          return tenantDb(school.parentSiteId).schoolSettings.findUnique({
            where: { schoolId: school.parentSiteId },
            select: { layout: true },
          });
        })()
      : Promise.resolve(null),
  ]);
  const parentMourning = parentSettings ? normalizeLayout(parentSettings.layout).mourning : undefined;
  return {
    school,
    settings: {
      theme: settings && isTheme(settings.theme) ? settings.theme : ("classic" as const),
      font: settings && isFont(settings.font) ? settings.font : DEFAULT_FONT,
      primaryColor: settings && HEX_COLOR.test(settings.primaryColor) ? settings.primaryColor : "#1d4ed8",
      motto: settings?.motto ?? null,
      ordersThaiNumerals: settings?.ordersThaiNumerals ?? true,
      eServiceStyle: isEServiceStyle(settings?.eServiceStyle) ? settings.eServiceStyle : ("glass" as const),
      eServiceHomeMode: isEServiceHomeMode(settings?.eServiceHomeMode) ? settings.eServiceHomeMode : ("compact" as const),
      about: settings?.about ?? null,
      address: settings?.address ?? null,
      phone: settings?.phone ?? null,
      email: settings?.email ?? null,
      facebookUrl: settings?.facebookUrl ?? null,
      mapUrl: settings?.mapUrl ?? null,
      logoKey: settings?.logoKey ?? null,
      heroImageKey: settings?.heroImageKey ?? null,
      heroVideoKey: settings?.heroVideoKey ?? null,
      headerImageKey: settings?.headerImageKey ?? null,
      headerImageDarkKey: settings?.headerImageDarkKey ?? null,
      footerLinks: normalizeFooterLinks(settings?.footerLinks),
      navMenu: normalizeMenu(settings?.navMenu, school.code),
      appShortName: settings?.appShortName ?? null,
      pageSections: normalizePageSections(settings?.pageSections, settings?.homeSections),
      layout: normalizeLayout(settings?.layout),
      parentMourning: parentMourning?.applyToChildren ? parentMourning : undefined,
      labels: normalizeLabels(settings?.labels, isIconName),
    },
    modules: resolveModules(moduleRows),
  };
}

export type Site = NonNullable<Awaited<ReturnType<typeof getSite>>>;
