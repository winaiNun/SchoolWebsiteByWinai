import { Suspense } from "react";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { isIconName, type IconName } from "@/components/icons/registry";
import { PageHeader } from "@/components/backoffice/page-header";
import { CentralEServiceManager, type CentralEServiceRow } from "./central-manager";

export default function AdminEServicesPage() {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireSuperAdmin();
  const rows = await platformDb().centralEService.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { schoolPicks: true } } },
  });

  const items: CentralEServiceRow[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    iconType: r.iconType === "IMAGE" ? "IMAGE" : "ICON",
    iconName: (isIconName(r.iconName) ? r.iconName : "globe") as IconName,
    iconColor: r.iconColor,
    iconKey: r.iconKey,
    iconUrl: r.iconKey ? `/platform-media/${r.iconKey}` : null,
    url: r.url,
    accessMode: r.accessMode === "AUTH_REQUIRED" ? "AUTH_REQUIRED" : "PUBLIC",
    openNewTab: r.openNewTab,
    active: r.active,
    schoolCount: r._count.schoolPicks,
  }));

  return (
    <div className="flex max-w-6xl flex-col gap-5">
      <PageHeader
        title="บริการ E-Service ส่วนกลาง"
        description="ชุดไอคอนบริการมาตรฐานที่โรงเรียนและเขตพื้นที่สามารถเลือกหยิบไปวางบนหน้าแรกและป๊อปอัป E-Service ได้ทันที"
      />
      <CentralEServiceManager items={items} />
    </div>
  );
}
