import { Suspense } from "react";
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
import { PageHeader } from "@/components/backoffice/page-header";
import { btn } from "@/components/backoffice/styles";
import { Alert } from "@/components/backoffice/ui";

const fmt = new Intl.NumberFormat("th-TH");

export default function EditAnnouncementPage(props: PageProps<"/admin/announcements/[id]">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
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
    <div className="w-full max-w-4xl">
      <PageHeader
        back={{ href: "/admin/announcements", label: "ประกาศถึงโรงเรียน" }}
        title="แก้ไขประกาศ"
        description={`ตรงกลุ่มเป้าหมายตอนนี้ ${fmt.format(reach)} โรงเรียน (คำนวณจากค่าที่บันทึกแล้ว)`}
        actions={
          <form action={deleteAnnouncement}>
            <input type="hidden" name="id" value={a.id} />
            <ConfirmButton message="ลบประกาศนี้?" detail="สถิติการเห็น/กด และภาพของประกาศจะถูกลบด้วย กู้คืนไม่ได้" confirmText="ลบประกาศ" className={btn("danger", "sm")}>
              ลบประกาศ
            </ConfirmButton>
          </form>
        }
      />
      {created && <Alert tone="success" className="mb-4">สร้างประกาศแล้ว</Alert>}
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
    </div>
  );
}
