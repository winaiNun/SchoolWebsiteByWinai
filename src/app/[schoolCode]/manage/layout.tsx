import { Suspense } from "react";
import { ViewSiteLink } from "@/components/view-site-link";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { ManageNav } from "./manage-nav";
import { ROLE_LABEL } from "@/core/auth/roles";
import type { IconName } from "@/components/icons/registry";

const THEME_TEXTS = { title: "โหมดการแสดงผล", light: "โหมดสว่าง", dark: "โหมดมืด", system: "ตามการตั้งค่าเครื่อง" };

export default function ManageLayout({ children, params }: LayoutProps<"/[schoolCode]/manage">) {
  return (
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
      <ManageFrame params={params}>{children}</ManageFrame>
    </Suspense>
  );
}

async function ManageFrame({ children, params }: { children: React.ReactNode; params: LayoutProps<"/[schoolCode]/manage">["params"] }) {
  const { schoolCode } = await params;
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  const site = await getSite(schoolCode);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const base = `/${school.code}/manage`;

  const nav = [
    { href: base, label: "ภาพรวม", icon: "dashboard", on: true },
    { href: `${base}/news`, label: "ข่าว", icon: "news", on: membership.role !== "STUDENT" && !!site?.modules.news },
    { href: `${base}/gallery`, label: "แกลเลอรี", icon: "gallery", on: membership.role !== "STUDENT" && !!site?.modules.gallery },
    { href: `${base}/students`, label: "นักเรียน", icon: "student", on: membership.role !== "STUDENT" && !!site?.modules.students },
    { href: `${base}/staff`, label: "บุคลากร", icon: "directory", on: isAdmin && !!site?.modules.staff },
    { href: `${base}/settings`, label: "ตั้งค่าเว็บไซต์", icon: "settings", on: isAdmin },
    { href: `${base}/slideshows`, label: "แบนเนอร์สไลด์", icon: "film", on: isAdmin },
    { href: `${base}/labels`, label: "ข้อความและสีหัวข้อ", icon: "tag", on: isAdmin },
    { href: `${base}/modules`, label: "ระบบย่อย", icon: "modules", on: isAdmin },
    { href: `${base}/users`, label: "ผู้ใช้", icon: "staff", on: isAdmin },
  ].filter((n) => n.on) as { href: string; label: string; icon: IconName }[];

  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm text-zinc-500">หลังบ้าน · {school.name}</p>
            <p className="truncate font-semibold">
              {session.user.name} <span className="font-normal text-zinc-500">({ROLE_LABEL[membership.role]})</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ViewSiteLink href={`/${school.code}`} compact>
              ดูเว็บไซต์
            </ViewSiteLink>
            <span className="hidden sm:inline-flex">
              <ThemeToggle texts={THEME_TEXTS} />
            </span>
            <SignOutButton redirectTo={`/${school.code}/login`} />
          </div>
        </div>
        <nav className="mx-auto flex w-full max-w-5xl flex-wrap gap-1 px-2 pb-2 text-sm">
          <ManageNav items={nav} home={base} />
          {/* phones: the header row has no room, so the switch sits at the end of the menu */}
          <span className="ml-auto flex items-center sm:hidden">
            <ThemeToggle texts={THEME_TEXTS} />
          </span>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
