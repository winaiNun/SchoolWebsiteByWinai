import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { tenantDb } from "@/core/tenant/db";
import { mediaUrl } from "@/core/site/urls";
import { ROLE_LABEL } from "@/core/auth/roles";
import { moduleManageNav, NAV_GROUPS, resolveModules, type NavGroupKey } from "@/core/site/modules";
import { approvalInbox } from "@/core/approvals";
import { getAcademicAccess, canManageAcademic } from "@/core/academic/access";
import { getPendingDistrictShareCount, tenantPathSegment } from "@/core/district";
import { SchoolLogo } from "@/components/school-logo";
import { ViewSiteLink } from "@/components/view-site-link";
import { AppShell, type ShellNavGroup } from "@/components/backoffice/app-shell";
import type { IconName } from "@/components/icons/registry";
import { ReadOnlyGuard } from "@/components/backoffice/read-only-guard";
import { stopViewAs } from "@/core/auth/view-as-actions";
import { AppIcon } from "@/components/icons/registry";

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
  const { session, school, membership, viewAs } = await requireSchoolMember(schoolCode);
  const site = await getSite(schoolCode);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const isStaff = membership.role !== "STUDENT";
  const isDistrict = school.siteType === "EDUCATION_AREA";
  const isSchool = school.siteType === "SCHOOL";
  const isOrg = school.siteType === "ORGANIZATION";
  const isPersonal = school.siteType === "PERSONAL";
  const siteSeg = tenantPathSegment(school);
  if (membership.role === "STUDENT") redirect(`/${siteSeg}/student`);
  const base = `/${siteSeg}/manage`;
  const modules = site?.modules ?? resolveModules([]);
  const [inbox, staffProfile, pendingDistrictNews, pendingFaqs, academicAccess] = await Promise.all([
    isStaff && !isPersonal ? approvalInbox({ schoolId: school.id, code: siteSeg, userId: session.user.id, role: membership.role, modules }) : Promise.resolve(null),
    tenantDb(school.id).staff.findUnique({ where: { userId: session.user.id }, select: { photoKey: true, position: true } }),
    isDistrict && isAdmin ? getPendingDistrictShareCount(school.id) : Promise.resolve(0),
    isStaff ? tenantDb(school.id).schoolFaq.count({ where: { status: "PENDING" } }) : Promise.resolve(0),
    isSchool && isStaff ? getAcademicAccess(school.id) : Promise.resolve(null),
  ]);
  const hasAcademicPerm = canManageAcademic(membership);
  const avatarUrl = staffProfile?.photoKey ? mediaUrl(school.code, staffProfile.photoKey) : session.user.image ?? null;

  const siteSubtitle = isDistrict
    ? "หลังบ้านเขตพื้นที่การศึกษา"
    : isOrg
      ? "หลังบ้านองค์กร / หน่วยงาน"
      : isPersonal
        ? "หลังบ้านพอร์ตโฟลิโอส่วนตัว"
        : "หลังบ้านโรงเรียน";

  const adaptNavLabel = (path: string, fallback: string): string => {
    if (isDistrict) {
      if (path === "/news") return "ข่าวประชาสัมพันธ์เขตฯ";
      if (path === "/orders") return "คำสั่ง / ประกาศเขตฯ";
      if (path === "/staff") return "ทำเนียบบุคลากรเขตฯ";
      if (path === "/hub") return "ศูนย์ข้อมูล / ITA เขตฯ";
    } else if (isOrg) {
      if (path === "/news") return "ข่าวและกิจกรรมองค์กร";
      if (path === "/orders") return "ประกาศ / ระเบียบองค์กร";
      if (path === "/media-library") return "คลังเอกสาร / ความรู้";
      if (path === "/hub") return "ศูนย์ข้อมูล / โครงการ";
      if (path === "/staff") return "คณะกรรมการ / ทีมงาน";
      if (path === "/e-services") return "บริการออนไลน์ (E-Service)";
    } else if (isPersonal) {
      if (path === "/news") return "บทความ / ผลงานเด่น";
      if (path === "/gallery") return "อัลบั้มภาพผลงาน";
      if (path === "/media-library") return "คลังสื่อนวัตกรรม";
      if (path === "/hub") return "แฟ้มสะสมงาน (วPA / รางวัล)";
      if (path === "/orders") return "เกียรติบัตร / คำสั่งแต่งตั้ง";
      if (path === "/e-services") return "ลิงก์โซเชียล / ช่องทางด่วน";
    }
    return fallback;
  };

  const items: Item[] = [
    { href: base, label: "ภาพรวม", icon: "dashboard", group: "main", on: true },
    { href: `${base}/district-schools`, label: "โรงเรียนในสังกัด", icon: "globe", group: "main", on: isDistrict && isAdmin },
    { href: `${base}/district-news`, label: "ข่าวจากโรงเรียน", icon: "news", group: "main", on: isDistrict && isAdmin, badge: pendingDistrictNews || undefined },
    { href: `${base}/approvals`, label: "งานรออนุมัติ", icon: "approved", group: "main", on: isStaff && !isPersonal, badge: inbox?.total },
    ...moduleManageNav(modules, membership.role)
      .filter((n) => {
        if (!isSchool && (n.group === "academic" || n.group === "registry" || n.group === "affairs")) return false;
        if (isPersonal && n.group === "people") return false;
        if (n.path === "/orders") return isAdmin || membership.delegatedModules.includes("orders");
        if (n.path === "/e-services") return isAdmin || membership.delegatedModules.includes("eServices");
        if (n.path === "/academic") return hasAcademicPerm && Boolean(academicAccess?.any);
        if (n.path === "/academic/curriculum") return hasAcademicPerm && Boolean(academicAccess?.curriculum);
        if (n.path === "/academic/timetable") return hasAcademicPerm && Boolean(academicAccess?.timetable);
        if (n.path === "/academic/gradebook")
          return (
            Boolean(academicAccess?.registry || academicAccess?.attendance || academicAccess?.grading) &&
            (hasAcademicPerm || isStaff)
          );
        if (n.path === "/academic/measurement") return hasAcademicPerm && Boolean(academicAccess?.grading || academicAccess?.any);
        return true;
      })
      .map((n) => ({
        href: `${base}${n.path}`,
        label: !hasAcademicPerm && n.path === "/academic/gradebook" ? "เช็คชื่อ · ปพ.5" : adaptNavLabel(n.path, n.label),
        icon: n.icon,
        group: n.group,
        on: true,
      })),
    { href: `${base}/menu`, label: "เมนูเว็บไซต์", icon: "menu", group: "website", on: isAdmin },
    { href: `${base}/slideshows`, label: "แบนเนอร์สไลด์", icon: "film", group: "website", on: isAdmin },
    { href: `${base}/blocks`, label: "บล็อกตกแต่งหน้าเว็บ", icon: "sparkles", group: "website", on: isAdmin || membership.delegatedModules.includes("blocks") },
    { href: `${base}/popups`, label: "ป๊อปอัปต้อนรับ", icon: "announcement", group: "content", on: isAdmin },
    { href: `${base}/faq`, label: "ถาม-ตอบ (Q&A)", icon: "chat", group: "content", on: isStaff, badge: pendingFaqs || undefined },
    { href: `${base}/labels`, label: "ข้อความและสีหัวข้อ", icon: "tag", group: "website", on: isAdmin },
    { href: `${base}/settings`, label: "ตั้งค่าเว็บไซต์", icon: "settings", group: "website", on: isAdmin },
    { href: `${base}/users`, label: "ผู้ใช้", icon: "staff", group: "system", on: isAdmin },
    { href: `${base}/modules`, label: "ระบบย่อย", icon: "modules", group: "system", on: isAdmin },
    { href: `${base}/files`, label: "ไฟล์และพื้นที่", icon: "folder", group: "system", on: isAdmin },
  ];
  // section names for sites that are not schools (เขต / องค์กร / ส่วนตัว)
  const groupLabel = (g: NavGroupKey): string => {
    if (isSchool) return NAV_GROUPS[g].label;
    if (g === "people") return isDistrict ? "บุคลากร" : "ทีมงาน";
    if (g === "general") return isDistrict ? "บริหารทั่วไป / ITA" : "เอกสารและบริการ";
    if (g === "content") return isPersonal ? "ผลงานและบทความ" : NAV_GROUPS[g].label;
    return NAV_GROUPS[g].label;
  };
  const groups: ShellNavGroup[] = (Object.keys(NAV_GROUPS) as NavGroupKey[])
    .map((g) => ({ key: g, label: groupLabel(g), title: isSchool ? NAV_GROUPS[g].full : undefined, icon: NAV_GROUPS[g].icon, tone: NAV_GROUPS[g].tone, items: items.filter((i) => i.on && i.group === g).map(({ href, label, icon, badge }) => ({ href, label, icon, badge })) }))
    .filter((g) => g.items.length > 0);

  return (
    <AppShell
      brand={{ name: school.name, subtitle: siteSubtitle, href: base, logo: site ? <SchoolLogo site={site} className="h-9 w-9 text-base" /> : null }}
      groups={groups}
      user={{
        name: session.user.name,
        detail: viewAs ? "แอดมินใหญ่ (ดูอย่างเดียว)" : staffProfile?.position || ROLE_LABEL[membership.role],
        avatarUrl,
      }}
      menuLinks={[{ href: `/${siteSeg}`, label: isDistrict ? "ดูเว็บไซต์เขตพื้นที่" : "ดูเว็บไซต์โรงเรียน", icon: "globe", external: true }]}
      inbox={inbox ? { href: `${base}/approvals`, count: inbox.total, label: "งานรออนุมัติ" } : undefined}
      search={{ url: `${base}/search`, placeholder: isAdmin ? "ค้นหาเมนู ข่าว อัลบั้ม บุคลากร…" : "ค้นหาเมนู ข่าว อัลบั้ม…" }}
      topAction={
        <ViewSiteLink href={`/${siteSeg}`} compact>
          ดูเว็บไซต์
        </ViewSiteLink>
      }
      signOutRedirect={viewAs ? "/admin/login" : `/${siteSeg}/login`}
      notice={
        viewAs && (
          <div className="sticky top-16 z-30 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 sm:px-6 lg:px-8 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <ReadOnlyGuard />
            <AppIcon name="eye" className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1">
              <b>กำลังดูในฐานะโรงเรียน (อ่านอย่างเดียว)</b> · บันทึกหรือแก้ไขไม่ได้ · การเข้าดูถูกบันทึกในประวัติการใช้งานของโรงเรียน
            </span>
            <form action={stopViewAs} data-view-as-allow>
              <button className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-sm font-semibold text-white hover:bg-amber-700">
                <AppIcon name="logout" className="h-4 w-4" /> ออกจากโหมดนี้
              </button>
            </form>
          </div>
        )
      }
      themeTexts={THEME_TEXTS}
    >
      {children}
    </AppShell>
  );
}
