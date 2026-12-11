import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { label } from "@/core/site/label";
import { contrastText, initialOf } from "@/core/site/themes";
import { mediaUrl } from "@/core/site/urls";
import { tenantPathSegment } from "@/core/district";
import { devQuickLoginEnabled } from "@/core/auth/dev";
import { LoginForm } from "@/components/login-form";
import { DevQuickLogin } from "@/components/dev-quick-login";
import { AppIcon } from "@/components/icons/registry";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

export default function SchoolLoginPage(props: PageProps<"/[schoolCode]/login">) {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <SchoolLogin {...props} />
    </Suspense>
  );
}

async function SchoolLogin({ params, searchParams }: PageProps<"/[schoolCode]/login">) {
  const { schoolCode } = await params;
  const { error } = await searchParams;
  const site = await getSite(schoolCode);
  if (!site) notFound();
  const { school, settings } = site;
  const brand = settings.primaryColor;
  const secondary = settings.layout.secondaryColor;
  const loginCfg = settings.layout.login;
  const loginBgKey =
    loginCfg.bgMode === "custom"
      ? loginCfg.imageKey ?? null
      : loginCfg.bgMode === "hero"
        ? settings.heroImageKey
        : null;
  const home = `/${tenantPathSegment(school)}`;
  const isDistrict = school.siteType === "EDUCATION_AREA";
  const isOrg = school.siteType === "ORGANIZATION";
  const isPersonal = school.siteType === "PERSONAL";
  const systemTitle = isDistrict
    ? "ระบบสารสนเทศเขตพื้นที่การศึกษา"
    : isOrg
      ? "ระบบจัดการเว็บไซต์องค์กร"
      : isPersonal
        ? "ระบบจัดการพอร์ตโฟลิโอส่วนตัว"
        : "ระบบสารสนเทศโรงเรียน";
  const audienceDesc = isDistrict
    ? `สำหรับผู้บริหารและเจ้าหน้าที่ของ${school.name}`
    : isOrg
      ? `สำหรับผู้ดูแลระบบและทีมงานของ${school.name}`
      : isPersonal
        ? `สำหรับเจ้าของเว็บไซต์ ${school.name}`
        : `สำหรับครู บุคลากร และนักเรียนของ${school.name}`;

  return (
    <main
      className={`site font-${settings.font} grid min-h-dvh flex-1 bg-zinc-50 lg:grid-cols-[1.05fr_1fr] dark:bg-zinc-950`}
      style={{ "--brand": brand, "--brand-fg": contrastText(brand) } as React.CSSProperties}
    >
      {/* Brand panel (top banner on phones, left half on desktop) */}
      <section
        className={`relative overflow-hidden px-6 py-8 lg:flex lg:flex-col lg:justify-between lg:p-12 ${
          loginBgKey ? "bg-zinc-900 text-white" : "bg-[var(--brand)] text-[var(--brand-fg)]"
        }`}
        style={
          !loginBgKey && secondary
            ? { background: `linear-gradient(135deg, ${brand}, ${secondary})` }
            : undefined
        }
      >
        {loginBgKey ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- tenant login background image */}
            <img
              src={mediaUrl(school.code, loginBgKey)}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            {loginCfg.overlay === "brand" && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `linear-gradient(150deg, color-mix(in srgb, ${brand} 78%, #000) 0%, color-mix(in srgb, ${brand} 45%, transparent) 55%, color-mix(in srgb, ${brand} 84%, #000) 100%)`,
                }}
              />
            )}
            {loginCfg.overlay === "dark" && (
              <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-black/35 to-black/75" />
            )}
            {loginCfg.overlay === "minimal" && (
              <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/65" />
            )}
          </>
        ) : (
          <>
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10" />
            <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-black/10" />
          </>
        )}
        <Link href={home} className="relative inline-flex w-fit items-center gap-1.5 self-start rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium backdrop-blur hover:bg-white/25">
          <AppIcon name="back" className="h-4 w-4" /> กลับหน้าหลัก
        </Link>
        <div className={`relative mt-6 flex items-center gap-4 lg:mt-0 lg:flex-col lg:items-start lg:gap-6 ${loginBgKey ? "drop-shadow-sm" : ""}`}>
          {settings.logoKey ? (
            // eslint-disable-next-line @next/next/no-img-element -- our own resized logo
            <img src={mediaUrl(school.code, settings.logoKey)} alt="" className="h-16 w-16 rounded-2xl bg-white/90 object-contain p-1.5 shadow-lg lg:h-24 lg:w-24" />
          ) : (
            <span aria-hidden className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--brand-fg)] text-3xl font-bold text-[var(--brand)] shadow-lg lg:h-24 lg:w-24 lg:text-5xl">
              {initialOf(school.name)}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm opacity-90">{systemTitle}</p>
            <h1 className="text-2xl font-bold leading-tight lg:text-4xl">{school.name}</h1>
            {settings.motto && <p className="mt-2 hidden text-base opacity-90 lg:block">“{settings.motto}”</p>}
          </div>
        </div>
        <ul className={`relative mt-10 hidden gap-3 text-sm opacity-90 lg:grid ${loginBgKey ? "drop-shadow-sm" : ""}`}>
          <li className="flex items-center gap-2"><AppIcon name="news" className="h-4 w-4" /> {isPersonal ? "เขียนบทความและเผยแพร่ผลงาน" : "เขียนและเผยแพร่ข่าวประชาสัมพันธ์"}</li>
          <li className="flex items-center gap-2"><AppIcon name="settings" className="h-4 w-4" /> ปรับแต่งหน้าตา ธีม และโมดูลได้เอง</li>
          <li className="flex items-center gap-2"><AppIcon name="transparency" className="h-4 w-4" /> ข้อมูลปลอดภัย แยกฐานข้อมูลเฉพาะหน่วยงาน</li>
        </ul>
      </section>

      {/* Form */}
      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-6">
            <span aria-hidden className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-[var(--brand-text,var(--brand))]">
              <AppIcon name="lock" className="h-6 w-6" />
            </span>
            <h2 className="text-2xl font-bold">เข้าสู่ระบบ</h2>
            <p className="mt-1 text-sm text-zinc-500">{audienceDesc}</p>
          </div>

          {error === "pending" && (
            <p className="mb-4 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              <AppIcon name="clock" className="mt-0.5 h-4 w-4 shrink-0" />
              บัญชีของคุณลงทะเบียนแล้ว กำลังรอแอดมินของโรงเรียนอนุมัติ
            </p>
          )}
          {error === "wrong-school" && (
            <p className="mb-4 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              <AppIcon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
              บัญชีที่เข้าสู่ระบบอยู่ไม่ได้เป็นสมาชิกของโรงเรียนนี้ กรุณาเข้าสู่ระบบด้วยบัญชีของโรงเรียนนี้
            </p>
          )}

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <LoginForm key={String(error ?? "")} mode="school" schoolCode={school.code} redirectTo={`${home}/manage`} />
          </div>

          {devQuickLoginEnabled() && (
            <div className="mt-4">
              <DevQuickLogin
                buttons={
                  school.siteType === "SCHOOL"
                    ? [
                        { label: "แอดมินโรงเรียน", target: { kind: "school", schoolCode: school.code, user: "admin" }, redirectTo: `${home}/manage` },
                        { label: "ครู (teacher1)", target: { kind: "school", schoolCode: school.code, user: "teacher1" }, redirectTo: `${home}/manage` },
                        { label: "นักเรียน (student1)", target: { kind: "school", schoolCode: school.code, user: "student1" }, redirectTo: `${home}/student` },
                      ]
                    : [
                        {
                          label: isDistrict ? "แอดมินเขตพื้นที่" : isOrg ? "แอดมินองค์กร" : "เจ้าของพอร์ตโฟลิโอ",
                          target: { kind: "school", schoolCode: school.code, user: "admin" },
                          redirectTo: `${home}/manage`,
                        },
                      ]
                }
              />
            </div>
          )}

          {site.modules.staff && (
            <Link href={`${home}/register`} className="mt-4 flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-zinc-300 px-3 py-2.5 text-sm font-medium text-[var(--brand-text,var(--brand))] hover:bg-white dark:border-zinc-700 dark:hover:bg-zinc-900">
              <AppIcon name="add" className="h-4 w-4" /> {label(site, "staff.register.link")}
            </Link>
          )}
          <p className="mt-6 text-center text-xs text-zinc-500">ลืมรหัสผ่าน? ติดต่อแอดมินของโรงเรียน</p>
          <Link href={home} className="mt-2 flex items-center justify-center gap-1.5 text-sm text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400">
            <AppIcon name="home" className="h-4 w-4" /> ไปที่เว็บไซต์โรงเรียน
          </Link>
        </div>
      </section>
    </main>
  );
}
