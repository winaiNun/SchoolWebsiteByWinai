import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { thaiDate } from "@/core/site/posts";
import { tenantPathSegment } from "@/core/district";
import type { PostStatus } from "@/generated/prisma/client";
import { STATUS_LABEL } from "@/core/site/post-status";
import { formatThaiDate } from "@/core/thai-date";
import { AppIcon } from "@/components/icons/registry";
import { PageHeader } from "@/components/backoffice/page-header";
import { btn } from "@/components/backoffice/styles";
import { Alert, EmptyState } from "@/components/backoffice/ui";
import {
  toggleCentralPostPickAction,
  toggleDistrictPostPickAction,
  toggleDistrictPostShareAction,
} from "./actions";


const SAVED_MSG: Record<string, string> = {
  DRAFT: "บันทึกร่างแล้ว",
  PENDING: "ส่งขออนุมัติแล้ว รอแอดมินโรงเรียนตรวจ",
  PUBLISHED: "เผยแพร่แล้ว",
  REJECTED: "ส่งกลับให้ผู้เขียนแก้ไขแล้ว",
  deleted: "ลบข่าวแล้ว",
};

const FILTERS: { key: string; label: string; statuses?: PostStatus[] }[] = [
  { key: "ALL", label: "ทั้งหมด" },
  { key: "PENDING", label: "รออนุมัติ", statuses: ["PENDING"] },
  { key: "PUBLISHED", label: "เผยแพร่แล้ว", statuses: ["PUBLISHED"] },
  { key: "DRAFT", label: "ร่าง / ส่งกลับ", statuses: ["DRAFT", "REJECTED"] },
];

export default function NewsAdminPage(props: PageProps<"/[schoolCode]/manage/news">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <NewsAdmin {...props} />
    </Suspense>
  );
}

