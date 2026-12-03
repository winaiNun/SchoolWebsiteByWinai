"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/icons/registry";
import { previousPath } from "@/components/nav-tracker";

/**
 * "Back to …" link used on every detail page (public site and back office).
 * If the visitor arrived from that same list (e.g. page 3 of the news, or a search),
 * it steps back in history so the list keeps its page, filters and scroll position;
 * otherwise it simply opens `href`.
 *
 * tone "site" follows the school's brand colour (needs the .site wrapper); "admin" is neutral blue.
 */
export function BackLink({ href, children, tone = "admin", className = "" }: { href: string; children: React.ReactNode; tone?: "site" | "admin"; className?: string }) {
  const router = useRouter();
  const cls =
    tone === "site"
      ? "border-[color-mix(in_srgb,var(--brand)_25%,transparent)] bg-[var(--surface)] text-[var(--brand-text,var(--brand))] hover:border-[var(--brand)]"
      : "border-zinc-200 bg-white text-zinc-700 hover:border-blue-300 hover:text-blue-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-blue-700 dark:hover:text-blue-400";
  const chip =
    tone === "site"
      ? "bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] group-hover:bg-[var(--brand)] group-hover:text-[var(--brand-fg)]"
      : "bg-zinc-100 text-zinc-600 group-hover:bg-blue-600 group-hover:text-white dark:bg-zinc-800 dark:text-zinc-300 dark:group-hover:bg-blue-500";

  return (
    <Link
      href={href}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new tab etc.
        if (previousPath() === new URL(href, location.href).pathname && history.length > 1) {
          e.preventDefault();
          router.back();
        }
      }}
      className={`group inline-flex w-fit items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-sm font-medium shadow-sm transition-all hover:shadow-md ${cls} ${className}`}
    >
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-200 group-hover:-translate-x-0.5 ${chip}`}>
        <AppIcon name="back" className="h-4 w-4" />
      </span>
      <span className="truncate">{children}</span>
    </Link>
  );
}
