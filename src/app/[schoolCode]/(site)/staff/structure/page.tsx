import { Fragment, Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite, type Site } from "@/core/site/data";
import { label } from "@/core/site/label";
import { mediaUrl } from "@/core/site/urls";
import { getDirectory, type PublicPerson, type PublicUnit } from "@/core/staff/public";
import { LEADERSHIP, type ChartTier, type UnitKindKey } from "@/core/staff/meta";
import { LabelHeading } from "@/components/label-heading";
import { BackLink } from "@/components/back-link";
import { AppIcon } from "@/components/icons/registry";

export async function generateMetadata({ params }: PageProps<"/[schoolCode]/staff/structure">): Promise<Metadata> {
  const site = await getSite((await params).schoolCode);
  return site ? { title: label(site, "staff.structureTitle") } : {};
}

export default function StructurePage(props: PageProps<"/[schoolCode]/staff/structure">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

type Slot = { key: string; person: PublicPerson | null; title: string; sub: string | null };

function tierLabel(site: Site, tier: ChartTier) {
  switch (tier) {
    case "director":
      return label(site, "staff.tier.director");
    case "deputy":
      return label(site, "staff.tier.deputy");
    case "assistant":
      return label(site, "staff.tier.assistant");
    case "adminHeads":
      return label(site, "staff.tier.adminHeads");
    case "subjectHeads":
      return label(site, "staff.tier.subjectHeads");
    case "supportHeads":
      return label(site, "staff.tier.supportHeads");
  }
}

const LEADER_TIER = { director: "DIRECTOR", deputy: "DEPUTY", assistant: "ASSISTANT" } as const;
const UNIT_TIER: Record<"adminHeads" | "subjectHeads" | "supportHeads", UnitKindKey[]> = { adminHeads: ["ADMIN"], subjectHeads: ["SUBJECT"], supportHeads: ["SUPPORT", "OTHER"] };

function slotsFor(tier: ChartTier, people: PublicPerson[], units: PublicUnit[]): Slot[] {
  if (tier === "director" || tier === "deputy" || tier === "assistant") {
    const lv = LEADER_TIER[tier];
    return people.filter((p) => p.leadership === lv).map((p) => ({ key: p.id, person: p, title: p.leaderTitle ?? LEADERSHIP[lv], sub: p.leaderTitle ? null : p.standing ? `${p.position} ${p.standing}` : null }));
  }
  return units
    .filter((u) => UNIT_TIER[tier].includes(u.kind))
    .map((u) => {
      const head = people.find((p) => p.units.some((a) => a.unitId === u.id && a.role === "HEAD")) ?? null;
      return { key: u.id, person: head, title: u.name, sub: null };
    });
}

function ChartCard({ slot, schoolCode, vacant, big }: { slot: Slot; schoolCode: string; vacant: string; big: boolean }) {
  const p = slot.person;
  return (
    <div className="card relative flex h-full flex-col items-center gap-2 overflow-hidden px-3 pb-3 pt-4 text-center">
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[var(--brand)]" />
      {p?.photoKey ? (
        // eslint-disable-next-line @next/next/no-img-element -- our own resized media
        <img src={mediaUrl(schoolCode, p.photoKey)} alt="" loading="lazy" className={`aspect-square rounded-full object-cover object-top shadow ring-2 ring-[color-mix(in_srgb,var(--brand)_35%,transparent)] ${big ? "w-28" : "w-20"}`} />
      ) : (
        <span
          aria-hidden
          className={`flex aspect-square items-center justify-center rounded-full font-bold shadow ${p ? "bg-gradient-to-br from-[var(--brand)] to-[var(--brand-dark,var(--brand))] text-[var(--brand-fg)]" : "border-2 border-dashed border-[color-mix(in_srgb,currentColor_25%,transparent)] opacity-60"} ${big ? "w-28 text-4xl" : "w-20 text-2xl"}`}
        >
          {p ? p.initial : <AppIcon name="person" className="h-8 w-8" />}
        </span>
      )}
      <div className="min-w-0">
        <p className={`font-bold leading-snug ${big ? "text-base sm:text-lg" : "text-sm sm:text-base"} ${p ? "" : "opacity-60"}`}>{p ? p.name : vacant}</p>
        <p className="mt-0.5 text-xs font-medium text-[var(--brand-text,var(--brand))] sm:text-sm">{slot.title}</p>
        {slot.sub && <p className="text-xs opacity-70">{slot.sub}</p>}
      </div>
    </div>
  );
}

async function Content({ params }: PageProps<"/[schoolCode]/staff/structure">) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.staff) notFound();
  const { people, units, chart } = await getDirectory(site.school.id);
  const rows = chart
    .filter((r) => r.enabled)
    .map((r) => ({ ...r, label: tierLabel(site, r.tier), slots: slotsFor(r.tier, people, units) }))
    .filter((r) => r.slots.length > 0);
  const vacant = label(site, "staff.vacant");

  return (
    <div className="flex flex-col gap-6">
      <BackLink href={`/${schoolCode}`} tone="site">
        {label(site, "nav.home")}
      </BackLink>
      <LabelHeading
        site={site}
        labelKey="staff.structureTitle"
        as="h1"
        action={
          <Link href={`/${schoolCode}/staff`} className="inline-flex items-center gap-1.5 font-medium text-[var(--brand-text,var(--brand))] hover:underline">
            <AppIcon name="staff" className="h-4 w-4" /> {label(site, "staff.directoryLink")}
          </Link>
        }
      />
      {rows.length === 0 ? (
        <p className="card p-6 text-center opacity-70">{label(site, "staff.empty")}</p>
      ) : (
        <div className="flex flex-col items-stretch">
          {rows.map((r, i) => {
            const cols = r.columns; // configured columns set the card width; a short row stays centred
            return (
              <Fragment key={r.tier}>
                {i > 0 && <span aria-hidden className="mx-auto h-8 w-0.5 bg-[color-mix(in_srgb,var(--brand)_45%,transparent)]" />}
                <section
                  aria-label={r.label}
                  className="relative rounded-[var(--radius)] border border-[color-mix(in_srgb,var(--brand)_20%,transparent)] bg-[color-mix(in_srgb,var(--brand)_4%,transparent)] px-3 pb-4 pt-6 sm:px-5"
                  style={{ "--cols": cols, "--cols-sm": Math.min(cols, 2) } as React.CSSProperties}
                >
                  <h2 className="absolute -top-3.5 left-1/2 max-w-[90%] -translate-x-1/2 truncate rounded-full bg-[var(--brand)] px-4 py-1 text-sm font-semibold text-[var(--brand-fg)] shadow-sm">{r.label}</h2>
                  <ul className="flex flex-wrap justify-center gap-3 sm:gap-4">
                    {r.slots.map((s) => (
                      <li
                        key={s.key}
                        className="w-[calc((100%_-_(var(--cols-sm)_-_1)_*_0.75rem)_/_var(--cols-sm))] sm:w-[calc((100%_-_(var(--cols-sm)_-_1)_*_1rem)_/_var(--cols-sm))] md:w-[calc((100%_-_(min(var(--cols),3)_-_1)_*_1rem)_/_min(var(--cols),3))] lg:w-[calc((100%_-_(var(--cols)_-_1)_*_1rem)_/_var(--cols))] max-w-64"
                      >
                        <ChartCard slot={s} schoolCode={schoolCode} vacant={vacant} big={r.tier === "director"} />
                      </li>
                    ))}
                  </ul>
                </section>
              </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
