import { Suspense } from "react";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { thaiDate } from "@/core/site/posts";
import { PageHeader } from "@/components/backoffice/page-header";
import { CentralNewsManager } from "./central-news-manager";

export default function AdminCentralNewsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-zinc-500">กำลังโหลดข่าวส่วนกลาง…</p>}>
      <CentralNewsContent />
    </Suspense>
  );
}

async function CentralNewsContent() {
  await requireSuperAdmin();
  const rows = await platformDb().centralPost.findMany({
    orderBy: [{ publishedAt: "desc" }],
    take: 100,
  });

  const posts = rows.map((p) => ({
    id: p.id,
    title: p.title,
    category: p.category,
    body: p.body,
    externalUrl: p.externalUrl ?? "",
    coverKey: p.coverKey ?? "",
    coverUrl: p.coverKey
      ? p.coverKey.startsWith("/") || /^https?:\/\//i.test(p.coverKey)
        ? p.coverKey
        : `/platform-media/${p.coverKey}`
      : "",
    published: p.published,
    publishedAtLabel: thaiDate(p.publishedAt),
    viewCount: p.viewCount,
  }));

  return (
    <div className="max-w-6xl space-y-6">
      <PageHeader
        title="ข่าวประชาสัมพันธ์กลาง (Platform News)"
        description="เขียนข่าวกลางหรือลิงก์ PDF/ข่าว สพฐ. เพื่อให้ทุกโรงเรียนและเขตพื้นที่เลือกไปแสดงในแถบข่าวหน้าเว็บได้ทันที"
      />
      <CentralNewsManager posts={posts} />
    </div>
  );
}
