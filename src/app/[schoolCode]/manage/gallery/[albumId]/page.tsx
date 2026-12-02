import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { mediaUrl } from "@/core/site/urls";
import { AppIcon } from "@/components/icons/registry";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteAlbum, photoAction } from "../actions";
import { AlbumForm, DrivePanel, MultiPhotoUploader } from "./album-client";

type Params = PageProps<"/[schoolCode]/manage/gallery/[albumId]">["params"];

export default function AlbumEditPage({ params }: PageProps<"/[schoolCode]/manage/gallery/[albumId]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <AlbumEdit params={params} />
    </Suspense>
  );
}

const dt = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

async function AlbumEdit({ params }: { params: Params }) {
  const { schoolCode, albumId } = await params;
  const { school, membership, session } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  if (!/^[0-9a-f-]{36}$/i.test(albumId)) notFound();
  const album = await tenantDb(school.id).album.findUnique({ where: { id: albumId }, include: { photos: { orderBy: { sortOrder: "asc" } } } });
  if (!album) notFound();
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  if (!isAdmin && album.createdById !== session.user.id) notFound();
  const cover = album.coverKey ?? album.photos[0]?.key;

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/${schoolCode}/manage/gallery`} className="inline-flex items-center gap-1 text-sm text-blue-700 dark:text-blue-400 underline">
          <AppIcon name="back" className="h-4 w-4" /> แกลเลอรี
        </Link>
        {album.status === "PUBLISHED" && (
          <Link href={`/${schoolCode}/gallery/${album.id}`} className="inline-flex items-center gap-1 text-sm text-blue-700 dark:text-blue-400 underline">
            <AppIcon name="external" className="h-4 w-4" /> ดูบนเว็บไซต์
          </Link>
        )}
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <AlbumForm
          schoolCode={schoolCode}
          isAdmin={isAdmin}
          album={{
            id: album.id,
            title: album.title,
            description: album.description,
            eventDate: album.eventDate ? album.eventDate.toISOString().slice(0, 10) : "",
            published: album.status === "PUBLISHED",
          }}
        />
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><AppIcon name="camera" className="h-5 w-5" /> อัปโหลดรูป</h2>
        <MultiPhotoUploader schoolCode={schoolCode} albumId={album.id} />
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><AppIcon name="folder" className="h-5 w-5" /> หรือดึงรูปจาก Google Drive</h2>
        <DrivePanel
          schoolCode={schoolCode}
          albumId={album.id}
          folderId={album.driveFolderId}
          syncedAt={album.driveSyncedAt ? dt.format(album.driveSyncedAt) : null}
          hasKey={Boolean(process.env.GOOGLE_API_KEY)}
        />
      </section>

      <section>
        <h2 className="mb-2 font-semibold">รูปในอัลบั้ม ({album.photos.length})</h2>
        {album.photos.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500">ยังไม่มีรูป</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {album.photos.map((p) => (
              <li key={p.id} className="group relative overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800">
                {/* eslint-disable-next-line @next/next/no-img-element -- our resized media */}
                <img src={mediaUrl(schoolCode, p.key)} alt="" className="aspect-square w-full object-cover" loading="lazy" />
                {p.key === cover && <span className="absolute left-2 top-2 rounded-full bg-blue-700 px-2 py-0.5 text-xs text-white">ปก</span>}
                {p.driveFileId && <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">Drive</span>}
                <form action={photoAction} className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent p-2 text-xs opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  <input type="hidden" name="schoolCode" value={schoolCode} />
                  <input type="hidden" name="albumId" value={album.id} />
                  <input type="hidden" name="photoId" value={p.id} />
                  <button name="intent" value="cover" className="rounded bg-white/90 px-2 py-1 text-zinc-900">ตั้งเป็นปก</button>
                  <ConfirmButton message="ลบรูปนี้?" name="intent" value="delete" className="rounded bg-red-600 px-2 py-1 text-white">
                    ลบ
                  </ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action={deleteAlbum} className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <input type="hidden" name="schoolCode" value={schoolCode} />
        <input type="hidden" name="albumId" value={album.id} />
        <ConfirmButton message="ลบอัลบั้มนี้และรูปทั้งหมดถาวร? กู้คืนไม่ได้" className="text-sm text-red-700 dark:text-red-400 underline">
          ลบอัลบั้มนี้
        </ConfirmButton>
      </form>
    </div>
  );
}
