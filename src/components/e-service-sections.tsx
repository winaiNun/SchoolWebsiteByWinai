import type { Site } from "@/core/site/data";
import { label } from "@/core/site/label";
import { getSession } from "@/core/auth/session";
import { getSchoolEServices } from "@/core/e-services/public";
import { tenantPathSegment } from "@/core/district";
import { LabelHeading } from "@/components/label-heading";
import { EServiceFloatingLauncher, EServiceHomeGrid, type EServiceUITexts } from "@/components/e-service-launcher";

function uiTexts(site: Site): EServiceUITexts {
  return {
    title: label(site, "eServices.title"),
    button: label(site, "eServices.button"),
    searchPlaceholder: label(site, "eServices.searchPlaceholder"),
    allCategories: label(site, "eServices.allCategories"),
    authBadge: label(site, "eServices.authBadge"),
    empty: label(site, "eServices.empty"),
    close: label(site, "eServices.close"),
    openAll: label(site, "eServices.openAll"),
    collapse: label(site, "eServices.collapse"),
  };
}

/** Homepage E-Service App-Icon Grid section (`case "eServices"`). */
export async function EServiceHomeSection({ site }: { site: Site }) {
  if (!site.modules.eServices) return null;
  const [all, session] = await Promise.all([getSchoolEServices(site.school.id, site.school.code), getSession()]);
  const homeItems = all.filter((i) => i.showOnHome);
  if (homeItems.length === 0) return null;

  return (
    <section>
      <LabelHeading site={site} labelKey="eServices.title" className="mb-4" />
      <EServiceHomeGrid
        items={homeItems}
        schoolSeg={tenantPathSegment(site.school)}
        isSignedIn={Boolean(session)}
        iconStyle={site.settings.eServiceStyle}
        homeMode={site.settings.eServiceHomeMode}
        texts={uiTexts(site)}
      />
    </section>
  );
}

/** Floating bottom-right App Launcher button + popup modal mounted in `(site)/layout.tsx`. */
export async function EServicePopupSlot({ site }: { site: Site }) {
  if (!site.modules.eServices) return null;
  const [all, session] = await Promise.all([getSchoolEServices(site.school.id, site.school.code), getSession()]);
  const popupItems = all.filter((i) => i.showInPopup);
  if (popupItems.length === 0) return null;

  return (
    <EServiceFloatingLauncher
      items={popupItems}
      schoolSeg={tenantPathSegment(site.school)}
      isSignedIn={Boolean(session)}
      iconStyle={site.settings.eServiceStyle}
      texts={uiTexts(site)}
    />
  );
}
