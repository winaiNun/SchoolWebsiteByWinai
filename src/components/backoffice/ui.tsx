import Link from "next/link";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { card, TONE_SOFT, type Tone } from "./styles";

/** Surface with an optional header row (title, description, actions). */
export function Card({
  title,
  description,
  actions,
  icon,
  children,
  className = "",
  bodyClassName = "p-5",
  id,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  icon?: IconName;
  children?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`${card} overflow-hidden ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center gap-3 border-b border-zinc-100 px-5 py-4 dark:border-zinc-800">
          {icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              <AppIcon name={icon} className="h-[18px] w-[18px]" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            {title && <h2 className="font-semibold leading-snug">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      {children !== undefined && <div className={bodyClassName}>{children}</div>}
    </section>
  );
}

export function Badge({ tone = "gray", children, className = "" }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE_SOFT[tone]} ${className}`}>{children}</span>;
}

export function StatCard({ label, value, icon, tone = "blue", href, note, alert }: { label: string; value: React.ReactNode; icon: IconName; tone?: Tone; href?: string; note?: string; alert?: boolean }) {
  const inner = (
    <>
      <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${TONE_SOFT[tone]}`}>
        <AppIcon name={icon} className="h-5 w-5" />
        {alert && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full bg-amber-500 ring-2 ring-white dark:ring-zinc-900" />}
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-bold leading-tight tabular-nums">{value}</span>
        <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{label}</span>
        {note && <span className="block truncate text-[11px] text-zinc-400">{note}</span>}
      </span>
    </>
  );
  const cls = `${card} flex items-center gap-3 p-4 ${alert ? "border-amber-300 dark:border-amber-700" : ""}`;
  return href ? (
    <Link href={href} className={`${cls} transition hover:-translate-y-0.5 hover:shadow-md`}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function EmptyState({ icon = "folder", title, description, action }: { icon?: IconName; title: string; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
        <AppIcon name={icon} className="h-6 w-6" />
      </span>
      <p className="font-semibold">{title}</p>
      {description && <p className="max-w-md text-sm text-zinc-500 dark:text-zinc-400">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

const ALERT: Record<"success" | "info" | "warning" | "error", { cls: string; icon: IconName }> = {
  success: { cls: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200", icon: "check" },
  info: { cls: "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-500/10 dark:text-blue-200", icon: "bell" },
  warning: { cls: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-500/10 dark:text-amber-200", icon: "alert" },
  error: { cls: "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-500/10 dark:text-red-200", icon: "alert" },
};

/** Inline message (saved, warning, error) with an icon. */
export function Alert({ tone = "info", children, className = "" }: { tone?: keyof typeof ALERT; children: React.ReactNode; className?: string }) {
  const a = ALERT[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${a.cls} ${className}`}>
      <AppIcon name={a.icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Label + control + hint, stacked. */
export function Field({ label, hint, children, className = "" }: { label: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{label}</span>
      {children}
      {hint && <span className="text-xs text-zinc-500 dark:text-zinc-400">{hint}</span>}
    </label>
  );
}
