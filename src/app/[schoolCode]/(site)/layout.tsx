import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite, type Site } from "@/core/site/data";
import { contrastText, initialOf } from "@/core/site/themes";
import { mediaUrl } from "@/core/site/urls";
import { PwaSupport } from "@/components/pwa-support";
import { label } from "@/core/site/label";
import { SiteNav, type NavItem } from "@/components/site-nav";
import { devQuickLoginEnabled } from "@/core/auth/dev";
import { AppIcon } from "@/components/icons/registry";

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
  const { school, settings, modules } = site;
  const brandFg = contrastText(settings.primaryColor);

  const nav = [
    { href: `/${school.code}`, label: label(site, "nav.home"), icon: "home", on: true },
    { href: `/${school.code}/news`, label: label(site, "nav.news"), icon: "news", on: modules.news },
    { href: `/${school.code}/gallery`, label: label(site, "nav.gallery"), icon: "gallery", on: modules.gallery },
    { href: `/${school.code}/about`, label: label(site, "nav.about"), icon: "about", on: modules.about },
    { href: `/${school.code}/contact`, label: label(site, "nav.contact"), icon: "phone", on: modules.contact },
  ]
    .filter((n) => n.on)
    .map(({ href, label, icon }) => ({ href, label, icon }) as NavItem);

  return (
    <div
      className={`site theme-${settings.theme} font-${settings.font} flex flex-1 flex-col`}
      style={{ "--brand": settings.primaryColor, "--brand-fg": brandFg } as React.CSSProperties}
    >
      {/* React hoists this into <head>; a DB-driven generateViewport would block streaming */}
      <meta name="theme-color" content={settings.primaryColor} />
      <header
        className={`sticky top-0 z-40 ${
          settings.theme === "classic"
            ? "bg-[var(--brand)] text-[var(--brand-fg)] shadow-md"
            : "border-b-4 border-[var(--brand)] bg-[var(--surface)]/95 backdrop-blur"
        }`}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-2.5">
          <Logo site={site} />
          <Link href={`/${school.code}`} className="min-w-0 flex-1">
            <span className="block truncate text-base font-bold leading-tight sm:text-xl">{school.name}</span>
            {settings.motto && <span className="block truncate text-xs opacity-80 sm:text-sm">{settings.motto}</span>}
          </Link>
          <SiteNav items={nav} homeHref={`/${school.code}`} loginHref={`/${school.code}/login`} loginLabel={label(site, "nav.staffLogin")} theme={settings.theme} />
        </div>
      </header>

      {school.status === "SUSPENDED" ? (
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
          <p className="card p-4">เว็บไซต์นี้ปิดให้บริการชั่วคราว</p>
        </main>
      ) : (
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      )}

      <footer className="mt-8 border-t border-black/10 dark:border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="opacity-80">
            <p className="font-medium">{school.name}</p>
            {settings.address && <p>{settings.address}</p>}
            {settings.phone && <p>{label(site, "footer.phone", { phone: settings.phone })}</p>}
          </div>
          <div className="flex items-center gap-3">
            {modules.pwa && <PwaSupport schoolCode={school.code} label={label(site, "pwa.install")} iosHint={label(site, "pwa.iosHint")} />}
            <Link href={`/${school.code}/login`} className="opacity-70 hover:underline">
              {label(site, "footer.login")}
            </Link>
          </div>
        </div>
      </footer>
      {devQuickLoginEnabled() && (
        // TEMPORARY testing aid (src/core/auth/dev.ts): one click to the back office
        <Link
          href={`/${school.code}/manage`}
          className="fixed bottom-4 right-4 z-50 flex items-center gap-1.5 rounded-full bg-amber-500 px-4 py-2 text-sm font-semibold text-white shadow-lg hover:bg-amber-600"
        >
          <AppIcon name="settings" className="h-4 w-4" /> ทดสอบ: เข้าหลังบ้าน
        </Link>
      )}
    </div>
  );
}

function Logo({ site }: { site: Site }) {
  const { school, settings } = site;
  if (settings.logoKey) {
    // eslint-disable-next-line @next/next/no-img-element -- served by our media route, already resized
    return <img src={mediaUrl(school.code, settings.logoKey)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 object-contain" />;
  }
  return (
    <span
      aria-hidden
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--brand-fg)] text-lg font-bold text-[var(--brand)]"
      style={settings.theme === "classic" ? undefined : { background: settings.primaryColor, color: contrastText(settings.primaryColor) }}
    >
      {initialOf(school.name)}
    </span>
  );
}
