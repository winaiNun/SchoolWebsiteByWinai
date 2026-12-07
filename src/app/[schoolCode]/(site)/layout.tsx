import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite, type Site } from "@/core/site/data";
import { contrastText } from "@/core/site/themes";
import { mediaUrl } from "@/core/site/urls";
import { SchoolLogo } from "@/components/school-logo";
import { EServicePopupSlot } from "@/components/e-service-sections";
import { FitText } from "@/components/fit-text";
import { FacebookIcon } from "@/components/icons/brand-icons";
import { PwaSupport } from "@/components/pwa-support";
import { label, themeTexts } from "@/core/site/label";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteNav } from "@/components/site-nav";
import { siteMenu } from "@/core/site/menu-server";
import type { NavLink } from "@/core/site/menu";
import { devQuickLoginEnabled } from "@/core/auth/dev";
import { AppIcon } from "@/components/icons/registry";
import { bgClasses, bgIsDark } from "@/core/site/sections";
import { getSiteVisitorStats } from "@/core/stats/visits";
import { VisitorStatsFooter } from "@/components/visitor-stats-footer";
import { formatOrderDate } from "@/core/orders/meta";
import { ScrollProgress } from "@/components/scroll-progress";
import { MourningOverlay } from "@/components/mourning-overlay";
import { getPublicPopups } from "@/core/popups/data";
import { WelcomePopupModal } from "@/components/welcome-popup-modal";

type Params = LayoutProps<"/[schoolCode]">["params"];

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site) return {};
  const name = site.school.name;
  return {
    title: { default: name, template: `%s | ${name}` },
    description: site.settings.motto ?? label(site, "nav.description"),
    manifest: site.modules.pwa ? `/${schoolCode}/manifest.webmanifest` : undefined,
    icons: { icon: `/${schoolCode}/app-icon/192`, apple: `/${schoolCode}/app-icon/180` },
    appleWebApp: site.modules.pwa ? { capable: true, title: site.settings.appShortName ?? name } : undefined,
  };
}

export default function SiteLayout({ children, params }: LayoutProps<"/[schoolCode]">) {
  return (
    <Suspense fallback={<div className="flex-1" />}>
      <SiteFrame params={params}>{children}</SiteFrame>
    </Suspense>
  );
}

