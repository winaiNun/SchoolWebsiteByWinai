import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getDistrictSharedPosts, tenantPathSegment, type DistrictSharedPostItem } from "@/core/district";
import { mediaUrl } from "@/core/site/urls";
import { PageHeader } from "@/components/backoffice/page-header";
import { EmptyState } from "@/components/backoffice/ui";
import { DistrictNewsReviewButtons } from "./review-buttons";

export default function DistrictNewsPage({ params }: PageProps<"/[schoolCode]/manage/district-news">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <DistrictNewsContent params={params} />
    </Suspense>
  );
}

async function DistrictNewsContent({ params }: { params: PageProps<"/[schoolCode]/manage/district-news">["params"] }) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (school.siteType !== "EDUCATION_AREA") notFound();

  const all = await getDistrictSharedPosts(school.id, { status: "ALL", limit: 60 });
  const pending = all.filter((p) => p.districtShareStatus === "PENDING");
  const approved = all.filter((p) => p.districtShareStatus === "APPROVED");
  const rejected = all.filter((p) => p.districtShareStatus === "REJECTED");
  const districtSeg = tenantPathSegment(school);

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <PageHeader
        title="ข่าวจากโรงเรียนในสังกัด"
        description="ตรวจสอบและอนุมัติข่าวที่โรงเรียนในสังกัดส่งขึ้นมา เพื่อแสดงในหมวดข่าวโรงเรียนในสังกัดบนเว็บไซต์เขตพื้นที่"
        actions={
          <Link
            href={`/${districtSeg}/school-news`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
          >
            ดูหน้าข่าวโรงเรียนในสังกัด ↗
          </Link>
        }
      />

      {all.length === 0 ? (
        <EmptyState
          icon="news"
          title="ยังไม่มีข่าวที่ส่งมาจากโรงเรียนในสังกัด"
          description="เมื่อโรงเรียนในสังกัดติ๊ก “ส่งข่าวขึ้นเว็บไซต์เขตพื้นที่” ตอนเขียนหรือแก้ไขข่าว ข่าวจะเข้ามาแสดงที่นี่เพื่อให้ตรวจสอบ"
        />
      ) : (
        <>
          <SectionList title={`รอตรวจสอบ (${pending.length})`} items={pending} districtCode={districtSeg} tone="amber" />
          <SectionList title={`อนุมัติแล้ว — แสดงบนเว็บเขตฯ (${approved.length})`} items={approved} districtCode={districtSeg} tone="emerald" />
          {rejected.length > 0 && <SectionList title={`ไม่อนุมัติ / ถอดออกแล้ว (${rejected.length})`} items={rejected} districtCode={districtSeg} tone="zinc" />}
        </>
      )}
    </div>
  );
}

function SectionList({
  title,
  items,
  districtCode,
  tone,
}: {
  title: string;
  items: DistrictSharedPostItem[];
  districtCode: string;
  tone: "amber" | "emerald" | "zinc";
}) {
  if (items.length === 0) return null;
  const badgeCls =
    tone === "amber"
      ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
      : tone === "emerald"
        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{title}</h2>
      <ul className="flex flex-col gap-3">
        {items.map((p) => {
          const schoolSeg = tenantPathSegment(p.school);
          return (
            <li
              key={p.id}
              className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900"
            >
              {p.coverKey && (
                // eslint-disable-next-line @next/next/no-img-element -- post cover
                <img
                  src={mediaUrl(p.school.code, p.coverKey)}
                  alt=""
                  className="h-24 w-full shrink-0 rounded-xl object-cover sm:h-20 sm:w-32"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`rounded-full px-2 py-0.5 font-medium ${badgeCls}`}>{p.school.name}</span>
                  {p.publishedAt && <span className="text-zinc-500 dark:text-zinc-400">{p.publishedAt.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })}</span>}
                </div>
                <p className="font-semibold text-zinc-900 dark:text-zinc-100">{p.title}</p>
                {p.body && <p className="line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">{p.body}</p>}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <DistrictNewsReviewButtons
                    schoolCode={districtCode}
                    postId={p.id}
                    status={p.districtShareStatus as "PENDING" | "APPROVED" | "REJECTED"}
                  />
                  <Link
                    href={`/${schoolSeg}/news/${p.id}`}
                    target="_blank"
                    className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                  >
                    อ่านข่าวต้นฉบับ ↗
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
