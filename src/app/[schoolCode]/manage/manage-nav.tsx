"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppIcon, type IconName } from "@/components/icons/registry";

export type ManageNavItem = { href: string; label: string; icon: IconName };

/** Back-office menu; the current section is highlighted. */
export function ManageNav({ items, home }: { items: ManageNavItem[]; home: string }) {
  const pathname = usePathname();
  const active = (href: string) => (href === home ? pathname === home : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <>
      {items.map((n) => {
        const on = active(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={on ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
              on
                ? "bg-blue-50 font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            <AppIcon name={n.icon} className={`h-4 w-4 ${on ? "" : "opacity-70"}`} />
            {n.label}
          </Link>
        );
      })}
    </>
  );
}