async function SiteFrame({ children, params }: { children: React.ReactNode; params: Params }) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site) notFound();
  const { school, settings } = site;
  const brandFg = contrastText(settings.primaryColor);
  // Header picture mode falls back to logo + name when no picture was uploaded
  const headerImage = settings.layout.headerBrand === "image" && settings.headerImageKey ? mediaUrl(school.code, settings.headerImageKey) : null;
  const headerImageDark = headerImage && settings.headerImageDarkKey ? mediaUrl(school.code, settings.headerImageDarkKey) : null;
  // menu bar: chosen background, or the theme's own (classic = brand colour)
  const headerBg = settings.layout.headerBg;
  const headerDark = headerBg ? bgIsDark(headerBg) : settings.theme === "classic";
  const headerCls = headerBg ? `has-bg ${bgClasses(headerBg)}` : settings.theme === "classic" ? "is-brand" : "";
  const megaBg = settings.layout.megaBg;
  const mega = megaBg ? { className: bgClasses(megaBg), image: megaBg.imageKey ? mediaUrl(school.code, megaBg.imageKey) : null } : undefined;

  const [menu, popups] = await Promise.all([
    siteMenu(site),
    school.status === "SUSPENDED" ? Promise.resolve([]) : getPublicPopups(school.id, school.code, school.parentSiteId),
  ]);

  const secondaryColor = settings.layout.secondaryColor;
  const siteVars: Record<string, string> = {
    "--brand": settings.primaryColor,
    "--brand-fg": brandFg,
    ...(secondaryColor ? { "--brand-2": secondaryColor } : {}),
  };

  return (
    <div
      className={`site theme-${settings.theme} font-${settings.font} width-${settings.layout.width} ${secondaryColor ? "has-brand-grad" : ""} flex flex-1 flex-col`}
      style={siteVars as React.CSSProperties}
    >
      {/* React hoists this into <head>; a DB-driven generateViewport would block streaming */}
      <meta name="theme-color" content={settings.primaryColor} />
      <ScrollProgress options={settings.layout.scrollProgress} backToTopLabel={label(site, "common.backToTop")} />
      <MourningOverlay
        schoolMourning={settings.layout.mourning}
        parentMourning={settings.parentMourning}
        ribbonLabel={label(site, "common.mourningRibbon")}
      />

      <TopBar site={site} />
      <header className={`site-header sticky top-0 z-40 ${headerCls}`}>
        {headerBg?.imageKey && (
          // eslint-disable-next-line @next/next/no-img-element -- decorative background, our media
          <img src={mediaUrl(school.code, headerBg.imageKey)} alt="" aria-hidden className="sec-bg-img" />
        )}
        <div className="mx-auto flex w-full max-w-[var(--site-max)] items-center gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
          <Link href={`/${school.code}`} className="flex min-w-0 flex-1 items-center gap-3">
            {headerImage ? (
              // One picture instead of logo + name + motto (header only; the alt text carries the name)
              <span className="flex h-11 min-w-0 flex-1 items-center sm:h-14">
                {/* eslint-disable-next-line @next/next/no-img-element -- our resized media */}
                <img src={headerImage} alt={school.name} className={`h-full w-auto max-w-full object-contain object-left ${headerImageDark ? "header-img-light" : ""}`} />
                {headerImageDark && (
                  // eslint-disable-next-line @next/next/no-img-element -- our resized media
                  <img src={headerImageDark} alt={school.name} className="header-img-dark h-full w-auto max-w-full object-contain object-left" />
                )}
              </span>
            ) : (
              <>
                <SchoolLogo site={site} className="h-11 w-11 text-lg sm:h-14 sm:w-14 sm:text-xl" onBrand={headerDark} />
                <span className="min-w-0 flex-1">
                  <FitText className="text-base font-bold sm:text-xl" min={12}>
                    {school.name}
                  </FitText>
                  {settings.motto && <span className="-mt-0.5 block truncate pb-0.5 text-xs leading-normal opacity-75 sm:text-sm">{settings.motto}</span>}
                </span>
              </>
            )}
          </Link>
          <SiteNav entries={menu.entries} homeHref={`/${school.code}`} loginHref={`/${school.code}/login`} loginLabel={label(site, "nav.staffLogin")} theme={settings.theme} onDark={headerDark} megaBg={mega} themeTexts={themeTexts(site)} />
        </div>
      </header>

      {school.status === "SUSPENDED" ? (
        <main className="mx-auto w-full max-w-[var(--site-max)] flex-1 px-4 py-8">
          <p className="card p-4">เว็บไซต์นี้ปิดให้บริการชั่วคราว</p>
        </main>
      ) : (
        <main className="site-main mx-auto w-full max-w-[var(--site-max)] flex-1 px-4 pb-6 sm:px-6 sm:pb-8">{children}</main>
      )}

      <SiteFooter site={site} nav={menu.footer} />
      <EServicePopupSlot site={site} />
      {popups.length > 0 && (
        <WelcomePopupModal
          schoolCode={school.code}
          items={popups}
          texts={{
            close: label(site, "popup.close"),
            hideToday: label(site, "popup.hideToday"),
            districtBadge: label(site, "popup.districtBadge"),
            openLink: label(site, "popup.openLink"),
            prev: label(site, "popup.prev"),
            next: label(site, "popup.next"),
          }}
        />
      )}
      {devQuickLoginEnabled() && (
        // TEMPORARY testing aid (src/core/auth/dev.ts): one click to the back office
        <Link
          href={`/${school.code}/manage`}
          className="fixed bottom-20 right-5 z-40 flex items-center gap-1.5 rounded-full bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white shadow-lg hover:bg-amber-800"
        >
          <AppIcon name="settings" className="h-4 w-4" /> ทดสอบ: เข้าหลังบ้าน
        </Link>
      )}
    </div>
  );
}

