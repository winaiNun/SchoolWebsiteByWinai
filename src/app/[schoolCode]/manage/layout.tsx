import { Suspense } from "react";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { ROLE_LABEL } from "@/core/auth/roles";
import { moduleManageNav, NAV_GROUPS, resolveModules, type NavGroupKey } from "@/core/site/modules";
import { approvalInbox } from "@/core/approvals";
import { SchoolLogo } from "@/components/school-logo";
import { ViewSiteLink } from "@/components/view-site-link";
import { AppShell, type ShellNavGroup } from "@/components/backoffice/app-shell";
import type { IconName } from "@/components/icons/registry";

const THEME_TEXTS = { title: "โหมดการแสดงผล", light: "โหมดสว่าง", dark: "โหมดมืด", system: "ตามการตั้งค่าเครื่อง" };

export default function ManageLayout({ children, params }: LayoutProps<"/[schoolCode]/manage">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <ManageFrame params={params}>{children}</ManageFrame>
    </Suspense>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh flex-1 bg-zinc-50 dark:bg-zinc-950" aria-busy>
      <div className="hidden w-64 shrink-0 border-r border-zinc-200 bg-white lg:block dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="flex-1">
        <div className="h-16 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        <div className="mx-auto max-w-6xl space-y-4 p-8">
          <div className="h-8 w-48 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-32 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}

type Item = { href: string; label: string; icon: IconName; group: NavGroupKey; on: boolean; badge?: number };

async function ManageFrame({ children, params }: { children: React.ReactNode; params: LayoutProps<"/[schoolCode]/manage">["params"] }) {
  const { schoolCode } = await params;
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  const site = await getSite(schoolCode);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const isStaff = membership.role !== "STUDENT";
  const base = `/${school.code}/manage`;
  const modules = site?.modules ?? resolveModules([]);
  const inbox = isStaff ? await approvalInbox({ schoolId: school.id, code: school.code, userId: session.user.id, role: membership.role, modules }) : null;

  const items: Item[] = [
    { href: base, label: "ภาพรวม", icon: "dashboard", group: "main", on: true },
    { href: `${base}/approvals`, label: "งานรออนุมัติ", icon: "approved", group: "main", on: isStaff, badge: inbox?.total },
    ...moduleManageNav(modules, membership.role).map((n) => ({ href: `${base}${n.path}`, label: n.label, icon: n.icon, group: n.group, on: true })),
    { href: `${base}/slideshows`, label: "แบนเนอร์สไลด์", icon: "film", group: "website", on: isAdmin },
    { href: `${base}/labels`, label: "ข้อความและสีหัวข้อ", icon: "tag", group: "website", on: isAdmin },
    { href: `${base}/settings`, label: "ตั้งค่าเว็บไซต์", icon: "settings", group: "website", on: isAdmin },
    { href: `${base}/users`, label: "ผู้ใช้", icon: "staff", group: "system", on: isAdmin },
    { href: `${base}/modules`, label: "ระบบย่อย", icon: "modules", group: "system", on: isAdmin },
    { href: `${base}/files`, label: "ไฟล์และพื้นที่", icon: "folder", group: "system", on: isAdmin },
  ];
  const groups: ShellNavGroup[] = (Object.keys(NAV_GROUPS) as NavGroupKey[])
    .map((g) => ({ key: g, label: NAV_GROUPS[g], items: items.filter((i) => i.on && i.group === g).map(({ href, label, icon, badge }) => ({ href, label, icon, badge })) }))
    .filter((g) => g.items.length > 0);

  return (
    <AppShell
      brand={{ name: school.name, subtitle: "หลังบ้านโรงเรียน", href: base, logo: site ? <SchoolLogo site={site} className="h-9 w-9 text-base" /> : null }}
      groups={groups}
      user={{ name: session.user.name, detail: ROLE_LABEL[membership.role] }}
      menuLinks={[{ href: `/${school.code}`, label: "ดูเว็บไซต์โรงเรียน", icon: "globe", external: true }]}
      inbox={inbox ? { href: `${base}/approvals`, count: inbox.total, label: "งานรออนุมัติ" } : undefined}
      topAction={
        <ViewSiteLink href={`/${school.code}`} compact>
          ดูเว็บไซต์
        </ViewSiteLink>
      }
      signOutRedirect={`/${school.code}/login`}
      themeTexts={THEME_TEXTS}
    >
      {children}
    </AppShell>
  );
}
