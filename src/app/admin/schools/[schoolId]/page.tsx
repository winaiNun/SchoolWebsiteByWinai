import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { listProvinces, getSubdistrict, formatThaiAddress } from "@/core/school-info/geo";
import { SchoolInfoForm } from "./school-info-form";

export default function SchoolInfoPage({ params }: PageProps<"/admin/schools/[schoolId]">) {
  return (
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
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
    <main className="mx-auto w-full max-w-4xl flex-1 p-6">
      <Link href="/admin" className="text-sm text-blue-700 underline dark:text-blue-400">
        ← โรงเรียนทั้งหมด
      </Link>
      <h1 className="mt-2 text-xl font-bold">{school.name}</h1>
      <p className="text-sm text-zinc-500">
        รหัส <span className="font-mono">{school.code}</span>
        {sub && <> · {formatThaiAddress(sub, school.addressLine)}</>}
        {" · "}
        <Link href={`/${school.code}`} className="text-blue-700 underline dark:text-blue-400">
          เปิดเว็บไซต์
        </Link>
      </p>
      <section className="mt-6 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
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
    </main>
  );
}
