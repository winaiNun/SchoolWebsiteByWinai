import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { mediaUrl } from "@/core/site/urls";
import { TOPIC_IMAGE_ASPECTS, TOPIC_IMAGE_LAYOUTS, TOPIC_ITEM_MODES } from "@/core/topic-hub/meta";
import { PageHeader } from "@/components/backoffice/page-header";
import { ViewSiteLink } from "@/components/view-site-link";
import { AppIcon } from "@/components/icons/registry";
import { btn } from "@/components/backoffice/styles";
import { AddTopicItemForm, CreateSectionForm, EditBoardForm } from "../hub-forms";
import { approveTopicItem, deleteTopicItem, deleteTopicSection, rejectTopicItem, syncDriveTopicItem } from "../actions";

export default function ManageHubBoardPage({ params }: PageProps<"/[schoolCode]/manage/hub/[boardId]">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[schoolCode]/manage/hub/[boardId]">["params"] }) {
  const { schoolCode, boardId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(boardId)) notFound();
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const tdb = tenantDb(school.id);

  const [board, slideshows] = await Promise.all([
    tdb.topicBoard.findUnique({
      where: { id: boardId },
      include: {
        sections: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          include: {
            items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] },
          },
        },
      },
    }),
    isAdmin ? tdb.slideshow.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true } }) : Promise.resolve([]),
  ]);
  if (!board) notFound();

  const rootSections = board.sections.filter((s) => !s.parentId);
  const childrenOf = (pid: string) => board.sections.filter((s) => s.parentId === pid);
  const pendingItems = board.sections.flatMap((s) =>
    s.items.filter((i) => i.approvalStatus === "PENDING").map((i) => ({ ...i, sectionTitle: s.title, itemMode: s.itemMode })),
  );

  const renderSection = (s: (typeof board.sections)[number], depth = 0) => {
    const modeInfo = TOPIC_ITEM_MODES[s.itemMode];
    const canAdd = isAdmin || s.allowTeacher;
    const visibleItems = isAdmin
      ? s.items.filter((i) => i.approvalStatus === "APPROVED")
      : s.items.filter((i) => i.approvalStatus === "APPROVED" || i.createdByUserId === session.user.id);
    const kids = childrenOf(s.id);

    return (
      <div
        key={s.id}
        className={`rounded-2xl border p-4 sm:p-5 ${
          depth === 0
            ? "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            : "border-zinc-200/80 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/60"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <AppIcon name={modeInfo.icon} className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className={depth === 0 ? "text-base font-semibold" : "text-sm font-semibold"}>{s.title}</h3>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {modeInfo.label}
              </span>
              {s.itemMode === "IMAGE_LINK" && (
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {TOPIC_IMAGE_LAYOUTS[s.imageLayout].label} · แนะนำ {TOPIC_IMAGE_ASPECTS[s.imageAspect].recommended}
                </span>
              )}
              {s.allowTeacher && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  ครูใส่ข้อมูลได้
                </span>
              )}
            </div>
            {s.description && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{s.description}</p>}
          </div>
          {isAdmin && (
            <form action={deleteTopicSection.bind(null, school.code)}>
              <input type="hidden" name="id" value={s.id} />
              <input type="hidden" name="boardId" value={board.id} />
              <button className="text-xs font-medium text-red-600 hover:underline dark:text-red-400">ลบหัวข้อ</button>
            </form>
          )}
        </div>

        {/* รายการในหัวข้อนี้ */}
        {visibleItems.length > 0 && (
          <div className="mt-3 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {visibleItems.map((it) => {
              const cachedCount = Array.isArray(it.driveCache) ? it.driveCache.length : 0;
              return (
                <div key={it.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {it.imageKey && (
                      // eslint-disable-next-line @next/next/no-img-element -- school media
                      <img src={mediaUrl(school.code, it.imageKey)} alt="" className="h-10 w-16 shrink-0 rounded object-cover" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate font-medium">{it.title}</p>
                        {it.approvalStatus === "PENDING" && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            รออนุมัติ
                          </span>
                        )}
                        {it.approvalStatus === "REJECTED" && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                            ส่งกลับแก้ไข
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {it.authorName ? `โดย ${it.authorName}` : ""}
                        {it.driveFolderId ? `${it.authorName ? " · " : ""}Google Drive (${cachedCount} รายการในแคช)` : ""}
                        {!it.driveFolderId && it.url ? `${it.authorName ? " · " : ""}${it.url}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {it.driveFolderId && (
                      <form action={syncDriveTopicItem.bind(null, school.code)}>
                        <input type="hidden" name="id" value={it.id} />
                        <input type="hidden" name="boardId" value={board.id} />
                        <button className={btn("secondary", "sm")}>ซิงก์ Drive</button>
                      </form>
                    )}
                    {it.url && (
                      <a href={it.url} target="_blank" rel="noopener noreferrer" className={btn("secondary", "sm")}>
                        เปิด
                      </a>
                    )}
                    {(isAdmin || (it.createdByUserId === session.user.id && it.approvalStatus !== "APPROVED")) && (
                      <form action={deleteTopicItem.bind(null, school.code)}>
                        <input type="hidden" name="id" value={it.id} />
                        <input type="hidden" name="boardId" value={board.id} />
                        <button className="px-2 py-1 text-xs font-medium text-red-600 hover:underline dark:text-red-400">ลบ</button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ฟอร์มเพิ่มข้อมูลในหัวข้อนี้ */}
        {canAdd && (
          <details className="mt-3 rounded-xl border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
            <summary className="cursor-pointer text-xs font-semibold text-blue-700 dark:text-blue-400">
              + เพิ่มข้อมูลในหัวข้อนี้ ({modeInfo.label})
            </summary>
            <div className="mt-3">
              <AddTopicItemForm
                schoolCode={school.code}
                isAdmin={isAdmin}
                section={{
                  id: s.id,
                  itemMode: s.itemMode,
                  imageAspect: s.imageAspect,
                  requireApproval: s.requireApproval,
                }}
              />
            </div>
          </details>
        )}

        {/* หัวข้อย่อย */}
        {kids.length > 0 && <div className="mt-4 space-y-3 border-l-2 border-blue-200 pl-3 sm:pl-4 dark:border-blue-900">{kids.map((k) => renderSection(k, depth + 1))}</div>}
      </div>
    );
  };

  return (
    <div className="w-full max-w-5xl space-y-6">
      <PageHeader
        back={{ href: `/${school.code}/manage/hub`, label: "ศูนย์ข้อมูลทั้งหมด" }}
        title={board.title}
        description={board.description ?? `URL สาธารณะ: /${school.code}/hub/${board.slug}`}
        actions={<ViewSiteLink href={`/${school.code}/hub/${board.slug}`}>ดูหน้าสาธารณะ</ViewSiteLink>}
      />

      {/* รายการรออนุมัติจากครู */}
      {isAdmin && pendingItems.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50/60 p-5 dark:border-amber-800 dark:bg-amber-950/30">
          <h2 className="mb-3 text-base font-semibold">รายการรออนุมัติจากครู ({pendingItems.length})</h2>
          <div className="space-y-2.5">
            {pendingItems.map((it) => (
              <div
                key={it.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white p-3 dark:border-amber-900 dark:bg-zinc-900"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{it.title}</p>
                  <p className="text-xs text-zinc-500">
                    หัวข้อ: {it.sectionTitle} · โดย {it.authorName ?? "ครู"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {it.url && (
                    <a href={it.url} target="_blank" rel="noopener noreferrer" className={btn("secondary", "sm")}>
                      ตรวจลิงก์
                    </a>
                  )}
                  <form action={approveTopicItem.bind(null, school.code)}>
                    <input type="hidden" name="id" value={it.id} />
                    <input type="hidden" name="boardId" value={board.id} />
                    <button className={btn("primary", "sm")}>อนุมัติ</button>
                  </form>
                  <form action={rejectTopicItem.bind(null, school.code)}>
                    <input type="hidden" name="id" value={it.id} />
                    <input type="hidden" name="boardId" value={board.id} />
                    <button className="rounded-lg border border-rose-300 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400">
                      ส่งกลับ
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ตั้งค่าบอร์ด + สไลด์ส่วนหัว */}
      {isAdmin && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-zinc-700 dark:text-zinc-200">
              ตั้งค่าบอร์ดและสไลด์แบนเนอร์ส่วนหัว
            </summary>
            <div className="mt-4">
              <EditBoardForm schoolCode={school.code} board={board} slideshows={slideshows} />
            </div>
          </details>
        </section>
      )}

      {/* เพิ่มหัวข้อ / หัวข้อย่อย */}
      {isAdmin && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-3 text-base font-semibold">เพิ่มหัวข้อ / หัวข้อย่อยใหม่</h2>
          <CreateSectionForm
            schoolCode={school.code}
            boardId={board.id}
            parentOptions={rootSections.map((s) => ({ id: s.id, title: s.title }))}
          />
        </section>
      )}

      {/* แสดงโครงสร้างหัวข้อทั้งหมด */}
      <div className="space-y-4">
        {rootSections.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">
            ยังไม่มีหัวข้อในบอร์ดนี้ — แอดมินสามารถสร้างหัวข้อแรกจากฟอร์มด้านบนได้เลย
          </p>
        ) : (
          rootSections.map((s) => renderSection(s, 0))
        )}
      </div>
    </div>
  );
}
