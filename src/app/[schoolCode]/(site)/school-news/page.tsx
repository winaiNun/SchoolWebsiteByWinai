import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSite } from "@/core/site/data";
import { getDistrictSharedPosts, tenantPathSegment } from "@/core/district";
import { label } from "@/core/site/label";
import { mediaUrl } from "@/core/site/urls";
import { LabelHeading } from "@/components/label-heading";

export default function DistrictSchoolNewsPublicPage({ params }: PageProps<"/[schoolCode]/school-news">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <DistrictSchoolNewsList params={params} />
    </Suspense>
  );
}

async function DistrictSchoolNewsList({ params }: { params: PageProps<"/[schoolCode]/school-news">["params"] }) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || site.school.siteType !== "EDUCATION_AREA") notFound();

  const posts = await getDistrictSharedPosts(site.school.id, { status: "APPROVED", limit: 36 });

  return (
    <div className="space-y-6 pb-8">
      <LabelHeading site={site} labelKey="district.schoolNews.title" as="h1" />

      {posts.length === 0 ? (
        <p className="card p-8 text-center text-sm opacity-70">{label(site, "district.schoolNews.empty")}</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => {
            const schoolSeg = tenantPathSegment(p.school);
            return (
              <Link
                key={p.id}
                href={`/${schoolSeg}/news/${p.id}`}
                className="card card-lift group flex flex-col overflow-hidden transition"
              >
                <div className="relative aspect-video bg-black/5 dark:bg-white/5">
                  {p.coverKey ? (
                    // eslint-disable-next-line @next/next/no-img-element -- post cover
                    <img src={mediaUrl(p.school.code, p.coverKey)} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs opacity-40">{p.school.name}</div>
                  )}
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                    {p.school.name}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-4">
                  {p.publishedAt && <time className="text-xs opacity-60">{p.publishedAt.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })}</time>}
                  <h2 className="line-clamp-2 font-bold leading-snug group-hover:text-[var(--brand-text,var(--brand))]">{p.title}</h2>
                  {p.body && <p className="line-clamp-2 text-xs opacity-75">{p.body}</p>}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
