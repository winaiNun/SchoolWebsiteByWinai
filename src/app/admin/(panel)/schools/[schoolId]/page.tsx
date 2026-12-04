import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { listProvinces, getSubdistrict, formatThaiAddress } from "@/core/school-info/geo";
import { SchoolInfoForm } from "./school-info-form";
import { PageHeader } from "@/components/backoffice/page-header";
import { ViewSiteLink } from "@/components/view-site-link";

export default function SchoolInfoPage({ params }: PageProps<"/admin/schools/[schoolId]">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/admin/schools/[schoolId]">["params"] }) {
  await requireSuperAdmin();
  const { schoolId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(schoolId)) notFound();
  const pdb = platformDb();
  const [school, provinces, areas] = await Promise.all([
    pdb.school.findUnique({ where: { id: schoolId } }),
    listProvinces(),
    pdb.educationArea.findMany({ orderBy: { name: "asc" }, include: { province: { select: { nameTh: true } } } }),
  ]);
  if (!school) notFound();
  const sub = school.subdistrictCode ? await getSubdistrict(school.subdistrictCode) : null;

  return (
    <div className="w-full max-w-4xl">
      <PageHeader
        back={{ href: "/admin", label: "โรงเรียนทั้งหมด" }}
        title={school.name}
        description={
          <>
            รหัส <span className="font-mono">{school.code}</span>
            {sub && <> · {formatThaiAddress(sub, school.addressLine)}</>}
          </>
        }
        actions={<ViewSiteLink href={`/${school.code}`}>เปิดเว็บไซต์</ViewSiteLink>}
      />
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <SchoolInfoForm
          provinces={provinces}
          areas={areas.map((a) => ({ id: a.id, kind: a.kind, name: a.name, province: a.province?.nameTh ?? null }))}
          values={{
            id: school.id,
            name: school.name,
            status: school.status,
            affiliation: school.affiliation ?? "",
            size: school.size ?? "",
            levels: school.levels,
            addressLine: school.addressLine ?? "",
            province: sub?.district.provinceCode ?? null,
            district: sub?.districtCode ?? null,
            subdistrict: sub?.code ?? null,
            educationAreaId: school.educationAreaId ?? "",
            latlng: school.latitude && school.longitude ? `${school.latitude}, ${school.longitude}` : "",
            coordinatorName: school.coordinatorName ?? "",
            coordinatorPhone: school.coordinatorPhone ?? "",
            coordinatorEmail: school.coordinatorEmail ?? "",
          }}
        />
      </section>
    </div>
  );
}
