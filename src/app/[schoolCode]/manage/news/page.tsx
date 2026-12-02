import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { tenantDb } from "@/core/tenant/db";
import { thaiDate } from "@/core/site/posts";
import type { PostStatus } from "@/generated/prisma/client";
import { STATUS_LABEL } from "@/core/site/post-status";
import { formatThaiDate } from "@/core/thai-date";
import { AppIcon } from "@/components/icons/registry";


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
  const filter = FILTERS.find((f) => f.key === sp.status) ?? FILTERS[0];
  const posts = await tenantDb(school.id).post.findMany({
    where: {
      ...(isAdmin ? {} : { authorId: session.user.id }),
      ...(filter.statuses ? { status: { in: filter.statuses } } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { author: { select: { name: true } } },
  });
  const saved = typeof sp.saved === "string" ? SAVED_MSG[sp.saved] : undefined;
  const now = new Date();
  const base = `/${school.code}/manage/news`;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">{isAdmin ? "ข่าวทั้งหมด" : "ข่าวของฉัน"}</h1>
        <Link href={`${base}/new`} className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">
          + เขียนข่าว
        </Link>
      </div>
      {saved && <p className="mb-3 rounded-md bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">{saved}</p>}

      <nav className="mb-3 flex gap-1 overflow-x-auto text-sm">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "ALL" ? base : `${base}?status=${f.key}`}
            className={`shrink-0 rounded-full px-3 py-1 ${f.key === filter.key ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "bg-white hover:bg-zinc-100 dark:bg-zinc-900"}`}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {posts.length === 0 ? (
        <p className="rounded-xl border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">ไม่มีข่าว</p>
      ) : (
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`${base}/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800">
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
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