/** Thin bar above the header (desktop): quick contacts + staff login. */
function TopBar({ site }: { site: Site }) {
  const { school, settings } = site;
  return (
    <div className="site-topbar hidden text-[0.8125rem] md:block">
      <div className="mx-auto flex w-full max-w-[var(--site-max)] items-center gap-5 px-4 py-1.5">
        {settings.phone && (
          <a href={`tel:${settings.phone}`} className="inline-flex items-center gap-1.5 hover:underline">
            <AppIcon name="phone" className="h-3.5 w-3.5" /> {settings.phone}
          </a>
        )}
        {settings.email && (
          <a href={`mailto:${settings.email}`} className="inline-flex items-center gap-1.5 hover:underline">
            <AppIcon name="mail" className="h-3.5 w-3.5" /> {settings.email}
          </a>
        )}
        <span className="flex-1" />
        {settings.facebookUrl && (
          <a href={settings.facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="opacity-90 hover:opacity-100">
            <FacebookIcon className="h-4 w-4" />
          </a>
        )}
        <ThemeToggle texts={themeTexts(site)} tone="onDark" />
        <Link href={`/${school.code}/login`} className="inline-flex items-center gap-1.5 hover:underline">
          <AppIcon name="login" className="h-3.5 w-3.5" /> {label(site, "footer.login")}
        </Link>
      </div>
    </div>
  );
}

async function SiteFooter({ site, nav }: { site: Site; nav: NavLink[] }) {
  const { school, settings, modules } = site;
  const links = settings.footerLinks;
  const year = new Date().getFullYear() + 543;
  const linkCls = "inline-flex items-center gap-2 opacity-80 transition-opacity hover:opacity-100 hover:underline";
  const vs = settings.layout.visitorStats;
  const visitCounts = vs.enabled ? await getSiteVisitorStats(school.id, vs.startDate, vs.baseCount) : null;
  const statsWidget =
    vs.enabled && visitCounts ? (
      <VisitorStatsFooter
        schoolCode={school.code}
        style={vs.style}
        position={vs.position}
        counts={visitCounts}
        texts={{
          title: label(site, "footer.stats.title"),
          today: label(site, "footer.stats.today"),
          month: label(site, "footer.stats.month"),
          total: label(site, "footer.stats.total"),
          since: label(site, "footer.stats.since", { date: formatOrderDate(vs.startDate, false) }),
        }}
      />
    ) : null;

  return (
    <footer className="site-footer mt-16">
      {statsWidget && vs.position === "top" && (
        <div className="mx-auto w-full max-w-[var(--site-max)] px-4 pt-8 sm:px-6">{statsWidget}</div>
      )}
      <div className={`mx-auto grid w-full max-w-[var(--site-max)] gap-10 px-4 py-12 sm:grid-cols-2 ${links.length ? "lg:grid-cols-[1.4fr_1fr_0.8fr_1fr]" : "lg:grid-cols-[1.6fr_1fr_0.8fr]"}`}>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <SchoolLogo site={site} className="h-14 w-14 text-xl" onBrand />
            <p className="text-lg font-bold leading-snug">{school.name}</p>
          </div>
          {settings.motto && <p className="text-sm opacity-80">“{settings.motto}”</p>}
          {settings.address && <p className="max-w-sm text-sm leading-relaxed opacity-70">{settings.address}</p>}
        </div>

        <div className="flex flex-col gap-2.5 text-sm">
          <p className="site-footer-title">{label(site, "footer.contactTitle")}</p>
          {settings.phone && (
            <a href={`tel:${settings.phone}`} className={linkCls}>
              <AppIcon name="phone" className="h-4 w-4" /> {label(site, "footer.phone", { phone: settings.phone })}
            </a>
          )}
          {settings.email && (
            <a href={`mailto:${settings.email}`} className={`${linkCls} break-all`}>
              <AppIcon name="mail" className="h-4 w-4 shrink-0" /> {settings.email}
            </a>
          )}
          {settings.facebookUrl && (
            <a href={settings.facebookUrl} target="_blank" rel="noopener noreferrer" className={linkCls}>
              <FacebookIcon className="h-4 w-4" /> Facebook
            </a>
          )}
          {settings.mapUrl && (
            <a href={settings.mapUrl} target="_blank" rel="noopener noreferrer" className={linkCls}>
              <AppIcon name="map" className="h-4 w-4" /> {label(site, "footer.map")}
            </a>
          )}
        </div>

        <nav className="flex flex-col gap-2.5 text-sm" aria-label={label(site, "footer.menuTitle")}>
          <p className="site-footer-title">{label(site, "footer.menuTitle")}</p>
          {nav.map((n) =>
            n.external || n.newTab ? (
              <a key={n.id} href={n.href} target={n.newTab ? "_blank" : undefined} rel="noopener noreferrer" className={linkCls}>
                {n.label}
              </a>
            ) : (
              <Link key={n.id} href={n.href} className={linkCls}>
                {n.label}
              </Link>
            ),
          )}
        </nav>

        {links.length > 0 && (
          <div className="flex flex-col gap-2.5 text-sm">
            <p className="site-footer-title">{label(site, "footer.linksTitle")}</p>
            {links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className={linkCls}>
                <AppIcon name="external" className="h-3.5 w-3.5 shrink-0" /> {l.label}
              </a>
            ))}
          </div>
        )}
      </div>
      {statsWidget && vs.position === "middle" && (
        <div className="mx-auto w-full max-w-[var(--site-max)] px-4 pb-8 sm:px-6">{statsWidget}</div>
      )}
      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-[var(--site-max)] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs">
          <p className="opacity-70">{label(site, "footer.copyright", { year })}</p>
          {statsWidget && vs.position === "bottom" && statsWidget}
          <div className="flex items-center gap-4">
            {modules.pwa && <PwaSupport schoolCode={school.code} label={label(site, "pwa.install")} iosHint={label(site, "pwa.iosHint")} />}
            <Link href={`/${school.code}/login`} className="opacity-70 hover:underline hover:opacity-100">
              {label(site, "footer.login")}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
