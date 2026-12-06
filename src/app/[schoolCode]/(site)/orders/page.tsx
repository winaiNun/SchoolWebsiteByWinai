import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSite } from "@/core/site/data";
import { tenantDb } from "@/core/tenant/db";
import { label } from "@/core/site/label";
import { mediaUrl } from "@/core/site/urls";
import { shouldUseThaiNumerals, type PublicOrderItem } from "@/core/orders/meta";
import { LabelHeading } from "@/components/label-heading";
import { OrdersBrowser } from "@/components/orders-browser";

export default function PublicOrdersPage({ params }: PageProps<"/[schoolCode]/orders">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <OrdersContent params={params} />
    </Suspense>
  );
}

async function OrdersContent({ params }: { params: PageProps<"/[schoolCode]/orders">["params"] }) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.orders) notFound();

  const rows = await tenantDb(site.school.id).schoolOrder.findMany({
    where: { published: true },
    orderBy: [{ orderYear: "desc" }, { orderDate: "desc" }, { createdAt: "desc" }],
  });

  const defaultThai = site.settings.ordersThaiNumerals;
  const items: PublicOrderItem[] = rows
    .filter((r) => Boolean(r.fileKey || r.driveUrl))
    .map((r) => ({
      id: r.id,
      orderNumber: r.orderNumber,
      orderYear: r.orderYear,
      orderDate: r.orderDate.toISOString().slice(0, 10),
      title: r.title,
      category: r.category,
      docUrl: r.fileKey ? mediaUrl(site.school.code, r.fileKey) : r.driveUrl!,
      docKind: r.fileKey ? "pdf" : "drive",
      fileName: r.fileName,
      note: r.note,
      useThaiNumerals: shouldUseThaiNumerals(r.numeralMode, defaultThai),
      viewCount: r.viewCount,
    }));

  return (
    <div className="space-y-6 pb-10">
      <div className="space-y-2">
        <LabelHeading site={site} labelKey="orders.title" as="h1" />
        <p className="max-w-3xl text-sm opacity-75">{label(site, "orders.subtitle")}</p>
      </div>

      <OrdersBrowser
        items={items}
        defaultThaiYear={defaultThai}
        texts={{
          searchPlaceholder: label(site, "orders.searchPlaceholder"),
          allYears: label(site, "orders.allYears"),
          allCategories: label(site, "orders.allCategories"),
          sortNewest: label(site, "orders.sortNewest"),
          sortOldest: label(site, "orders.sortOldest"),
          sortNumber: label(site, "orders.sortNumber"),
          colNumber: label(site, "orders.colNumber"),
          colDate: label(site, "orders.colDate"),
          colTitle: label(site, "orders.colTitle"),
          colCategory: label(site, "orders.colCategory"),
          colDoc: label(site, "orders.colDoc"),
          openDoc: label(site, "orders.openDoc"),
          empty: label(site, "orders.empty"),
          noMatch: label(site, "orders.noMatch"),
          totalCount: label(site, "orders.totalCount"),
          noteLabel: label(site, "orders.noteLabel"),
          prev: label(site, "common.prev"),
          next: label(site, "common.next"),
        }}
      />
    </div>
  );
}
