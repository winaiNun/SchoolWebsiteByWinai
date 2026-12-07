import { Suspense } from "react";
import { requireSuperAdmin } from "@/core/auth/session";
import { AppShell, type ShellNavGroup } from "@/components/backoffice/app-shell";
import { AppIcon } from "@/components/icons/registry";

const THEME_TEXTS = { title: "โหมดการแสดงผล", light: "โหมดสว่าง", dark: "โหมดมืด", system: "ตามการตั้งค่าเครื่อง" };

const GROUPS: ShellNavGroup[] = [
  {
    key: "main",
    label: "",
    items: [
      { href: "/admin", label: "ภาพรวม", icon: "dashboard" },
      { href: "/admin/schools", label: "โรงเรียน / เว็บไซต์ทั้งหมด", icon: "school" },
      { href: "/admin/plans", label: "แพ็กเกจและสิทธิ์", icon: "award" },
    ],
  },
  {
    key: "comms",
    label: "บริการและสื่อสาร",
    items: [
      { href: "/admin/news", label: "ข่าวประชาสัมพันธ์กลาง", icon: "news" },
      { href: "/admin/media-library", label: "คลังสื่อส่วนกลาง", icon: "library" },
      { href: "/admin/e-services", label: "บริการ E-Service กลาง", icon: "modules" },
      { href: "/admin/slideshows", label: "แบนเนอร์สไลด์กลาง", icon: "film" },
      { href: "/admin/blocks", label: "บล็อกตกแต่งกลาง", icon: "sparkles" },
      { href: "/admin/announcements", label: "ประกาศถึงโรงเรียน", icon: "announcement" },
    ],
  },
  {
    key: "data",
    label: "ข้อมูลกลาง",
    items: [
      { href: "/admin/education-areas", label: "เขตพื้นที่การศึกษา", icon: "map" },
      { href: "/admin/icons", label: "คลังไอคอน", icon: "sparkles" },
    ],
  },
  {
    key: "system",
    label: "ระบบ",
    items: [
      { href: "/admin/audit", label: "บันทึกการใช้งาน", icon: "checklist" },
      { href: "/admin/system", label: "สถานะระบบ", icon: "stats" },
    ],
  },
];

export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div className="min-h-dvh flex-1 bg-zinc-50 dark:bg-zinc-950" aria-busy />}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}

async function Frame({ children }: { children: React.ReactNode }) {
  const session = await requireSuperAdmin();
  return (
    <AppShell
      brand={{
        name: "แพลตฟอร์มเว็บโรงเรียน",
        subtitle: "แอดมินใหญ่",
        href: "/admin",
        logo: (
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white">
            <AppIcon name="building" className="h-5 w-5" />
          </span>
        ),
      }}
      groups={GROUPS}
      user={{ name: session.user.name, detail: "แอดมินใหญ่ของแพลตฟอร์ม" }}
      search={{ url: "/admin/search", placeholder: "ค้นหาเมนู โรงเรียน (ชื่อหรือรหัส) ประกาศ…" }}
      signOutRedirect="/admin/login"
      themeTexts={THEME_TEXTS}
    >
      {children}
    </AppShell>
  );
}
