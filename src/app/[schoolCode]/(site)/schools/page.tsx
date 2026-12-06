import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSite } from "@/core/site/data";
import { getAffiliatedSchools, tenantPathSegment } from "@/core/district";
import { label } from "@/core/site/label";
import { mediaUrl } from "@/core/site/urls";
import { LabelHeading } from "@/components/label-heading";

export default function DistrictSchoolsPublicPage({ params }: PageProps<"/[schoolCode]/schools">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <DistrictSchoolsList params={params} />
    </Suspense>
  );
}

async function DistrictSchoolsList({ params }: { params: PageProps<"/[schoolCode]/schools">["params"] }) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || site.school.siteType !== "EDUCATION_AREA") notFound();

  const schools = await getAffiliatedSchools(site.school.id);

  return (
    <div className="space-y-6 pb-8">
      <LabelHeading site={site} labelKey="district.schools.title" as="h1" />

      {schools.length === 0 ? (
        <p className="card p-8 text-center text-sm opacity-70">{label(site, "district.schools.empty")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {schools.map((s) => {
            const seg = tenantPathSegment(s);
            return (
              <Link
                key={s.id}
                href={`/${seg}`}
                className="card card-lift group flex flex-col gap-3 p-5 transition"
              >
                <div className="flex items-start gap-3">
                  {s.logoKey ? (
                    // eslint-disable-next-line @next/next/no-img-element -- school logo
                    <img
                      src={mediaUrl(s.code, s.logoKey)}
                      alt=""
                      className="h-14 w-14 shrink-0 rounded-xl bg-black/5 object-contain p-1 dark:bg-white/5"
                    />
                  ) : (
                    <div
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white"
                      style={{ backgroundColor: s.primaryColor }}
                    >
                      {s.name.slice(0, 2)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold leading-snug group-hover:text-[var(--brand-text,var(--brand))]">{s.name}</h2>
                    {s.slogan && <p className="mt-0.5 line-clamp-2 text-xs opacity-70">{s.slogan}</p>}
                  </div>
                </div>
                <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-semibold text-[var(--brand-text,var(--brand))]">
                  {label(site, "district.schools.visit")} <span aria-hidden>→</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
