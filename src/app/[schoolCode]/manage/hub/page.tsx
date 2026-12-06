import { Suspense } from "react";
import Link from "next/link";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { PageHeader } from "@/components/backoffice/page-header";
import { ViewSiteLink } from "@/components/view-site-link";
import { AppIcon } from "@/components/icons/registry";
import { btn } from "@/components/backoffice/styles";
import { CreateBoardForm } from "./hub-forms";
import { deleteTopicBoard } from "./actions";

export default function ManageHubIndexPage({ params }: PageProps<"/[schoolCode]/manage/hub">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[schoolCode]/manage/hub">["params"] }) {
  const { schoolCode } = await params;
  const { school, membership } = await requireSchoolMember(schoolCode);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const tdb = tenantDb(school.id);

  const [boards, slideshows] = await Promise.all([
    tdb.topicBoard.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      include: {
        slideshow: { select: { name: true } },
        _count: { select: { sections: true } },
      },
    }),
    isAdmin ? tdb.slideshow.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true } }) : Promise.resolve([]),
  ]);

  return (
    <div className="w-full max-w-5xl space-y-6">
      <PageHeader
        title="ศูนย์ข้อมูลและบอร์ดหัวข้อ"
        description={
          isAdmin
            ? "สร้างบอร์ดหัวข้อ (เช่น ประเมิน สมศ., ITA, รวมลิงก์) กำหนดรูปแบบการใส่ข้อมูล (ลิงก์, ป้ายภาพ, โฟลเดอร์ Google Drive) และสไลด์แบนเนอร์ส่วนหัว"
            : "เลือกบอร์ดเพื่อเพิ่มข้อมูลในหัวข้อที่ได้รับอนุญาต"
        }
        actions={<ViewSiteLink href={`/${school.code}/hub`}>ดูหน้ารวมศูนย์ข้อมูล</ViewSiteLink>}
      />

      {isAdmin && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-3 text-base font-semibold">สร้างศูนย์ข้อมูล / บอร์ดใหม่</h2>
          <CreateBoardForm schoolCode={school.code} slideshows={slideshows} />
        </section>
      )}

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-3 text-base font-semibold">บอร์ดทั้งหมด ({boards.length})</h2>
        {boards.length === 0 ? (
          <p className="text-sm text-zinc-500">ยังไม่มีบอร์ดหัวข้อ</p>
        ) : (
          <div className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {boards.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/${school.code}/manage/hub/${b.id}`}
                      className="text-base font-semibold text-blue-700 hover:underline dark:text-blue-400"
                    >
                      {b.title}
                    </Link>
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      /hub/{b.slug}
                    </span>
                    {!b.published && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        ซ่อนอยู่
                      </span>
                    )}
                  </div>
                  {b.description && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{b.description}</p>}
                  <p className="mt-1 text-xs text-zinc-500">
                    {b._count.sections} หัวข้อ
                    {b.slideshow ? ` · สไลด์ส่วนหัว: ${b.slideshow.name}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/${school.code}/manage/hub/${b.id}`} className={btn("primary", "sm")}>
                    <AppIcon name="settings" className="h-4 w-4" /> {isAdmin ? "จัดการหัวข้อและข้อมูล" : "เพิ่มข้อมูล"}
                  </Link>
                  <ViewSiteLink href={`/${school.code}/hub/${b.slug}`}>เปิดหน้าเว็บ</ViewSiteLink>
                  {isAdmin && (
                    <form action={deleteTopicBoard.bind(null, school.code)}>
                      <input type="hidden" name="id" value={b.id} />
                      <button className="px-2 py-1 text-xs font-medium text-red-600 hover:underline dark:text-red-400">ลบ</button>
                    </form>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
