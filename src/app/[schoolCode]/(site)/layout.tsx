import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite, type Site } from "@/core/site/data";
import { contrastText, initialOf } from "@/core/site/themes";
import { mediaUrl } from "@/core/site/urls";
import { PwaSupport } from "@/components/pwa-support";

type Params = LayoutProps<"/[schoolCode]">["params"];

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site) return {};
  const name = site.school.name;
  return {
    title: { default: name, template: `%s | ${name}` },
    description: site.settings.motto ?? `เว็บไซต์${name}`,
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
    { href: `/${school.code}`, label: "หน้าแรก", on: true },
    { href: `/${school.code}/news`, label: "ข่าวสาร", on: modules.news },
    { href: `/${school.code}/about`, label: "เกี่ยวกับเรา", on: modules.about },
    { href: `/${school.code}/contact`, label: "ติดต่อ", on: modules.contact },
  ].filter((n) => n.on);

  return (
    <div
      className={`site theme-${settings.theme} flex flex-1 flex-col`}
      style={{ "--brand": settings.primaryColor, "--brand-fg": brandFg } as React.CSSProperties}
    >
      {/* React hoists this into <head>; a DB-driven generateViewport would block streaming */}
      <meta name="theme-color" content={settings.primaryColor} />
      <header
        className={
          settings.theme === "classic"
            ? "bg-[var(--brand)] text-[var(--brand-fg)]"
            : "border-b-4 border-[var(--brand)] bg-[var(--surface)]"
        }
      >
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-3">
          <Logo site={site} />
          <div className="min-w-0">
            <Link href={`/${school.code}`} className="block truncate text-lg font-bold leading-tight sm:text-xl">
              {school.name}
            </Link>
            {settings.motto && <p className="truncate text-sm opacity-80">{settings.motto}</p>}
          </div>
        </div>
        <nav className="mx-auto flex w-full max-w-5xl gap-1 overflow-x-auto px-2 pb-2 text-sm">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="shrink-0 rounded px-3 py-1.5 hover:bg-black/10 dark:hover:bg-white/10">
              {n.label}
            </Link>
          ))}
        </nav>
      </header>

      {school.status === "SUSPENDED" ? (
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
          <p className="card p-4">เว็บไซต์นี้ปิดให้บริการชั่วคราว</p>
        </main>
      ) : (
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
      )}

      <footer className="mt-8 border-t border-black/10 dark:border-white/10">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="opacity-80">
            <p className="font-medium">{school.name}</p>
            {settings.address && <p>{settings.address}</p>}
            {settings.phone && <p>โทร {settings.phone}</p>}
          </div>
          <div className="flex items-center gap-3">
            {modules.pwa && <PwaSupport schoolCode={school.code} />}
            <Link href={`/${school.code}/login`} className="opacity-70 hover:underline">
              เข้าสู่ระบบ
            </Link>
          </div>
        </div>
      </footer>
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
