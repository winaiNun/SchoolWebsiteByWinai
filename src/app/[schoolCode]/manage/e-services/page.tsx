import { Suspense } from "react";
import { redirect } from "next/navigation";
import { canManageModule, requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { mediaUrl } from "@/core/site/urls";
import { isIconName, type IconName } from "@/components/icons/registry";
import { isEServiceHomeMode, isEServiceStyle } from "@/core/e-services/meta";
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
  const db = tenantDb(school.id);

  const [schoolRows, centralRows, settings, teacherRows] = await Promise.all([
    db.schoolEService.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    platformDb().centralEService.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    db.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { eServiceStyle: true, eServiceHomeMode: true } }),
    isAdmin
      ? db.membership.findMany({
          where: { role: "TEACHER" },
          include: { user: { select: { name: true, username: true } } },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const pickedCentralIds = new Set(schoolRows.map((r) => r.centralServiceId).filter(Boolean));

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
    iconUrl: r.iconKey ? (r.iconIsPlatform ? `/platform-media/${r.iconKey}` : mediaUrl(school.code, r.iconKey)) : null,
    url: r.url,
    accessMode: r.accessMode === "AUTH_REQUIRED" ? "AUTH_REQUIRED" : "PUBLIC",
    openNewTab: r.openNewTab,
    showOnHome: r.showOnHome,
    showInPopup: r.showInPopup,
    enabled: r.enabled,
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
        description="จัดการไอคอนบริการออนไลน์ที่แสดงบนหน้าแรกและปุ่มลอยมุมขวาล่าง เลือกดึงจากส่วนกลางหรือสร้างเพิ่มเองได้"
      />
      <SchoolEServiceManager
        schoolCode={schoolCode}
        items={items}
        centralItems={centralItems}
        iconStyle={isEServiceStyle(settings?.eServiceStyle) ? settings.eServiceStyle : "glass"}
        homeMode={isEServiceHomeMode(settings?.eServiceHomeMode) ? settings.eServiceHomeMode : "compact"}
        isAdmin={isAdmin}
        teachers={teachers}
      />
    </div>
  );
}
