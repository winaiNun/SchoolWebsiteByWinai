import { AppIcon } from "@/components/icons/registry";

/**
 * "View on the website" button for the back office — opens the public page in a new tab,
 * so the admin keeps their place. `compact` hides the text on phones (header).
 */
export function ViewSiteLink({ href, children, compact = false }: { href: string; children: React.ReactNode; compact?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      aria-label={typeof children === "string" ? `${children} (เปิดแท็บใหม่)` : undefined}
      className="group inline-flex w-fit items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 py-1 pl-1 pr-3 text-sm font-medium text-blue-800 transition-all hover:border-blue-400 hover:bg-blue-100 hover:shadow-sm dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:border-blue-700 dark:hover:bg-blue-950"
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm dark:bg-blue-500">
        <AppIcon name="globe" className="h-3.5 w-3.5" />
      </span>
      <span className={compact ? "hidden sm:inline" : ""}>{children}</span>
      <AppIcon name="external" className={`h-3.5 w-3.5 opacity-60 transition-transform group-hover:-translate-y-px group-hover:translate-x-px group-hover:opacity-100 ${compact ? "hidden sm:inline" : ""}`} />
    </a>
  );
}
