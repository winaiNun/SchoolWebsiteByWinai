import { Suspense } from "react";
import Link from "next/link";
import { requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { canAccessCentralMedia, getSchoolAccessContext } from "@/core/entitlements";
import { MEDIA_KINDS, centralMediaUrl, resolveSchoolMediaCoverUrl } from "@/core/media-library/meta";
import { PageHeader } from "@/components/backoffice/page-header";
import { ViewSiteLink } from "@/components/view-site-link";
import { AppIcon } from "@/components/icons/registry";
import { btn } from "@/components/backoffice/styles";
import { SchoolMediaForm } from "./school-media-form";
import { CentralMediaTable, SchoolMediaTable } from "./media-manage-tables";
import { adoptDistrictMediaItem, approveSchoolMediaItem, deleteSchoolMediaItem, rejectSchoolMediaItem } from "./actions";

export default function SchoolMediaManagePage({ params }: PageProps<"/[schoolCode]/manage/media-library">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

const APPROVAL_BADGE = {
  APPROVED: { label: "อนุมัติแล้ว", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
  PENDING: { label: "รออนุมัติ", cls: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300" },
  REJECTED: { label: "ส่งกลับแก้ไข", cls: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300" },
} as const;

async function Content({ params }: { params: PageProps<"/[schoolCode]/manage/media-library">["params"] }) {
  const { schoolCode } = await params;
  const { session, school, membership } = await requireSchoolMember(schoolCode);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const isDistrict = school.siteType === "EDUCATION_AREA";
  const tdb = tenantDb(school.id);
  const pdb = platformDb();

  const [access, ownItems, picks, centralItems, parentSite] = await Promise.all([
    getSchoolAccessContext(school.id),
    tdb.schoolMediaItem.findMany({ orderBy: [{ pinned: "desc" }, { createdAt: "desc" }] }),
    tdb.schoolCentralMediaPick.findMany({ orderBy: [{ pinned: "desc" }, { sortOrder: "asc" }] }),
    pdb.centralMediaItem.findMany({
      where: { published: true },
      orderBy: [{ accessTier: "asc" }, { createdAt: "desc" }],
    }),
    school.parentSiteId
      ? pdb.school.findUnique({ where: { id: school.parentSiteId }, select: { id: true, code: true, name: true } })
      : Promise.resolve(null),
  ]);

  const districtSharedItems = parentSite
    ? await tenantDb(parentSite.id).schoolMediaItem.findMany({
        where: { shareWithChildren: true, published: true, approvalStatus: "APPROVED" },
        orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
      })
    : [];
  const adoptedDistrictMediaIds = new Set(ownItems.map((i) => i.sourceMediaId).filter(Boolean));

  const creatorIds = Array.from(new Set(ownItems.map((i) => i.createdByUserId).filter((v): v is string => Boolean(v))));
  const creators = creatorIds.length
    ? await platformDb().user.findMany({ where: { id: { in: creatorIds } }, select: { id: true, name: true } })
    : [];
  const creatorMap = new Map(creators.map((u) => [u.id, u.name]));

  const pendingItems = ownItems.filter((i) => i.approvalStatus === "PENDING");
  const approvedItems = ownItems.filter((i) => i.approvalStatus === "APPROVED");
  const mySubmissions = ownItems.filter((i) => i.createdByUserId === session.user.id);
  const pickByCentralId = new Map(picks.map((p) => [p.centralMediaId, p]));

  return (
    <div className="w-full max-w-6xl space-y-6">
      <PageHeader
        title="คลังสื่อการเรียนรู้"
        description={
          isAdmin
            ? `แพ็กเกจปัจจุบัน: ${access.planName} · อนุมัติสื่อจากครู จัดการคลังสื่อของโรงเรียน ปักหมุด และเลือกสื่อจากส่วนกลาง`
            : "ส่งสื่อการเรียนรู้ให้แอดมินโรงเรียนตรวจสอบและเผยแพร่บนเว็บไซต์โรงเรียน"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Link href={`/${school.code}/manage/slideshows`} className={btn("secondary", "sm")}>
                <AppIcon name="film" className="h-4 w-4" /> แบนเนอร์สไลด์หน้าคลังสื่อ
              </Link>
            )}
            <ViewSiteLink href={`/${school.code}/resources`}>ดูหน้าคลังสื่อบนเว็บ</ViewSiteLink>
          </div>
        }
      />

      {/* 0. การ์ดสื่อรออนุมัติจากครู (สำหรับแอดมินโรงเรียน) */}
      {isAdmin && (
        <section
          className={`rounded-2xl border p-5 ${
            pendingItems.length > 0
              ? "border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30"
              : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AppIcon name="approved" className="h-5 w-5 text-amber-700 dark:text-amber-400" />
              <h2 className="text-base font-semibold">สื่อรออนุมัติจากครู ({pendingItems.length})</h2>
            </div>
            {pendingItems.length === 0 && (
              <span className="text-xs text-zinc-500 dark:text-zinc-400">ไม่มีสื่อค้างรออนุมัติในขณะนี้</span>
            )}
          </div>

          {pendingItems.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pendingItems.map((it) => {
                const kind = MEDIA_KINDS[it.kind];
                const author = it.createdByUserId ? creatorMap.get(it.createdByUserId) : null;
                return (
                  <article
                    key={it.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-amber-300/80 bg-white shadow-sm dark:border-amber-800/80 dark:bg-zinc-900"
                  >
                    {it.coverKey ? (
                      // eslint-disable-next-line @next/next/no-img-element -- school media
                      <img src={resolveSchoolMediaCoverUrl(it.coverKey, school.code) ?? ""} alt="" className="aspect-video w-full object-cover" />
                    ) : (
                      <div className="flex aspect-video items-center justify-center bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                        <AppIcon name={kind.icon} className="h-9 w-9" />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col gap-2 p-4">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                          รออนุมัติ
                        </span>
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {kind.label}
                        </span>
                      </div>
                      <h3 className="font-semibold leading-snug">{it.title}</h3>
                      {it.summary && <p className="line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">{it.summary}</p>}
                      <p className="text-xs text-zinc-500">
                        สื่อโดย: <b className="text-zinc-700 dark:text-zinc-300">{it.authorName || author || "ครูในโรงเรียน"}</b>
                        {it.subjectGroup ? ` · ${it.subjectGroup}` : ""}
                      </p>
                      <div className="mt-auto space-y-2 pt-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <form action={approveSchoolMediaItem.bind(null, school.code)}>
                            <input type="hidden" name="id" value={it.id} />
                            <button className={btn("primary", "sm")}>อนุมัติและเผยแพร่</button>
                          </form>
                          {it.externalUrl && (
                            <a
                              href={it.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={btn("secondary", "sm")}
                            >
                              ตรวจสื่อ
                            </a>
                          )}
                        </div>
                        <form action={rejectSchoolMediaItem.bind(null, school.code)} className="flex gap-1.5">
                          <input type="hidden" name="id" value={it.id} />
                          <input
                            name="reviewNote"
                            placeholder="หมายเหตุส่งกลับแก้ไข (ถ้ามี)"
                            className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                          />
                          <button className="rounded-lg border border-rose-300 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950">
                            ส่งกลับ
                          </button>
                        </form>
                        <div className="flex items-center justify-between gap-2 border-t border-zinc-200/70 pt-2 dark:border-zinc-800">
                          <details className="w-full">
                            <summary className="cursor-pointer text-xs font-medium text-blue-700 hover:underline dark:text-blue-400">
                              แก้ไขรายละเอียดสื่อ
                            </summary>
                            <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                              <SchoolMediaForm
                                schoolCode={school.code}
                                isAdmin
                                isDistrict={isDistrict}
                                initial={{
                                  id: it.id,
                                  title: it.title,
                                  summary: it.summary,
                                  authorName: it.authorName || author || null,
                                  kind: it.kind,
                                  subjectGroup: it.subjectGroup,
                                  gradeLevels: it.gradeLevels,
                                  tags: it.tags,
                                  externalUrl: it.externalUrl,
                                  cover: it.coverKey ? { key: it.coverKey, url: resolveSchoolMediaCoverUrl(it.coverKey, school.code) ?? "" } : null,
                                  shareWithChildren: it.shareWithChildren,
                                }}
                              />
                            </div>
                          </details>
                          <form action={deleteSchoolMediaItem.bind(null, school.code)} className="shrink-0 self-start">
                            <input type="hidden" name="id" value={it.id} />
                            <button className="text-xs font-medium text-red-600 hover:underline dark:text-red-400">ลบ</button>
                          </form>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 1. เพิ่มสื่อของโรงเรียน (พับเก็บได้สำหรับแอดมิน เพื่อไม่ให้หน้ายาว) */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        {isAdmin ? (
          <details>
            <summary className="flex cursor-pointer items-center gap-2 text-base font-semibold text-blue-700 dark:text-blue-400">
              <AppIcon name="add" className="h-5 w-5" /> เพิ่มสื่อการเรียนรู้ใหม่ของโรงเรียน
            </summary>
            <div className="mt-4">
              <SchoolMediaForm schoolCode={school.code} isAdmin isDistrict={isDistrict} />
            </div>
          </details>
        ) : (
          <>
            <h2 className="mb-1 text-base font-semibold">ส่งสื่อการเรียนรู้ใหม่ (รออนุมัติจากแอดมินโรงเรียน)</h2>
            <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">
              สื่อที่คุณส่งจะเข้าคิวให้แอดมินโรงเรียนตรวจสอบและกดเผยแพร่ขึ้นหน้าเว็บไซต์โรงเรียน
            </p>
            <SchoolMediaForm schoolCode={school.code} isAdmin={false} />
          </>
        )}
      </section>

      {/* 1.5 สำหรับครู: สถานะสื่อที่ตัวเองส่ง */}
      {!isAdmin && mySubmissions.length > 0 && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-base font-semibold">สื่อที่คุณส่งไว้ ({mySubmissions.length})</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mySubmissions.map((it) => {
              const kind = MEDIA_KINDS[it.kind];
              const badge = APPROVAL_BADGE[it.approvalStatus];
              return (
                <article
                  key={it.id}
                  className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-950/50"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className={`rounded-full px-2 py-0.5 font-medium ${badge.cls}`}>{badge.label}</span>
                    <span className="rounded-full bg-zinc-200/70 px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {kind.label}
                    </span>
                  </div>
                  <h3 className="font-semibold leading-snug">{it.title}</h3>
                  {it.reviewNote && (
                    <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                      หมายเหตุจากแอดมิน: {it.reviewNote}
                    </p>
                  )}
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <span className="text-xs text-zinc-500">
                      เข้าชม {it.viewCount.toLocaleString("th-TH")} · ถูกใจ {it.likeCount.toLocaleString("th-TH")}
                    </span>
                    {it.approvalStatus !== "APPROVED" && (
                      <form action={deleteSchoolMediaItem.bind(null, school.code)}>
                        <input type="hidden" name="id" value={it.id} />
                        <button className="text-xs font-medium text-red-600 hover:underline dark:text-red-400">ลบ</button>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. ตารางคลังสื่อของโรงเรียนที่อนุมัติแล้ว (แบบแถว + ค้นหา + เพจิเนชัน + ปักหมุด) */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-3 text-base font-semibold">คลังสื่อของโรงเรียนที่อนุมัติแล้ว ({approvedItems.length})</h2>
        <SchoolMediaTable
          schoolCode={school.code}
          isAdmin={isAdmin}
          items={approvedItems.map((it) => ({
            id: it.id,
            title: it.title,
            summary: it.summary,
            kind: it.kind,
            subjectGroup: it.subjectGroup,
            gradeLevels: it.gradeLevels,
            tags: it.tags,
            externalUrl: it.externalUrl,
            coverKey: it.coverKey,
            coverUrl: resolveSchoolMediaCoverUrl(it.coverKey, school.code),
            published: it.published,
            pinned: it.pinned,
            viewCount: it.viewCount,
            likeCount: it.likeCount,
            authorName: it.authorName || (it.createdByUserId ? (creatorMap.get(it.createdByUserId) ?? null) : null),
          }))}
        />
      </section>

      {/* 2.5 คลังสื่อจากเขตพื้นที่ต้นสังกัด (แสดงเฉพาะโรงเรียนที่ผูก parentSiteId) */}
      {isAdmin && parentSite && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/35 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-emerald-900 dark:text-emerald-200">
                สื่อการเรียนรู้จากเขตพื้นที่ต้นสังกัด ({districtSharedItems.length})
              </h2>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                สื่อและคู่มือที่ <b>{parentSite.name}</b> แชร์ให้โรงเรียนในสังกัด — กด “+ ดึงมาใช้” เพื่อนำขึ้นหน้าคลังสื่อของโรงเรียนทันที
              </p>
            </div>
          </div>
          {districtSharedItems.length === 0 ? (
            <p className="rounded-xl border border-dashed border-emerald-300/70 bg-white/80 py-6 text-center text-xs text-zinc-500 dark:border-emerald-800 dark:bg-zinc-900/60">
              ยังไม่มีสื่อที่ {parentSite.name} แชร์ให้โรงเรียนในสังกัดในขณะนี้
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {districtSharedItems.map((dm) => {
                const kind = MEDIA_KINDS[dm.kind];
                const cover = resolveSchoolMediaCoverUrl(dm.coverKey, parentSite.code);
                const adopted = adoptedDistrictMediaIds.has(dm.id);
                return (
                  <article
                    key={dm.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-emerald-200/80 bg-white shadow-sm dark:border-emerald-900/60 dark:bg-zinc-900"
                  >
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cover} alt="" className="h-28 w-full object-cover" />
                    ) : (
                      <div className="flex h-24 items-center justify-center bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                        <AppIcon name={kind.icon} className="h-7 w-7" />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col gap-1.5 p-3">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          {kind.label}
                        </span>
                        {dm.subjectGroup && (
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            {dm.subjectGroup}
                          </span>
                        )}
                      </div>
                      <h3 className="line-clamp-2 text-sm font-semibold">{dm.title}</h3>
                      {dm.summary && <p className="line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">{dm.summary}</p>}
                      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                        {dm.externalUrl && (
                          <a
                            href={dm.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                          >
                            เปิดดูสื่อ ↗
                          </a>
                        )}
                        {adopted ? (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            ✓ ดึงมาใช้แล้ว
                          </span>
                        ) : (
                          <form action={adoptDistrictMediaItem.bind(null, school.code)}>
                            <input type="hidden" name="districtMediaId" value={dm.id} />
                            <button className="rounded-lg bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800">
                              + ดึงมาใช้
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. ตารางคลังสื่อจากส่วนกลาง (แบบแถว + ค้นหา + กรอง + เพจิเนชัน) */}
      {isAdmin && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3">
            <h2 className="text-base font-semibold">คลังสื่อจากส่วนกลาง ({centralItems.length})</h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              เลือกสื่อจากส่วนกลางไปแสดงบนหน้าคลังสื่อของโรงเรียนได้ทันที · สื่อพรีเมียมที่ยังไม่เปิดสิทธิ์สามารถติดต่อผู้ดูแลแพลตฟอร์มเพื่อขอเปิดใช้งานได้
            </p>
          </div>
          <CentralMediaTable
            schoolCode={school.code}
            items={centralItems.map((it) => {
              const pick = pickByCentralId.get(it.id);
              return {
                id: it.id,
                title: it.title,
                summary: it.summary,
                kind: it.kind,
                subjectGroup: it.subjectGroup,
                gradeLevels: it.gradeLevels,
                accessTier: it.accessTier,
                previewUrl: it.previewUrl,
                coverUrl: it.coverKey ? centralMediaUrl(it.coverKey) : null,
                viewCount: it.viewCount,
                likeCount: it.likeCount,
                allowed: canAccessCentralMedia(access, it),
                pickId: pick?.id ?? null,
                picked: Boolean(pick?.enabled),
                pinned: Boolean(pick?.pinned),
              };
            })}
          />
        </section>
      )}
    </div>
  );
}