async function NewsAdmin({ params, searchParams }: PageProps<"/[schoolCode]/manage/news">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const { school, membership, session } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.news) notFound();

  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const isDistrict = school.siteType === "EDUCATION_AREA";
  const filter = FILTERS.find((f) => f.key === sp.status) ?? FILTERS[0];
  const tdb = tenantDb(school.id);
  const pdb = platformDb();

  const [posts, centralPosts, centralPicks, districtPicks, parentSite] = await Promise.all([
    tdb.post.findMany({
      where: {
        ...(isAdmin ? {} : { authorId: session.user.id }),
        ...(filter.statuses ? { status: { in: filter.statuses } } : {}),
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: { author: { select: { name: true } } },
    }),
    isAdmin ? pdb.centralPost.findMany({ where: { published: true }, orderBy: { publishedAt: "desc" }, take: 30 }) : Promise.resolve([]),
    isAdmin ? tdb.schoolCentralPostPick.findMany({ where: { enabled: true }, select: { centralPostId: true } }) : Promise.resolve([]),
    isAdmin && school.parentSiteId
      ? tdb.schoolDistrictPostPick.findMany({ where: { enabled: true }, select: { districtPostId: true } })
      : Promise.resolve([]),
    isAdmin && school.parentSiteId
      ? pdb.school.findUnique({ where: { id: school.parentSiteId }, select: { id: true, code: true, slug: true, name: true } })
      : Promise.resolve(null),
  ]);

  const districtSharedPosts = parentSite
    ? await tenantDb(parentSite.id).post.findMany({
        where: { shareWithChildren: true, status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
        take: 30,
        select: { id: true, title: true, externalUrl: true, publishedAt: true, viewCount: true },
      })
    : [];

  const pickedCentralIds = new Set(centralPicks.map((p) => p.centralPostId));
  const pickedDistrictIds = new Set(districtPicks.map((p) => p.districtPostId));
  const parentSeg = parentSite ? tenantPathSegment(parentSite) : "";
  const saved = typeof sp.saved === "string" ? SAVED_MSG[sp.saved] : undefined;
  const now = new Date();
  const base = `/${school.code}/manage/news`;

  return (
    <div>
      <PageHeader
        title={isAdmin ? "ข่าวทั้งหมด" : "ข่าวของฉัน"}
        description={isAdmin ? "เขียน ตรวจ และเผยแพร่ข่าวประชาสัมพันธ์ของโรงเรียน" : "ข่าวที่คุณเขียน ส่งตรวจ และสถานะการเผยแพร่"}
        actions={
          <Link href={`${base}/new`} className={btn("primary")}>
            <AppIcon name="add" className="h-4 w-4" /> เขียนข่าว
          </Link>
        }
      />
      {saved && <Alert tone="success" className="mb-4">{saved}</Alert>}

      <nav className="mb-4 flex gap-1.5 overflow-x-auto pb-1 text-sm">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "ALL" ? base : `${base}?status=${f.key}`}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 font-medium transition-colors ${f.key === filter.key ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900" : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"}`}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {posts.length === 0 ? (
        <EmptyState icon="news" title="ยังไม่มีข่าวในหมวดนี้" description="เขียนข่าวใหม่ แล้วส่งตรวจหรือเผยแพร่ได้ทันที" />
      ) : (
        <ul className="divide-y divide-zinc-100 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
          {posts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/70">
              <Link href={`${base}/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.title}</p>
                  <p className="text-xs text-zinc-500">
                    {p.author.name} · {p.publishedAt ? `ประกาศ ${formatThaiDate(p.publishedAt, { short: true, time: true })}` : `แก้ไข ${thaiDate(p.updatedAt)}`}
                    {p.externalUrl && <span className="ml-1 inline-flex items-center gap-0.5 text-blue-700 dark:text-blue-400"><AppIcon name="external" className="h-3 w-3" /> ลิงก์ภายนอก</span>}
                  </p>
                </div>
                {p.status === "PUBLISHED" && p.publishedAt && p.publishedAt > now ? (
                  <span className="shrink-0 rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-800 dark:bg-violet-900 dark:text-violet-200">ตั้งเวลาเผยแพร่</span>
                ) : (
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${STATUS_LABEL[p.status].cls}`}>{STATUS_LABEL[p.status].text}</span>
                )}
              </Link>
              {isDistrict && isAdmin && p.status === "PUBLISHED" && (
                <form action={toggleDistrictPostShareAction.bind(null, school.code)} className="shrink-0">
                  <input type="hidden" name="postId" value={p.id} />
                  <input type="hidden" name="share" value={p.shareWithChildren ? "false" : "true"} />
                  <button
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      p.shareWithChildren
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "border-zinc-300 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {p.shareWithChildren ? "✓ แชร์ให้โรงเรียนแล้ว" : "+ แชร์ให้โรงเรียนในสังกัด"}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* ข่าวจากเขตพื้นที่ต้นสังกัด (สำหรับโรงเรียนที่สังกัดเขต) */}
      {isAdmin && parentSite && (
        <section className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/35 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-emerald-900 dark:text-emerald-200">
              ข่าวจากเขตพื้นที่ต้นสังกัด — {parentSite.name} ({districtSharedPosts.length})
            </h2>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              เลือกเปิดแสดงข่าวจากเขตพื้นที่ในแถบข่าวหน้าเว็บโรงเรียน (คลิกแล้วเปิดแท็บใหม่ไปหน้าข่าวต้นฉบับหรือ PDF โดยตรง)
            </p>
          </div>
          {districtSharedPosts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-emerald-300/70 bg-white/80 py-6 text-center text-xs text-zinc-500 dark:border-emerald-800 dark:bg-zinc-900/60">
              ยังไม่มีข่าวที่ {parentSite.name} แชร์ให้โรงเรียนในสังกัดในขณะนี้
            </p>
          ) : (
            <ul className="divide-y divide-emerald-100 overflow-hidden rounded-xl border border-emerald-200/80 bg-white dark:divide-zinc-800 dark:border-emerald-900/60 dark:bg-zinc-900">
              {districtSharedPosts.map((dp) => {
                const picked = pickedDistrictIds.has(dp.id);
                const href = dp.externalUrl ? `/${parentSeg}/news/${dp.id}/go` : `/${parentSeg}/news/${dp.id}`;
                return (
                  <li key={dp.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{dp.title}</p>
                      <p className="text-xs text-zinc-500">
                        {thaiDate(dp.publishedAt)} · อ่าน {dp.viewCount.toLocaleString("th-TH")}
                        {dp.externalUrl && " · ลิงก์ภายนอก / PDF"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        เปิดอ่าน ↗
                      </a>
                      <form action={toggleDistrictPostPickAction.bind(null, school.code)}>
                        <input type="hidden" name="districtPostId" value={dp.id} />
                        <input type="hidden" name="enable" value={picked ? "false" : "true"} />
                        <button
                          className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                            picked
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-emerald-700 text-white hover:bg-emerald-800"
                          }`}
                        >
                          {picked ? "✓ แสดงบนเว็บแล้ว (คลิกเพื่อซ่อน)" : "+ แสดงบนเว็บโรงเรียน"}
                        </button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* ข่าวประชาสัมพันธ์ส่วนกลาง (จากแอดมินใหญ่) */}
      {isAdmin && (
        <section className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50/35 p-5 dark:border-indigo-900/60 dark:bg-indigo-950/20">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-indigo-900 dark:text-indigo-200">
              ข่าวประชาสัมพันธ์ส่วนกลาง ({centralPosts.length})
            </h2>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              ข่าวประกาศระดับแพลตฟอร์ม / สพฐ. — เลือกเปิดแสดงบนแถบข่าวหน้าเว็บได้ทันที (เปิดแท็บใหม่ไปข่าวกลางหรือ PDF ตรง)
            </p>
          </div>
          {centralPosts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-indigo-300/70 bg-white/80 py-6 text-center text-xs text-zinc-500 dark:border-indigo-800 dark:bg-zinc-900/60">
              ยังไม่มีข่าวส่วนกลางในขณะนี้
            </p>
          ) : (
            <ul className="divide-y divide-indigo-100 overflow-hidden rounded-xl border border-indigo-200/80 bg-white dark:divide-zinc-800 dark:border-indigo-900/60 dark:bg-zinc-900">
              {centralPosts.map((cp) => {
                const picked = pickedCentralIds.has(cp.id);
                const href = cp.externalUrl ? `/central-news/${cp.id}/go` : `/central-news/${cp.id}`;
                return (
                  <li key={cp.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          {cp.category}
                        </span>
                        <p className="truncate font-medium">{cp.title}</p>
                      </div>
                      <p className="text-xs text-zinc-500">
                        {thaiDate(cp.publishedAt)} · อ่าน {cp.viewCount.toLocaleString("th-TH")}
                        {cp.externalUrl && " · ลิงก์ภายนอก / PDF"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        เปิดอ่าน ↗
                      </a>
                      <form action={toggleCentralPostPickAction.bind(null, school.code)}>
                        <input type="hidden" name="centralPostId" value={cp.id} />
                        <input type="hidden" name="enable" value={picked ? "false" : "true"} />
                        <button
                          className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                            picked
                              ? "bg-indigo-100 text-indigo-800 hover:bg-indigo-200 dark:bg-indigo-950 dark:text-indigo-300"
                              : "bg-indigo-700 text-white hover:bg-indigo-800"
                          }`}
                        >
                          {picked ? "✓ แสดงบนเว็บแล้ว (คลิกเพื่อซ่อน)" : "+ แสดงบนเว็บ"}
                        </button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
