import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { listProvinces, getSubdistrict, formatThaiAddress } from "@/core/school-info/geo";
import { SchoolInfoForm } from "./school-info-form";
import { SchoolEntitlementsSection } from "./entitlements-section";
import { ensureDefaultPlans } from "@/core/entitlements";
import { MODULES, isModuleKey } from "@/core/site/modules";
import { ACADEMIC_ENTITLEMENT_META, isAcademicFeatureKey } from "@/core/academic/meta";
import { PageHeader } from "@/components/backoffice/page-header";
import { ViewSiteLink } from "@/components/view-site-link";
import { startViewAs } from "@/core/auth/view-as-actions";
import { ConfirmButton } from "@/components/confirm-button";
import { btn } from "@/components/backoffice/styles";
import { AppIcon } from "@/components/icons/registry";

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
  await ensureDefaultPlans();
  const [school, provinces, areas, plans, subscription, entitlements, paidItems, paidCollections] = await Promise.all([
    pdb.school.findUnique({ where: { id: schoolId } }),
    listProvinces(),
    pdb.educationArea.findMany({ orderBy: { name: "asc" }, include: { province: { select: { nameTh: true } } } }),
    pdb.plan.findMany({ where: { active: true }, orderBy: [{ rank: "asc" }, { name: "asc" }], select: { id: true, code: true, name: true, rank: true } }),
    pdb.schoolSubscription.findUnique({ where: { schoolId } }),
    pdb.schoolEntitlement.findMany({ where: { schoolId }, orderBy: { createdAt: "desc" } }),
    pdb.centralMediaItem.findMany({ where: { accessTier: { not: "FREE" } }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    pdb.centralMediaCollection.findMany({ where: { accessTier: { not: "FREE" } }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);
  if (!school) notFound();
  const sub = school.subdistrictCode ? await getSubdistrict(school.subdistrictCode) : null;
  const itemMap = new Map(paidItems.map((i) => [i.id, i.title]));
  const colMap = new Map(paidCollections.map((c) => [c.id, c.title]));
  const toIsoDate = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

  return (
    <div className="w-full max-w-4xl space-y-6">
      <PageHeader
        back={{ href: "/admin/schools", label: "โรงเรียนทั้งหมด" }}
        title={school.name}
        description={
          <>
            รหัส <span className="font-mono">{school.code}</span>
            {sub && <> · {formatThaiAddress(sub, school.addressLine)}</>}
          </>
        }
        actions={
          <>
            <ViewSiteLink href={`/${school.code}`}>เปิดเว็บไซต์</ViewSiteLink>
            <form action={startViewAs}>
              <input type="hidden" name="schoolId" value={school.id} />
              <ConfirmButton
                tone="warning"
                icon="eye"
                message="ดูหลังบ้านในฐานะโรงเรียนนี้?"
                detail="เปิดหลังบ้านของโรงเรียนแบบอ่านอย่างเดียว 60 นาที (บันทึก/แก้ไขไม่ได้) และบันทึกการเข้าดูลงในประวัติการใช้งานของโรงเรียน — มีข้อมูลส่วนบุคคลของนักเรียนและบุคลากร ใช้เฉพาะเมื่อจำเป็นต่อการช่วยเหลือ"
                confirmText="เข้าดู"
                className={btn("secondary", "sm")}
              >
                <AppIcon name="eye" className="h-4 w-4" /> ดูหลังบ้านโรงเรียน
              </ConfirmButton>
            </form>
          </>
        }
      />
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <SchoolInfoForm
          provinces={provinces}
          areas={areas.map((a) => ({ id: a.id, kind: a.kind, name: a.name, province: a.province?.nameTh ?? null }))}
          values={{
            id: school.id,
            name: school.name,
            siteType: school.siteType,
            slug: school.slug ?? "",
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
      <SchoolEntitlementsSection
        schoolId={school.id}
        plans={plans}
        subscription={
          subscription
            ? {
                planId: subscription.planId,
                status: subscription.status,
                startsAt: toIsoDate(subscription.startsAt),
                endsAt: toIsoDate(subscription.endsAt),
                note: subscription.note ?? "",
              }
            : null
        }
        entitlements={entitlements.map((e) => ({
          id: e.id,
          kind: e.kind,
          targetId: e.targetId,
          targetLabel:
            e.kind === "MODULE"
              ? isAcademicFeatureKey(e.targetId)
                ? ACADEMIC_ENTITLEMENT_META[e.targetId].label
                : isModuleKey(e.targetId)
                  ? MODULES[e.targetId].label
                  : e.targetId
              : e.kind === "MEDIA_ITEM"
                ? (itemMap.get(e.targetId) ?? e.targetId)
                : (colMap.get(e.targetId) ?? e.targetId),
          endsAt: e.endsAt ? toIsoDate(e.endsAt) : null,
          note: e.note,
        }))}
        paidItems={paidItems}
        paidCollections={paidCollections}
      />
    </div>
  );
}
