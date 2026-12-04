import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { formatThaiDate } from "@/core/thai-date";
import { sanitizeDoc } from "@/core/content/doc";
import { isPageHeader, isPageLayout } from "@/core/pages/shared";
import { AppIcon } from "@/components/icons/registry";
import { ConfirmButton } from "@/components/confirm-button";
import { ViewSiteLink } from "@/components/view-site-link";
import { PageHeader } from "@/components/backoffice/page-header";
import { Alert, Badge, Card } from "@/components/backoffice/ui";
import { btn } from "@/components/backoffice/styles";
import { PageForm } from "../page-form";
import { deletePage, unpublishPage } from "../actions";
import { pageStatus } from "../status";

export default function EditPagePage(props: PageProps<"/[schoolCode]/manage/pages/[pageId]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <EditPage {...props} />
    </Suspense>
  );
}

async function EditPage({ params, searchParams }: PageProps<"/[schoolCode]/manage/pages/[pageId]">) {
  const { schoolCode, pageId } = await params;
  const sp = await searchParams;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.pages || !/^[0-9a-f-]{36}$/i.test(pageId)) notFound();
  const page = await tenantDb(school.id).page.findUnique({ where: { id: pageId } });
  if (!page) notFound();
  const st = pageStatus(page);
  const publicUrl = `/${schoolCode}/p/${page.slug}`;

  return (
    <div className="flex w-full flex-col">
      <PageHeader
        back={{ href: `/${schoolCode}/manage/pages`, label: "หน้าเนื้อหาทั้งหมด" }}
        title={page.title}
        badge={<Badge tone={st.tone}>{st.text}</Badge>}
        description={page.publishedAt ? `เผยแพร่ล่าสุด ${formatThaiDate(page.publishedAt, { short: true, time: true })}` : "ผู้เข้าชมยังไม่เห็นหน้านี้ จนกว่าจะกดเผยแพร่"}
        actions={
          <>
            <a href={`${publicUrl}?preview=1`} target="_blank" rel="noopener" className={btn("secondary")}>
              <AppIcon name="eye" className="h-4 w-4" /> ดูตัวอย่าง
            </a>
            {page.publishedAt && <ViewSiteLink href={publicUrl}>ดูบนเว็บไซต์</ViewSiteLink>}
          </>
        }
      />
      {sp.created && (
        <Alert tone="success" className="mb-4">
          สร้างหน้าแล้ว — เขียนเนื้อหา เลือกรูปแบบ แล้วกด “เผยแพร่” เมื่อพร้อม
        </Alert>
      )}
      {sp.unpublished && (
        <Alert tone="info" className="mb-4">
          ยกเลิกการเผยแพร่แล้ว — ผู้เข้าชมเปิดหน้านี้ไม่ได้ เนื้อหายังอยู่ครบ
        </Alert>
      )}

      <PageForm
        schoolCode={schoolCode}
        page={{
          id: page.id,
          slug: page.slug,
          title: page.title,
          summary: page.summary ?? "",
          content: sanitizeDoc(page.content, schoolCode, { html: "keep" }),
          cover: page.coverKey ? { key: page.coverKey, url: mediaUrl(schoolCode, page.coverKey) } : null,
          layout: isPageLayout(page.layout) ? page.layout : "standard",
          header: isPageHeader(page.header) ? page.header : "plain",
          showUpdated: page.showUpdated,
          published: Boolean(page.publishedAt),
        }}
      />

      <Card title="จัดการหน้า" className="mt-8 lg:max-w-[calc(100%-21.25rem)]" bodyClassName="flex flex-wrap gap-3 p-5">
        {page.publishedAt && (
          <form action={unpublishPage}>
            <input type="hidden" name="schoolCode" value={schoolCode} />
            <input type="hidden" name="pageId" value={page.id} />
            <ConfirmButton message="ยกเลิกการเผยแพร่หน้านี้?" detail="ผู้เข้าชมจะเปิดหน้านี้ไม่ได้ (ลิงก์ในเมนูจะเสีย) เนื้อหายังอยู่ เผยแพร่ใหม่ได้ทุกเมื่อ" confirmText="ยกเลิกเผยแพร่" tone="warning" icon="eye" className={btn("secondary")}>
              ยกเลิกการเผยแพร่
            </ConfirmButton>
          </form>
        )}
        <form action={deletePage}>
          <input type="hidden" name="schoolCode" value={schoolCode} />
          <input type="hidden" name="pageId" value={page.id} />
          <ConfirmButton message={`ลบหน้า “${page.title}”?`} detail="ลบทั้งฉบับร่าง ฉบับที่เผยแพร่ และประวัติ รวมถึงรูปที่ไม่มีที่อื่นใช้ — กู้คืนไม่ได้" confirmText="ลบหน้า" className={btn("danger")}>
            ลบหน้านี้
          </ConfirmButton>
        </form>
      </Card>
    </div>
  );
}
