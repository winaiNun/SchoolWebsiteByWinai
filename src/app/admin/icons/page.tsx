import { Suspense } from "react";
import Link from "next/link";
import { requireSuperAdmin } from "@/core/auth/session";
import { AppIcon, ICON_GROUPS, ICONS, type IconGroup, type IconName } from "@/components/icons/registry";
import { FacebookIcon, LineIcon, YoutubeIcon } from "@/components/icons/brand-icons";
import { IconPicker } from "@/components/icons/icon-picker";

// Icon library reference: keys to use when building modules, menus and section headings
export default function IconsPage() {
  return (
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
      <Icons />
    </Suspense>
  );
}

async function Icons() {
  await requireSuperAdmin();
  const entries = Object.entries(ICONS) as [IconName, (typeof ICONS)[IconName]][];

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 p-6">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm text-blue-700 underline dark:text-blue-400">
        <AppIcon name="back" className="h-4 w-4" /> แอดมินใหญ่
      </Link>
      <h1 className="mt-2 text-2xl font-bold">คลังไอคอน</h1>
      <p className="mt-1 text-sm text-zinc-500">
        ไอคอนเส้นแบบคลีน (Lucide, ใบอนุญาต ISC) {entries.length} แบบ คัดสำหรับระบบโรงเรียน — ใช้ด้วย <code>{'<AppIcon name="key" />'}</code> หรือให้ผู้ใช้เลือกด้วย{" "}
        <code>{"<IconPicker />"}</code>
      </p>

      {(Object.keys(ICON_GROUPS) as IconGroup[]).map((g) => (
        <section key={g} className="mt-6">
          <h2 className="mb-2 font-semibold">{ICON_GROUPS[g]}</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {entries
              .filter(([, e]) => e.group === g)
              .map(([key, e]) => (
                <li key={key} className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <AppIcon name={key} className="h-6 w-6 shrink-0 text-blue-700 dark:text-blue-400" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{e.label}</span>
                    <code className="block truncate text-xs text-zinc-500 select-all">{key}</code>
                  </span>
                </li>
              ))}
          </ul>
        </section>
      ))}

      <section className="mt-8">
        <h2 className="mb-2 font-semibold">โลโก้แบรนด์ (วาดเอง — Lucide ไม่มี)</h2>
        <div className="flex gap-6 text-zinc-700 dark:text-zinc-300">
          <span className="flex items-center gap-2 text-sm"><FacebookIcon className="h-6 w-6 text-[#1877f2]" /> FacebookIcon</span>
          <span className="flex items-center gap-2 text-sm"><YoutubeIcon className="h-6 w-6 text-[#ff0000]" /> YoutubeIcon</span>
          <span className="flex items-center gap-2 text-sm"><LineIcon className="h-6 w-6 text-[#06c755]" /> LineIcon</span>
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-2 font-semibold">ตัวอย่างตัวเลือกไอคอน (IconPicker)</h2>
        <p className="mb-3 text-sm text-zinc-500">แบบที่แอดมินโรงเรียนจะใช้เลือกไอคอนให้เมนูหรือหัวข้อในอนาคต</p>
        <IconPicker value="news" />
      </section>
    </main>
  );
}
