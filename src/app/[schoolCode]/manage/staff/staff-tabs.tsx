import Link from "next/link";
import { AppIcon, type IconName } from "@/components/icons/registry";

const TABS: { path: string; label: string; icon: IconName }[] = [
  { path: "", label: "รายชื่อบุคลากร", icon: "staff" },
  { path: "/units", label: "กลุ่มและฝ่าย", icon: "grid" },
  { path: "/settings", label: "ลงทะเบียนและผังโครงสร้าง", icon: "directory" },
];

/** Header + section tabs shared by the staff back-office pages. */
export function StaffTabs({ schoolCode, current, pending = 0 }: { schoolCode: string; current: "" | "/units" | "/settings"; pending?: number }) {
  const base = `/${schoolCode}/manage/staff`;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">บุคลากร</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href={`/${schoolCode}/staff`} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
            <AppIcon name="external" className="h-4 w-4" /> ดูทำเนียบบนเว็บ
          </Link>
          <Link href={`/${schoolCode}/staff/structure`} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
            <AppIcon name="external" className="h-4 w-4" /> ดูโครงสร้างบนเว็บ
          </Link>
        </div>
      </div>
      <nav className="-mx-1 flex gap-1 overflow-x-auto border-b border-zinc-200 px-1 dark:border-zinc-800">
        {TABS.map((t) => {
          const on = t.path === current;
          return (
            <Link
              key={t.path}
              href={`${base}${t.path}`}
              aria-current={on ? "page" : undefined}
              className={`-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm ${on ? "border-blue-600 font-semibold text-blue-700 dark:border-blue-400 dark:text-blue-300" : "border-transparent text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"}`}
            >
              <AppIcon name={t.icon} className="h-4 w-4" />
              {t.label}
              {t.path === "" && pending > 0 && <span className="rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white">{pending}</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
