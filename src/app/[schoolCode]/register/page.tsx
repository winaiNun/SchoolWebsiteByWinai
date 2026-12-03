import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { label } from "@/core/site/label";
import { contrastText, initialOf } from "@/core/site/themes";
import { mediaUrl } from "@/core/site/urls";
import { tenantDb } from "@/core/tenant/db";
import { POSITION_SUGGESTIONS, PREFIX_SUGGESTIONS } from "@/core/staff/meta";
import { AppIcon } from "@/components/icons/registry";
import { RegisterForm } from "./register-form";

export async function generateMetadata({ params }: PageProps<"/[schoolCode]/register">): Promise<Metadata> {
  const site = await getSite((await params).schoolCode);
  return site ? { title: label(site, "staff.register.title"), robots: { index: false } } : {};
}

export default function RegisterPage(props: PageProps<"/[schoolCode]/register">) {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <Register {...props} />
    </Suspense>
  );
}

async function Register({ params }: PageProps<"/[schoolCode]/register">) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.staff) notFound();
  const { school, settings } = site;
  // the code itself never reaches the page — only whether registration is open
  const open = Boolean((await tenantDb(school.id).schoolSettings.findUnique({ where: { schoolId: school.id }, select: { staffJoinCode: true } }))?.staffJoinCode);

  return (
    <main
      className={`site font-${settings.font} flex min-h-dvh flex-1 flex-col items-center bg-zinc-50 px-4 py-8 sm:py-12 dark:bg-zinc-950`}
      style={{ "--brand": settings.primaryColor, "--brand-fg": contrastText(settings.primaryColor) } as React.CSSProperties}
    >
      <div className="w-full max-w-2xl">
        <Link href={`/${school.code}`} className="mb-6 inline-flex items-center gap-3">
          {settings.logoKey ? (
            // eslint-disable-next-line @next/next/no-img-element -- our own resized logo
            <img src={mediaUrl(school.code, settings.logoKey)} alt="" className="h-12 w-12 rounded-xl bg-white object-contain p-1 shadow" />
          ) : (
            <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--brand)] text-2xl font-bold text-[var(--brand-fg)]">
              {initialOf(school.name)}
            </span>
          )}
          <span className="text-lg font-bold">{school.name}</span>
        </Link>
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="h-1.5 bg-[var(--brand)]" aria-hidden />
          <div className="p-6 sm:p-8">
            <span aria-hidden className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-[var(--brand-text,var(--brand))]">
              <AppIcon name="staff" className="h-6 w-6" />
            </span>
            <h1 className="text-2xl font-bold">{label(site, "staff.register.title")}</h1>
            <p className="mb-6 mt-1 text-sm text-zinc-500 dark:text-zinc-400">{label(site, "staff.register.intro")}</p>
            {open ? (
              <RegisterForm
                schoolCode={school.code}
                prefixes={PREFIX_SUGGESTIONS}
                positions={POSITION_SUGGESTIONS}
                texts={{
                  code: label(site, "staff.register.code"),
                  codeHint: label(site, "staff.register.codeHint"),
                  prefix: label(site, "staff.register.prefix"),
                  firstName: label(site, "staff.register.firstName"),
                  lastName: label(site, "staff.register.lastName"),
                  position: label(site, "staff.register.position"),
                  username: label(site, "staff.register.username"),
                  usernameHint: label(site, "staff.register.usernameHint"),
                  password: label(site, "staff.register.password"),
                  phone: label(site, "staff.register.phone"),
                  email: label(site, "staff.register.email"),
                  consent: label(site, "staff.register.consent"),
                  submit: label(site, "staff.register.submit"),
                  toLogin: label(site, "staff.register.toLogin"),
                }}
              />
            ) : (
              <p className="flex gap-2 rounded-lg bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                <AppIcon name="lock" className="mt-0.5 h-4 w-4 shrink-0" /> {label(site, "staff.register.closed")}
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
