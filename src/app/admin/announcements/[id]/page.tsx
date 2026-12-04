import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { platformMediaUrl } from "@/core/announcements/meta";
import { targetSchoolsWhere } from "@/core/announcements/service";
import { toBangkokLocal } from "@/core/thai-date";
import { ConfirmButton } from "@/components/confirm-button";
import { AnnouncementForm } from "../announcement-form";
import { loadTargetChoices } from "../form-data";
import { deleteAnnouncement } from "../actions";

const fmt = new Intl.NumberFormat("th-TH");

export default function EditAnnouncementPage(props: PageProps<"/admin/announcements/[id]">) {
  return (
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/admin/announcements/[id]">) {
  await requireSuperAdmin();
  const { id } = await params;
  const created = (await searchParams).created === "1";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const pdb = platformDb();
  const a = await pdb.announcement.findUnique({ where: { id } });
  if (!a) notFound();
  const [choices, reach] = await Promise.all([loadTargetChoices(), pdb.school.count({ where: targetSchoolsWhere(a) })]);

  const linkKind = !a.link ? "none" : a.link.startsWith("manage:") ? "manage" : "external";
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 p-6">
      <BackLink href="/admin/announcements">ประกาศถึงโรงเรียน</BackLink>
      <div className="mb-4 mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">แก้ไขประกาศ</h1>
          <p className="text-sm text-zinc-500">ตรงกลุ่มเป้าหมายตอนนี้ {fmt.format(reach)} โรงเรียน (คำนวณจากค่าที่บันทึกแล้ว)</p>
        </div>
        <form action={deleteAnnouncement}>
          <input type="hidden" name="id" value={a.id} />
          <ConfirmButton message="ลบประกาศนี้?" detail="สถิติการเห็น/กด และภาพของประกาศจะถูกลบด้วย กู้คืนไม่ได้" confirmText="ลบประกาศ" className="text-sm text-red-700 hover:underline dark:text-red-400">
            ลบประกาศ
          </ConfirmButton>
        </form>
      </div>
      {created && <p className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800 dark:bg-green-950 dark:text-green-300">✓ สร้างประกาศแล้ว</p>}
      <AnnouncementForm
        values={{
          id: a.id,
          title: a.title,
          body: a.body,
          image: a.imageKey ? { key: a.imageKey, url: platformMediaUrl(a.imageKey) } : null,
          buttonText: a.buttonText ?? "",
          linkKind,
          manageTarget: linkKind === "manage" ? a.link!.slice(7) : "modules",
          externalUrl: linkKind === "external" ? a.link! : "",
          published: a.published,
          startsAt: a.startsAt ? toBangkokLocal(a.startsAt) : null,
          endsAt: a.endsAt ? toBangkokLocal(a.endsAt) : null,
          priority: a.priority,
          dismissible: a.dismissible,
          audience: a.audience,
          provinceCodes: a.provinceCodes,
          areaIds: a.areaIds,
          affiliations: a.affiliations,
          missingModule: a.missingModule ?? "",
        }}
        {...choices}
      />
    </main>
  );
}
