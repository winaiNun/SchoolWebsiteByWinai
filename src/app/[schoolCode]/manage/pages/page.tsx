import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { formatThaiDate } from "@/core/thai-date";
import { PAGE_LAYOUTS, isPageLayout } from "@/core/pages/shared";
import { AppIcon } from "@/components/icons/registry";
import { PageHeader } from "@/components/backoffice/page-header";
import { Alert, Badge, Card, EmptyState } from "@/components/backoffice/ui";
import { btn, table } from "@/components/backoffice/styles";
import { pageStatus } from "./status";

export default function PagesPage(props: PageProps<"/[schoolCode]/manage/pages">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Pages {...props} />
    </Suspense>
  );
}

async function Pages({ params, searchParams }: PageProps<"/[schoolCode]/manage/pages">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const { school, session, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const site = await getSite(schoolCode);
  if (!site?.modules.pages) notFound();
  const pages = await tenantDb(school.id).page.findMany({
    where: isAdmin ? {} : { ownerId: session.user.id }, // teachers see the pages they created
    orderBy: { updatedAt: "desc" },
    select: { id: true, slug: true, title: true, layout: true, publishedAt: true, dirty: true, updatedAt: true, submittedAt: true },
  });
  const base = `/${schoolCode}/manage/pages`;

  return (
    <div className="flex w-full max-w-5xl flex-col">
      <PageHeader
        title="หน้าเนื้อหา"
        description={
          isAdmin
            ? "หน้าที่โรงเรียนสร้างเอง เช่น ประวัติ วิสัยทัศน์ ITA รับสมัคร — ร่างไว้ก่อนแล้วค่อยเผยแพร่ได้ · ครูสร้างหน้าแล้วส่งให้อนุมัติได้"
            : "หน้าที่คุณสร้าง — เขียนร่างแล้วส่งให้แอดมินโรงเรียนอนุมัติก่อนเผยแพร่"
        }
        actions={
          <Link href={`${base}/new`} className={btn("primary")}>
            <AppIcon name="add" className="h-4 w-4" /> สร้างหน้าใหม่
          </Link>
        }
      />
      {sp.deleted && <Alert tone="success" className="mb-4">ลบหน้าแล้ว</Alert>}

      {pages.length === 0 ? (
        <EmptyState
          icon="document"
          title="ยังไม่มีหน้าเนื้อหา"
          description="เริ่มจากหน้าที่ผู้ปกครองถามบ่อย เช่น ประวัติโรงเรียน หรือการรับสมัครนักเรียน"
          action={
            <Link href={`${base}/new`} className={btn("primary")}>
              <AppIcon name="add" className="h-4 w-4" /> สร้างหน้าแรก
            </Link>
          }
        />
      ) : (
        <Card bodyClassName="p-0">
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.head}>
                <tr>
                  <th className={table.th}>หน้า</th>
                  <th className={`${table.th} hidden md:table-cell`}>รูปแบบ</th>
                  <th className={table.th}>สถานะ</th>
                  <th className={`${table.th} hidden sm:table-cell`}>แก้ไขล่าสุด</th>
                  <th className={table.th}>
                    <span className="sr-only">ดูบนเว็บ</span>
                  </th>
                </tr>
              </thead>
              <tbody className={table.body}>
                {pages.map((p) => {
                  const st = pageStatus(p);
                  return (
                    <tr key={p.id} className={table.row}>
                      <td className={table.td}>
                        <Link href={`${base}/${p.id}`} className="font-medium text-zinc-900 hover:text-blue-700 hover:underline dark:text-zinc-100 dark:hover:text-blue-400">
                          {p.title}
                        </Link>
                        <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">/p/{p.slug}</span>
                      </td>
                      <td className={`${table.td} hidden text-zinc-600 md:table-cell dark:text-zinc-400`}>{isPageLayout(p.layout) ? PAGE_LAYOUTS[p.layout].label : p.layout}</td>
                      <td className={table.td}>
                        <span className="flex flex-wrap gap-1.5">
                          <Badge tone={st.tone}>{st.text}</Badge>
                          {p.submittedAt && <Badge tone="blue">รออนุมัติ</Badge>}
                        </span>
                      </td>
                      <td className={`${table.td} hidden whitespace-nowrap text-zinc-600 sm:table-cell dark:text-zinc-400`}>{formatThaiDate(p.updatedAt, { short: true, time: true })}</td>
                      <td className={`${table.td} text-right`}>
                        {p.publishedAt && (
                          <a href={`/${schoolCode}/p/${p.slug}`} target="_blank" rel="noopener" className={btn("ghost", "sm")} title="ดูบนเว็บไซต์">
                            <AppIcon name="external" className="h-4 w-4" />
                            <span className="sr-only">ดูบนเว็บไซต์</span>
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
