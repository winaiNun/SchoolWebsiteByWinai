import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { tenantDb } from "@/core/tenant/db";
import { mediaUrl } from "@/core/site/urls";
import { thaiEventDate } from "@/core/gallery/service";
import { AppIcon } from "@/components/icons/registry";
import { CreateAlbumForm } from "./create-album-form";
import { PageHeader } from "@/components/backoffice/page-header";
import { Alert, Card, EmptyState } from "@/components/backoffice/ui";

export default function GalleryAdminPage(props: PageProps<"/[schoolCode]/manage/gallery">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <GalleryAdmin {...props} />
    </Suspense>
  );
}

async function GalleryAdmin({ params, searchParams }: PageProps<"/[schoolCode]/manage/gallery">) {
  const { schoolCode } = await params;
  const { deleted } = await searchParams;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.gallery) notFound();

  const albums = await tenantDb(school.id).album.findMany({
    orderBy: [{ eventDate: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    include: { _count: { select: { photos: true } }, photos: { orderBy: { sortOrder: "asc" }, take: 1, select: { key: true } } },
    take: 200,
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="แกลเลอรีภาพ" description="อัลบั้มภาพกิจกรรม อัปโหลดเองหรือซิงก์จากโฟลเดอร์ Google Drive" />
      {deleted && <Alert tone="success">ลบอัลบั้มแล้ว</Alert>}

      <Card title="สร้างอัลบั้มใหม่" icon="add">
        <CreateAlbumForm schoolCode={schoolCode} />
      </Card>

      {albums.length === 0 ? (
        <EmptyState icon="camera" title="ยังไม่มีอัลบั้ม" description="สร้างอัลบั้มแรกด้านบน แล้วอัปโหลดภาพกิจกรรมได้เลย" />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((a) => {
            const cover = a.coverKey ?? a.photos[0]?.key;
            return (
              <li key={a.id}>
                <Link href={`/${schoolCode}/manage/gallery/${a.id}`} className="group block overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:-translate-y-0.5 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex aspect-video items-center justify-center bg-zinc-100 dark:bg-zinc-800">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element -- our resized media
                      <img src={mediaUrl(schoolCode, cover)} alt="" className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <AppIcon name="camera" className="h-10 w-10 text-zinc-400" />
                    )}
                  </div>
                  <div className="p-3">
                    <p className="truncate font-medium">{a.title}</p>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
                      {a.eventDate && <span>{thaiEventDate.format(a.eventDate)}</span>}
                      <span>{a._count.photos} รูป</span>
                      {a.driveFolderId && <span className="inline-flex items-center gap-0.5"><AppIcon name="folder" className="h-3 w-3" /> Drive</span>}
                      <span className={`ml-auto rounded-full px-2 py-0.5 ${a.status === "PUBLISHED" ? "bg-green-100 text-green-800 dark:text-green-300" : "bg-zinc-100 text-zinc-600"}`}>
                        {a.status === "PUBLISHED" ? "เผยแพร่" : "ร่าง"}
                      </span>
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
