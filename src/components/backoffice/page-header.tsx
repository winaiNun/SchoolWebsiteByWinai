import { BackLink } from "@/components/back-link";

/**
 * Standard back-office page heading: optional back link, title, one-line description and
 * actions (stack under the title on phones, sit on the right from `sm`).
 */
export function PageHeader({ title, badge, description, actions, back, children }: { title: React.ReactNode; badge?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <div className="mb-6 [.flex-col>&]:mb-1">
      {back && (
        <BackLink href={back.href} className="mb-4">
          {back.label}
        </BackLink>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {badge}
          </div>
          {description && <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
