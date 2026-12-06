import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getAffiliatedSchools, tenantPathSegment } from "@/core/district";
import { mediaUrl } from "@/core/site/urls";
import { PageHeader } from "@/components/backoffice/page-header";
import { EmptyState } from "@/components/backoffice/ui";

export default function DistrictSchoolsPage({ params }: PageProps<"/[schoolCode]/manage/district-schools">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <DistrictSchoolsContent params={params} />
    </Suspense>
  );
}

async function DistrictSchoolsContent({ params }: { params: PageProps<"/[schoolCode]/manage/district-schools">["params"] }) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (school.siteType !== "EDUCATION_AREA") notFound();

  const schools = await getAffiliatedSchools(school.id);
  const totalStudents = schools.reduce((sum, s) => sum + s.studentCount, 0);
  const totalStaff = schools.reduce((sum, s) => sum + s.staffCount, 0);
  const totalPosts = schools.reduce((sum, s) => sum + s.publishedPostCount, 0);
  const districtSeg = tenantPathSegment(school);

  return (
    <div className="flex max-w-6xl flex-col gap-5">
      <PageHeader
        title="โรงเรียนในสังกัด"
        description="ภาพรวมและรายชื่อโรงเรียนที่เชื่อมกับเว็บไซต์เขตพื้นที่การศึกษานี้"
        actions={
          <Link
            href={`/${districtSeg}/schools`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
          >
            ดูหน้าทำเนียบโรงเรียน ↗
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "โรงเรียนในสังกัด", value: schools.length.toLocaleString("th-TH"), unit: "แห่ง" },
          { label: "นักเรียนรวม", value: totalStudents.toLocaleString("th-TH"), unit: "คน" },
          { label: "ครูและบุคลากรรวม", value: totalStaff.toLocaleString("th-TH"), unit: "คน" },
          { label: "ข่าวเผยแพร่รวม", value: totalPosts.toLocaleString("th-TH"), unit: "ข่าว" },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{stat.label}</p>
            <p className="mt-1 text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {stat.value} <span className="text-sm font-normal text-zinc-500">{stat.unit}</span>
            </p>
          </div>
        ))}
      </div>

      {schools.length === 0 ? (
        <EmptyState
          icon="globe"
          title="ยังไม่มีโรงเรียนในสังกัด"
          description="ผู้ดูแลแพลตฟอร์มกลางสามารถผูกโรงเรียนเข้ากับเขตพื้นที่นี้ได้จากหน้าจัดการโรงเรียน"
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {schools.map((s) => {
            const seg = tenantPathSegment(s);
            return (
              <div
                key={s.id}
                className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-start gap-3">
                  {s.logoKey ? (
                    // eslint-disable-next-line @next/next/no-img-element -- tenant logo
                    <img src={mediaUrl(s.code, s.logoKey)} alt="" className="h-12 w-12 shrink-0 rounded-xl object-contain bg-zinc-50 p-1 dark:bg-zinc-800" />
                  ) : (
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-base font-bold text-white"
                      style={{ backgroundColor: s.primaryColor }}
                    >
                      {s.name.slice(0, 2)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold text-zinc-900 dark:text-zinc-100">{s.name}</h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">รหัส {s.code}</p>
                    {s.slogan && <p className="mt-0.5 truncate text-xs text-zinc-600 dark:text-zinc-300">{s.slogan}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 border-t border-zinc-100 pt-3 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                  <span>นักเรียน {s.studentCount.toLocaleString("th-TH")} คน</span>
                  <span>·</span>
                  <span>บุคลากร {s.staffCount.toLocaleString("th-TH")} คน</span>
                  <span>·</span>
                  <span>ข่าว {s.publishedPostCount.toLocaleString("th-TH")} เรื่อง</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href={`/${seg}`}
                    target="_blank"
                    className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                  >
                    เปิดเว็บไซต์โรงเรียน ↗
                  </Link>
                  <Link
                    href={`/${seg}/news`}
                    target="_blank"
                    className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    ดูข่าวทั้งหมด
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
