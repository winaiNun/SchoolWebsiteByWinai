import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { contrastText } from "@/core/site/themes";
import { formatThaiDate } from "@/core/thai-date";
import { STATUS_LABEL } from "@/core/site/post-status";
import { ROLE_LABEL } from "@/core/auth/roles";
import { SchoolLogo } from "@/components/school-logo";
import { mediaUrl } from "@/core/site/urls";
import { AppIcon } from "@/components/icons/registry";
import { AnnouncementCards } from "@/components/announcement-cards";
import { getDashboardAnnouncements } from "@/core/announcements/service";
import { MODULES, MODULE_KEYS } from "@/core/site/modules";
import { approvalInbox } from "@/core/approvals";
import { dashboardContributions, type DashAction, type DashStat } from "@/core/modules/dashboard";
import { StatCard } from "@/components/backoffice/ui";

const fmt = new Intl.NumberFormat("th-TH");

export default function ManageHome({ params }: PageProps<"/[schoolCode]/manage">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard params={params} />
    </Suspense>
  );
}

async function Dashboard({ params }: { params: PageProps<"/[schoolCode]/manage">["params"] }) {
  const { schoolCode } = await params;
  const { school, membership, session } = await requireSchoolMember(schoolCode);
  const site = await getSite(schoolCode);
  if (!site) notFound();
  const tdb = tenantDb(school.id);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const canWrite = membership.role !== "STUDENT";
  const mine = isAdmin ? {} : { authorId: session.user.id };
  const base = `/${school.code}/manage`;

  const ctx = {
    schoolId: school.id,
    code: school.code,
    userId: session.user.id,
    role: membership.role,
    modules: site.modules,
  };
  const showNews = canWrite && site.modules.news;
  const [cards, members, recent, popular, announcements, inbox, staffProfile] = await Promise.all([
    dashboardContributions(ctx),
    isAdmin ? tdb.membership.count() : Promise.resolve(null),
    showNews
      ? tdb.post.findMany({
          where: mine,
          orderBy: { updatedAt: "desc" },
          take: 6,
          select: {
            id: true,
            title: true,
            status: true,
            updatedAt: true,
            viewCount: true,
            externalUrl: true,
          },
        })
      : Promise.resolve([]),
    showNews
      ? tdb.post.findMany({
          where: { ...mine, status: "PUBLISHED", viewCount: { gt: 0 } },
          orderBy: { viewCount: "desc" },
          take: 3,
          select: { id: true, title: true, viewCount: true },
        })
      : Promise.resolve([]),
    getDashboardAnnouncements({
      school,
      userId: session.user.id,
      role: membership.role,
      modules: site.modules,
    }),
    approvalInbox(ctx),
    tdb.staff.findUnique({ where: { userId: session.user.id }, select: { photoKey: true, position: true } }),
  ]);
  const avatarUrl = staffProfile?.photoKey ? mediaUrl(school.code, staffProfile.photoKey) : session.user.image ?? null;
  // No announcement → suggest modules this school hasn't switched on (admins only)
  const offModules = isAdmin && announcements.length === 0 ? MODULE_KEYS.filter((k) => !site.modules[k]) : [];

  const stats: DashStat[] = [
    ...cards.stats,
    ...(members !== null
      ? [
          {
            label: "ผู้ใช้ในโรงเรียน",
            value: members,
            href: `${base}/users`,
            icon: "staff",
            tone: "violet",
          } as DashStat,
        ]
      : []),
  ];

  const actions: DashAction[] = [
    ...cards.actions,
    ...(isAdmin
      ? ([
          { href: `${base}/settings`, label: "ตั้งค่าเว็บไซต์", icon: "settings" },
          { href: `${base}/labels`, label: "ข้อความและสีหัวข้อ", icon: "tag" },
          { href: `${base}/users`, label: "จัดการผู้ใช้", icon: "staff" },
        ] as DashAction[])
      : []),
    { href: `/${school.code}`, label: "ดูเว็บไซต์", icon: "external" },
  ];

  const brand = site.settings.primaryColor;
  const firstName = session.user.name.split(" ")[0];

  return (
    <div className="flex flex-col gap-6">
      {/* Welcome */}
      <section
        className="relative isolate overflow-hidden rounded-2xl p-5 shadow-sm sm:p-7"
        style={{
          background: `linear-gradient(135deg, ${brand}, color-mix(in srgb, ${brand} 70%, black))`,
          color: contrastText(brand),
        }}
      >
        <div aria-hidden className="absolute -right-10 -top-16 -z-10 h-56 w-56 rounded-full bg-white/10" />
        <div aria-hidden className="absolute -bottom-20 right-24 -z-10 h-40 w-40 rounded-full bg-white/5" />
        <div className="flex flex-wrap items-center gap-4">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- staff profile portrait
            <img
              src={avatarUrl}
              alt={session.user.name}
              className="h-16 w-16 rounded-full object-cover object-top shadow ring-2 ring-white/80"
            />
          ) : (
            <span className="rounded-full bg-white p-1 shadow">
              <SchoolLogo site={site} className="h-14 w-14 text-xl" />
            </span>
          )}
          <div className="min-w-[11rem] flex-1">
            <p className="text-sm opacity-80">{formatThaiDate(new Date())}</p>
            <h1 className="text-xl font-bold leading-tight sm:text-2xl">สวัสดี คุณ{firstName}</h1>
            <p className="text-sm opacity-85">
              {staffProfile?.position ? `${staffProfile.position} (${ROLE_LABEL[membership.role]})` : ROLE_LABEL[membership.role]} · {school.name}
            </p>
          </div>
          {canWrite && site.modules.news && (
            <Link
              href={`${base}/news/new`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-900 shadow transition-transform hover:-translate-y-0.5 sm:w-auto"
            >
              <AppIcon name="add" className="h-4 w-4" /> เขียนข่าวใหม่
            </Link>
          )}
        </div>
      </section>

      <AnnouncementCards items={announcements} schoolCode={school.code} />
      {offModules.length > 0 && (
        <Link
          href={`${base}/modules`}
          className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-950"
        >
          <AppIcon name="modules" className="h-5 w-5 shrink-0" />
          <span className="flex-1">
            ระบบที่ยังไม่ได้เปิด: <b>{offModules.map((k) => MODULES[k].label).join(" · ")}</b>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold">
            เปิดระบบ <AppIcon name="next" className="h-4 w-4" />
          </span>
        </Link>
      )}

      {/* Needs attention: everything waiting, from every module (approvals core) */}
      {inbox.total > 0 && (
        <Link
          href={`${base}/approvals`}
          className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-950"
        >
          <AppIcon name="alert" className="h-5 w-5 shrink-0" />
          <span className="flex-1">
            มีงานรออนุมัติ <b>{fmt.format(inbox.total)}</b> รายการ
            <span className="text-amber-800/80 dark:text-amber-300/80"> · {inbox.groups.map((g) => `${g.title} ${fmt.format(g.count)}`).join(" · ")}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold">
            ตรวจเลย <AppIcon name="next" className="h-4 w-4" />
          </span>
        </Link>
      )}

      {/* Stats */}
      {stats.length > 0 && (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {stats.map((s) => (
            <StatCard key={s.label} label={s.label} value={fmt.format(s.value)} icon={s.icon} tone={s.tone} href={s.href} note={s.note} alert={s.alert} />
          ))}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Recent posts */}
        {showNews ? (
          <section className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
              <h2 className="flex items-center gap-2 font-semibold">
                <AppIcon name="news" className="h-5 w-5 text-blue-700 dark:text-blue-400" /> {isAdmin ? "ข่าวล่าสุด" : "ข่าวของฉันล่าสุด"}
              </h2>
              <Link href={`${base}/news`} className="text-sm text-blue-700 hover:underline dark:text-blue-400">
                ดูทั้งหมด
              </Link>
            </div>
            {recent.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-zinc-500">
                <AppIcon name="news" className="h-8 w-8 opacity-40" />
                ยังไม่มีข่าว เริ่มเขียนข่าวแรกได้เลย
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {recent.map((p) => (
                  <li key={p.id}>
                    <Link href={`${base}/news/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate font-medium">{p.title}</span>
                          {p.externalUrl && <AppIcon name="external" className="h-3.5 w-3.5 shrink-0 text-zinc-400" />}
                        </span>
                        <span className="mt-0.5 flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                          <span>
                            แก้ไข{" "}
                            {formatThaiDate(p.updatedAt, {
                              short: true,
                              time: true,
                            })}
                          </span>
                          {p.status === "PUBLISHED" && (
                            <span className="inline-flex items-center gap-1">
                              <AppIcon name="eye" className="h-3.5 w-3.5" /> {fmt.format(p.viewCount)}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_LABEL[p.status].cls}`}>{STATUS_LABEL[p.status].text}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <div />
        )}

        <div className="flex flex-col gap-6">
          {/* Quick actions */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="mb-3 flex items-center gap-2 font-semibold">
              <AppIcon name="sparkles" className="h-5 w-5 text-violet-700 dark:text-violet-400" /> ทางลัด
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {actions.map((a) => (
                <Link
                  key={a.href + a.label}
                  href={a.href}
                  className="flex flex-col items-start gap-2 rounded-xl border border-zinc-200 p-3 text-sm font-medium transition hover:border-blue-300 hover:bg-blue-50 dark:border-zinc-800 dark:hover:border-blue-800 dark:hover:bg-blue-950/50"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                    <AppIcon name={a.icon} className="h-4 w-4" />
                  </span>
                  {a.label}
                </Link>
              ))}
            </div>
          </section>

          {/* Most read */}
          {popular.length > 0 && (
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="mb-3 flex items-center gap-2 font-semibold">
                <AppIcon name="trophy" className="h-5 w-5 text-amber-600 dark:text-amber-400" /> ข่าวยอดนิยม
              </h2>
              <ol className="flex flex-col gap-2.5">
                {popular.map((p, i) => (
                  <li key={p.id}>
                    <Link href={`${base}/news/${p.id}`} className="flex items-center gap-3 text-sm hover:underline">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          i === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                      >
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{p.title}</span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
                        <AppIcon name="eye" className="h-3.5 w-3.5" /> {fmt.format(p.viewCount)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-busy="true" aria-label="กำลังโหลด">
      <div className="h-32 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-20 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        ))}
      </div>
    </div>
  );
}
