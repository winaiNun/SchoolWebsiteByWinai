import { Suspense } from "react";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { mediaUrl } from "@/core/site/urls";
import { PageHeader } from "@/components/backoffice/page-header";
import { PopupsManager, type ManagedPopup } from "./popups-manager";
import type { PopupAspectRatio, PopupFrequency, PopupMediaKind } from "@/core/popups/meta";

export default function ManagePopupsPage({ params }: PageProps<"/[schoolCode]/manage/popups">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <PopupsContent params={params} />
    </Suspense>
  );
}

async function PopupsContent({ params }: { params: PageProps<"/[schoolCode]/manage/popups">["params"] }) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const rows = await tenantDb(school.id).schoolPopup.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  const items: ManagedPopup[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    mediaKind: r.mediaKind as PopupMediaKind,
    imageKey: r.imageKey,
    imageUrl: r.imageKey ? mediaUrl(school.code, r.imageKey) : null,
    videoKey: r.videoKey,
    videoUrl: r.videoKey ? mediaUrl(school.code, r.videoKey) : null,
    youtubeUrl: r.youtubeUrl,
    aspectRatio: r.aspectRatio as PopupAspectRatio,
    linkUrl: r.linkUrl,
    linkLabel: r.linkLabel,
    frequency: r.frequency as PopupFrequency,
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    active: r.active,
    shareWithChildren: r.shareWithChildren,
  }));

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="ป๊อปอัปแนะนำตอนเปิดหน้าเว็บ"
        description="แสดงโปสเตอร์ประกาศ วิดีโอสั้น (MP4/WebM) หรือ YouTube / Shorts รองรับหลายสัดส่วนและมือถือ กำหนดวันเปิด–ปิดอัตโนมัติ"
      />
      <PopupsManager schoolCode={schoolCode} isDistrict={school.siteType === "EDUCATION_AREA"} items={items} />
    </div>
  );
}
