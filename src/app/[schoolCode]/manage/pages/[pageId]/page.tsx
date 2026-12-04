import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { formatThaiDate } from "@/core/thai-date";
import { sanitizeDoc } from "@/core/content/doc";
import { isPageHeader, isPageLayout } from "@/core/pages/shared";
import { PAGES_MODULE } from "@/core/pages/publish";
import type { PageSnapshot } from "@/core/pages";
import { AppIcon } from "@/components/icons/registry";
import { ConfirmButton } from "@/components/confirm-button";
import { ViewSiteLink } from "@/components/view-site-link";
import { PageHeader } from "@/components/backoffice/page-header";
import { Alert, Badge, Card } from "@/components/backoffice/ui";
import { btn, input } from "@/components/backoffice/styles";
import { PageForm } from "../page-form";
import { decideSubmission, deletePage, restoreRevision, unpublishPage, withdrawSubmission } from "../actions";
import { pageStatus } from "../status";

export default function EditPagePage(props: PageProps<"/[schoolCode]/manage/pages/[pageId]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <EditPage {...props} />
    </Suspense>
  );
}

const Hidden = ({ schoolCode, pageId }: { schoolCode: string; pageId: string }) => (
  <>
    <input type="hidden" name="schoolCode" value={schoolCode} />
    <input type="hidden" name="pageId" value={pageId} />
  </>
);

