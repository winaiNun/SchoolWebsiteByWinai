import { Suspense } from "react";
import { redirect } from "next/navigation";
import { canManageModule, requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { isIconName, type IconName } from "@/components/icons/registry";
import { isEServiceHomeMode, isEServiceStyle, resolveEServiceIconUrl } from "@/core/e-services/meta";
import { PageHeader } from "@/components/backoffice/page-header";
import {
  SchoolEServiceManager,
  type CentralPickOption,
  type EServiceTeacherRow,
  type SchoolEServiceRow,
} from "./manager";

export default function ManageEServicesPage({ params }: PageProps<"/[schoolCode]/manage/e-services">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[schoolCode]/manage/e-services">["params"] }) {
  const { schoolCode } = await params;
  const { school, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  if (!canManageModule(membership, "eServices")) redirect(`/${schoolCode}/manage?error=forbidden`);

  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const isDistrict = school.siteType === "EDUCATION_AREA";
  const db = tenantDb(school.id);
  const pdb = platformDb();

  const [schoolRows, centralRows, settings, teacherRows, parentSite] = await Promise.all([
    db.schoolEService.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    pdb.centralEService.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    db.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { eServiceStyle: true, eServiceHomeMode: true } }),
    isAdmin
      ? db.membership.findMany({
          where: { role: "TEACHER" },
          include: { user: { select: { name: true, username: true } } },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
    school.parentSiteId
      ? pdb.school.findUnique({ where: { id: school.parentSiteId }, select: { id: true, code: true, name: true } })
      : Promise.resolve(null),
  ]);

  const districtRows = parentSite
    ? await tenantDb(parentSite.id).schoolEService.findMany({
        where: { shareWithChildren: true, enabled: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      })
    : [];

  const pickedCentralIds = new Set(schoolRows.map((r) => r.centralServiceId).filter(Boolean));
  const pickedDistrictIds = new Set(schoolRows.map((r) => r.sourceServiceId).filter(Boolean));

  const items: SchoolEServiceRow[] = schoolRows.map((r) => ({
    id: r.id,
    centralServiceId: r.centralServiceId,
    title: r.title,
    description: r.description,
    category: r.category,
    iconType: r.iconType === "IMAGE" && r.iconKey ? "IMAGE" : "ICON",
    iconName: (isIconName(r.iconName) ? r.iconName : "globe") as IconName,
    iconColor: r.iconColor,
    iconKey: r.iconKey,
    iconUrl: resolveEServiceIconUrl(r.iconKey, r.iconIsPlatform, school.code),
    url: r.url,
    accessMode: r.accessMode === "AUTH_REQUIRED" ? "AUTH_REQUIRED" : "PUBLIC",
    openNewTab: r.openNewTab,
    showOnHome: r.showOnHome,
    showInPopup: r.showInPopup,
    enabled: r.enabled,
    shareWithChildren: r.shareWithChildren,
    sourceLabel: r.sourceLabel ?? undefined,
  }));

  const centralItems: CentralPickOption[] = centralRows.map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    category: c.category,
    iconType: c.iconType === "IMAGE" && c.iconKey ? "IMAGE" : "ICON",
    iconName: (isIconName(c.iconName) ? c.iconName : "globe") as IconName,
    iconColor: c.iconColor,
    iconUrl: c.iconKey ? `/platform-media/${c.iconKey}` : null,
    url: c.url,
    accessMode: c.accessMode === "AUTH_REQUIRED" ? "AUTH_REQUIRED" : "PUBLIC",
    picked: pickedCentralIds.has(c.id),
  }));

  const districtItems: CentralPickOption[] = districtRows.map((d) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    category: d.category,
    iconType: d.iconType === "IMAGE" && d.iconKey ? "IMAGE" : "ICON",
    iconName: (isIconName(d.iconName) ? d.iconName : "globe") as IconName,
    iconColor: d.iconColor,
    iconUrl: resolveEServiceIconUrl(d.iconKey, d.iconIsPlatform, parentSite?.code),
    url: d.url,
    accessMode: d.accessMode === "AUTH_REQUIRED" ? "AUTH_REQUIRED" : "PUBLIC",
    picked: pickedDistrictIds.has(d.id),
  }));

  const teachers: EServiceTeacherRow[] = teacherRows.map((m) => ({
    id: m.id,
    name: m.user.name,
    username: m.user.username?.slice(school.code.length + 1) || m.user.username || "",
    delegated: m.delegatedModules.includes("eServices"),
  }));

  return (
    <div className="flex max-w-6xl flex-col gap-5">
      <PageHeader
        title="บริการ E-Service (ไอคอนแอป)"
        description={
          isDistrict
            ? "จัดการไอคอนบริการออนไลน์ของเขตพื้นที่ และสามารถแชร์บริการให้โรงเรียนในสังกัดกดนำไปใช้งานได้"
            : "จัดการไอคอนบริการออนไลน์ที่แสดงบนหน้าแรกและปุ่มลอยมุมขวาล่าง เลือกดึงจากส่วนกลาง เขตพื้นที่ หรือสร้างเพิ่มเองได้"
        }
      />
      <SchoolEServiceManager
        schoolCode={schoolCode}
        items={items}
        centralItems={centralItems}
        districtItems={districtItems}
        parentDistrictName={parentSite?.name ?? null}
        isDistrict={isDistrict}
        iconStyle={isEServiceStyle(settings?.eServiceStyle) ? settings.eServiceStyle : "glass"}
        homeMode={isEServiceHomeMode(settings?.eServiceHomeMode) ? settings.eServiceHomeMode : "compact"}
        isAdmin={isAdmin}
        teachers={teachers}
      />
    </div>
  );
}
