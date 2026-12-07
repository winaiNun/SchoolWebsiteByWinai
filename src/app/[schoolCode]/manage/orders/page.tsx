import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { canManageModule, requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { isOrderNumeralMode, resolveOrderFileUrl } from "@/core/orders/meta";
import { PageHeader } from "@/components/backoffice/page-header";
import { OrdersManager, type DistrictOrderRow, type ManageOrderRow, type TeacherMemberRow } from "./orders-manager";

export default function ManageOrdersPage({ params }: PageProps<"/[schoolCode]/manage/orders">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <ManageOrdersContent params={params} />
    </Suspense>
  );
}

async function ManageOrdersContent({ params }: { params: PageProps<"/[schoolCode]/manage/orders">["params"] }) {
  const { schoolCode } = await params;
  const { school, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  if (!canManageModule(membership, "orders")) redirect(`/${schoolCode}/manage?error=forbidden`);

  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const isDistrict = school.siteType === "EDUCATION_AREA";
  const db = tenantDb(school.id);
  const pdb = platformDb();

  const [rows, settings, teacherRows, unlinkedStaff, parentSite] = await Promise.all([
    db.schoolOrder.findMany({
      orderBy: [{ orderYear: "desc" }, { orderDate: "desc" }, { createdAt: "desc" }],
    }),
    db.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { ordersThaiNumerals: true } }),
    isAdmin
      ? db.membership.findMany({
          where: { role: "TEACHER" },
          include: { user: { select: { name: true, username: true } } },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
    isAdmin
      ? db.staff.findMany({
          where: { status: "ACTIVE", userId: null },
          include: { person: { select: { firstName: true, lastName: true, prefix: true } } },
          orderBy: { createdAt: "asc" },
          take: 50,
        })
      : Promise.resolve([]),
    school.parentSiteId
      ? pdb.school.findUnique({ where: { id: school.parentSiteId }, select: { id: true, code: true, name: true } })
      : Promise.resolve(null),
  ]);

  const districtRows = parentSite
    ? await tenantDb(parentSite.id).schoolOrder.findMany({
        where: { shareWithChildren: true, published: true },
        orderBy: [{ orderYear: "desc" }, { orderDate: "desc" }, { createdAt: "desc" }],
      })
    : [];
  const adoptedOrderIds = new Set(rows.map((r) => r.sourceOrderId).filter(Boolean));

  const linkedStaffPositions = isAdmin && teacherRows.length > 0
    ? new Map(
        (
          await db.staff.findMany({
            where: { userId: { in: teacherRows.map((t) => t.userId) } },
            select: { userId: true, position: true },
          })
        )
          .filter((s): s is { userId: string; position: string } => Boolean(s.userId))
          .map((s) => [s.userId, s.position]),
      )
    : new Map<string, string | null>();

  const orders: ManageOrderRow[] = rows.map((r) => ({
    id: r.id,
    orderNumber: r.orderNumber,
    orderYear: r.orderYear,
    orderDate: r.orderDate.toISOString().slice(0, 10),
    title: r.title,
    category: r.category,
    driveUrl: r.driveUrl,
    fileKey: r.fileKey,
    fileUrl: resolveOrderFileUrl(r.fileKey, school.code),
    fileName: r.fileName,
    note: r.note,
    numeralMode: isOrderNumeralMode(r.numeralMode) ? r.numeralMode : "INHERIT",
    published: r.published,
    viewCount: r.viewCount,
    shareWithChildren: r.shareWithChildren,
    sourceLabel: r.sourceLabel ?? undefined,
  }));

  const districtOrders: DistrictOrderRow[] = districtRows.map((d) => ({
    id: d.id,
    orderNumber: d.orderNumber,
    orderYear: d.orderYear,
    orderDate: d.orderDate.toISOString().slice(0, 10),
    title: d.title,
    category: d.category,
    docUrl: d.fileKey ? resolveOrderFileUrl(d.fileKey, parentSite?.code) : d.driveUrl,
    docKind: d.fileKey ? "pdf" : "drive",
    note: d.note,
    adopted: adoptedOrderIds.has(d.id),
  }));

  const teachers: TeacherMemberRow[] = teacherRows.map((m) => ({
    id: m.id,
    name: m.user.name,
    username: m.user.username?.slice(school.code.length + 1) || m.user.username || "",
    position: linkedStaffPositions.get(m.userId) ?? null,
    delegatedOrders: m.delegatedModules.includes("orders"),
  }));

  const staffWithoutAccount = unlinkedStaff.map((s) => ({
    id: s.id,
    name: `${s.person.prefix ?? ""}${s.person.firstName} ${s.person.lastName}`.trim(),
    position: s.position,
  }));

  return (
    <div className="flex max-w-6xl flex-col gap-5">
      <PageHeader
        title="คำสั่งโรงเรียน"
        description="เพิ่ม/แก้ไขคำสั่งโรงเรียน กำหนดเลขที่คำสั่ง วันที่ ลิงก์ Google Drive หรืออัปโหลดไฟล์ PDF พร้อมเลือกแสดงเป็นเลขไทยได้"
        actions={
          <Link
            href={`/${schoolCode}/orders`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
          >
            เปิดหน้าค้นหาคำสั่ง ↗
          </Link>
        }
      />

      <OrdersManager
        schoolCode={schoolCode}
        orders={orders}
        districtOrders={districtOrders}
        parentDistrictName={parentSite?.name ?? null}
        isDistrict={isDistrict}
        schoolDefaultThai={settings?.ordersThaiNumerals ?? true}
        isAdmin={isAdmin}
        teachers={teachers}
        staffWithoutAccount={staffWithoutAccount}
      />
    </div>
  );
}