async function EditPage({ params, searchParams }: PageProps<"/[schoolCode]/manage/pages/[pageId]">) {
  const { schoolCode, pageId } = await params;
  const sp = await searchParams;
  const { school, session, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const site = await getSite(schoolCode);
  if (!site?.modules.pages || !/^[0-9a-f-]{36}$/i.test(pageId)) notFound();
  const tdb = tenantDb(school.id);
  const page = await tdb.page.findUnique({ where: { id: pageId } });
  if (!page || (!isAdmin && page.ownerId !== session.user.id)) notFound();

  const [revisions, lastApproval] = await Promise.all([
    tdb.pageRevision.findMany({ where: { pageId: page.id }, orderBy: { createdAt: "desc" }, select: { id: true, createdAt: true, createdById: true, snapshot: true } }),
    tdb.approval.findFirst({ where: { module: PAGES_MODULE, refId: page.id }, orderBy: { createdAt: "desc" }, select: { status: true, comment: true, decidedAt: true } }),
  ]);
  const userIds = [...new Set([page.submittedById, page.ownerId, ...revisions.map((r) => r.createdById)].filter((x): x is string => Boolean(x)))];
  const names = new Map((await tdb.membership.findMany({ where: { userId: { in: userIds } }, select: { userId: true, user: { select: { name: true } } } })).map((m) => [m.userId, m.user.name]));
  const st = pageStatus(page);
  const publicUrl = `/${schoolCode}/p/${page.slug}`;
  const rejected = !page.submittedAt && lastApproval?.status === "REJECTED" ? lastApproval : null;
  // side-menu layout needs the page inside a dropdown / mega menu group
  const inMenuGroup = (site.settings.navMenu?.items ?? []).some(
    (it) => (it.kind === "dropdown" && it.links.some((l) => l.target === `page:${page.id}`)) || (it.kind === "mega" && it.columns.some((c) => c.links.some((l) => l.target === `page:${page.id}`))),
  );

  return (
    <div className="flex w-full flex-col">
      <PageHeader
        back={{ href: `/${schoolCode}/manage/pages`, label: "หน้าเนื้อหาทั้งหมด" }}
        title={page.title}
        badge={
          <>
            <Badge tone={st.tone}>{st.text}</Badge>
            {page.submittedAt && <Badge tone="blue">รออนุมัติ</Badge>}
          </>
        }
        description={page.publishedAt ? `เผยแพร่ล่าสุด ${formatThaiDate(page.publishedAt, { short: true, time: true })}` : "ผู้เข้าชมยังไม่เห็นหน้านี้ จนกว่าจะเผยแพร่"}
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
          {isAdmin ? "สร้างหน้าแล้ว — เขียนเนื้อหา เลือกรูปแบบ แล้วกด “เผยแพร่” เมื่อพร้อม" : "สร้างหน้าแล้ว — เขียนเนื้อหา แล้วกด “บันทึกและส่งขออนุมัติ” เมื่อพร้อม แอดมินจะตรวจและเผยแพร่ให้"}
        </Alert>
      )}
      {sp.unpublished && (
        <Alert tone="info" className="mb-4">
          ยกเลิกการเผยแพร่แล้ว — ผู้เข้าชมเปิดหน้านี้ไม่ได้ เนื้อหายังอยู่ครบ
        </Alert>
      )}
      {sp.approved && <Alert tone="success" className="mb-4">อนุมัติแล้ว — ฉบับที่ส่งมาเผยแพร่บนเว็บไซต์แล้ว</Alert>}
      {sp.rejected && <Alert tone="info" className="mb-4">ส่งกลับให้แก้ไขแล้ว — ผู้ส่งจะเห็นความเห็นในหน้านี้</Alert>}
      {sp.restored && (
        <Alert tone="success" className="mb-4">
          นำฉบับเก่ากลับมาเป็นฉบับร่างแล้ว — ตรวจดูแล้ว{isAdmin ? "กด “บันทึกและเผยแพร่” " : "ส่งขออนุมัติ "}เพื่อให้ผู้เข้าชมเห็น
        </Alert>
      )}

      {page.submittedAt &&
        (isAdmin ? (
          <Card title="มีฉบับส่งขออนุมัติ" className="mb-5 lg:max-w-[calc(100%-21.25rem)]" bodyClassName="flex flex-col gap-3 p-5">
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              {names.get(page.submittedById ?? "") ?? "ครู"} ส่งเมื่อ {formatThaiDate(page.submittedAt, { short: true, time: true })} · อนุมัติแล้วจะเผยแพร่ <strong>ฉบับที่ส่งมา</strong> (ไม่ใช่ฉบับร่างในตัวแก้ไขด้านล่าง ถ้ามีการแก้หลังส่ง)
            </p>
            <form action={decideSubmission} className="flex flex-col gap-3">
              <Hidden schoolCode={schoolCode} pageId={page.id} />
              <textarea name="comment" rows={2} maxLength={1000} placeholder="ความเห็นถึงผู้ส่ง (ไม่บังคับ — ควรใส่เมื่อส่งกลับให้แก้)" className={`${input} h-auto py-2`} />
              <div className="flex flex-wrap gap-2">
                <a href={`${publicUrl}?preview=submitted`} target="_blank" rel="noopener" className={btn("secondary")}>
                  <AppIcon name="eye" className="h-4 w-4" /> ดูฉบับที่ส่งมา
                </a>
                <button name="decision" value="approve" className={btn("primary")}>
                  <AppIcon name="check" className="h-4 w-4" /> อนุมัติและเผยแพร่
                </button>
                <button name="decision" value="reject" className={btn("secondary")}>
                  <AppIcon name="back" className="h-4 w-4" /> ส่งกลับให้แก้ไข
                </button>
              </div>
            </form>
          </Card>
        ) : (
          <Alert tone="info" className="mb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>ส่งขออนุมัติแล้วเมื่อ {formatThaiDate(page.submittedAt, { short: true, time: true })} — รอแอดมินตรวจ · แก้ต่อได้ แต่ต้องกดส่งใหม่เพื่อให้ฉบับใหม่ถูกตรวจ</span>
              <span className="flex gap-2">
                <a href={`${publicUrl}?preview=submitted`} target="_blank" rel="noopener" className={btn("secondary", "sm")}>
                  ดูฉบับที่ส่ง
                </a>
                <form action={withdrawSubmission}>
                  <Hidden schoolCode={schoolCode} pageId={page.id} />
                  <button className={btn("ghost", "sm")}>ยกเลิกการส่ง</button>
                </form>
              </span>
            </div>
          </Alert>
        ))}
      {rejected && (
        <Alert tone="warning" className="mb-4">
          แอดมินส่งกลับให้แก้ไข{rejected.decidedAt ? ` (${formatThaiDate(rejected.decidedAt, { short: true, time: true })})` : ""}
          {rejected.comment ? `: “${rejected.comment}”` : " — ไม่มีความเห็นเพิ่มเติม"}
        </Alert>
      )}

      <PageForm
        schoolCode={schoolCode}
        isAdmin={isAdmin}
        inMenuGroup={inMenuGroup}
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
          toc: page.toc,
          published: Boolean(page.publishedAt),
        }}
      />

      <Card
        title="ประวัติการเผยแพร่"
        description={`เก็บ ${revisions.length ? `${revisions.length} ครั้งล่าสุด (สูงสุด 20)` : "ทุกครั้งที่เผยแพร่ (สูงสุด 20 ครั้ง)"} — นำฉบับเก่ากลับมาเป็นร่างได้ แล้วค่อยเผยแพร่อีกครั้ง`}
        className="mt-8 lg:max-w-[calc(100%-21.25rem)]"
        bodyClassName="p-0"
      >
        {revisions.length === 0 ? (
          <p className="p-5 text-sm text-zinc-500 dark:text-zinc-400">ยังไม่เคยเผยแพร่</p>
        ) : (
          <ol className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {revisions.map((r, i) => {
              const live = i === 0 && Boolean(page.publishedAt);
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {formatThaiDate(r.createdAt, { short: true, time: true })}
                      {live && <Badge tone="green">ฉบับที่ผู้เข้าชมเห็น</Badge>}
                    </p>
                    <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {(r.snapshot as PageSnapshot).title} · {names.get(r.createdById ?? "") ?? "—"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <a href={`${publicUrl}?rev=${r.id}`} target="_blank" rel="noopener" className={btn("ghost", "sm")}>
                      <AppIcon name="eye" className="h-4 w-4" /> ดู
                    </a>
                    <form action={restoreRevision}>
                      <Hidden schoolCode={schoolCode} pageId={page.id} />
                      <input type="hidden" name="revisionId" value={r.id} />
                      <ConfirmButton
                        message="นำฉบับนี้กลับมาเป็นฉบับร่าง?"
                        detail="ฉบับร่างปัจจุบันในตัวแก้ไขจะถูกแทนที่ (ถ้ายังไม่เคยเผยแพร่จะหายไป) — ผู้เข้าชมยังเห็นฉบับเดิมจนกว่าจะเผยแพร่"
                        confirmText="นำกลับมา"
                        tone="warning"
                        icon="back"
                        className={btn("secondary", "sm")}
                      >
                        นำกลับมาแก้
                      </ConfirmButton>
                    </form>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      {(isAdmin || !page.publishedAt) && (
        <Card title="จัดการหน้า" className="mt-8 lg:max-w-[calc(100%-21.25rem)]" bodyClassName="flex flex-wrap gap-3 p-5">
          {isAdmin && page.publishedAt && (
            <form action={unpublishPage}>
              <Hidden schoolCode={schoolCode} pageId={page.id} />
              <ConfirmButton message="ยกเลิกการเผยแพร่หน้านี้?" detail="ผู้เข้าชมจะเปิดหน้านี้ไม่ได้ (ลิงก์ในเมนูจะเสีย) เนื้อหายังอยู่ เผยแพร่ใหม่ได้ทุกเมื่อ" confirmText="ยกเลิกเผยแพร่" tone="warning" icon="eye" className={btn("secondary")}>
                ยกเลิกการเผยแพร่
              </ConfirmButton>
            </form>
          )}
          <form action={deletePage}>
            <Hidden schoolCode={schoolCode} pageId={page.id} />
            <ConfirmButton message={`ลบหน้า “${page.title}”?`} detail="ลบทั้งฉบับร่าง ฉบับที่เผยแพร่ และประวัติ รวมถึงรูปที่ไม่มีที่อื่นใช้ — กู้คืนไม่ได้" confirmText="ลบหน้า" className={btn("danger")}>
              ลบหน้านี้
            </ConfirmButton>
          </form>
        </Card>
      )}
    </div>
  );
}
