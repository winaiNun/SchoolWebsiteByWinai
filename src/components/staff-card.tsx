import { AppIcon } from "@/components/icons/registry";

export type StaffCardData = {
  name: string;
  initial: string;
  photo: string | null;
  title: string;
  sub?: string | null;
  badge?: string | null;
  phone?: string | null;
  email?: string | null;
};

/** Portrait card for the public directory (no hooks — usable from server and client components). */
export function StaffCard({ p, size = "md" }: { p: StaffCardData; size?: "md" | "lg" }) {
  return (
    <article className="card card-lift relative flex h-full flex-col items-center overflow-hidden p-4 text-center">
      <span aria-hidden className="absolute inset-x-0 top-0 h-16 bg-[color-mix(in_srgb,var(--brand)_14%,transparent)]" />
      {p.badge && (
        <span className="absolute right-2 top-2 z-10 rounded-full bg-[var(--brand)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-fg)]">{p.badge}</span>
      )}
      {p.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- our own resized media
        <img src={p.photo} alt="" loading="lazy" className={`relative aspect-[3/4] rounded-xl object-cover shadow-md ring-4 ring-[var(--surface)] ${size === "lg" ? "w-36" : "w-28"}`} />
      ) : (
        <span
          aria-hidden
          className={`relative flex aspect-[3/4] items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand)] to-[var(--brand-dark,var(--brand))] font-bold text-[var(--brand-fg)] shadow-md ring-4 ring-[var(--surface)] ${size === "lg" ? "w-36 text-5xl" : "w-28 text-4xl"}`}
        >
          {p.initial}
        </span>
      )}
      <h3 className={`mt-3 font-bold leading-snug ${size === "lg" ? "text-lg" : "text-base"}`}>{p.name}</h3>
      <p className="mt-0.5 text-sm font-medium text-[var(--brand-text,var(--brand))]">{p.title}</p>
      {p.sub && <p className="mt-0.5 text-xs opacity-70">{p.sub}</p>}
      {(p.phone || p.email) && (
        <div className="mt-2 flex flex-col items-center gap-0.5 text-xs opacity-80">
          {p.phone && (
            <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 hover:underline">
              <AppIcon name="phone" className="h-3.5 w-3.5" /> {p.phone}
            </a>
          )}
          {p.email && (
            <a href={`mailto:${p.email}`} className="inline-flex max-w-full items-center gap-1 truncate hover:underline">
              <AppIcon name="mail" className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{p.email}</span>
            </a>
          )}
        </div>
      )}
    </article>
  );
}
