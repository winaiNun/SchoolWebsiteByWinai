import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { LabelsForm } from "./labels-form";
import { PageHeader } from "@/components/backoffice/page-header";

export default function LabelsPage({ params }: PageProps<"/[schoolCode]/manage/labels">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Labels params={params} />
    </Suspense>
  );
}

async function Labels({ params }: { params: PageProps<"/[schoolCode]/manage/labels">["params"] }) {
  const { schoolCode } = await params;
  await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site) notFound();

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="ข้อความและสีหัวข้อ"
        description="เปลี่ยนชื่อเมนู หัวข้อ (พร้อมไอคอนและสี) และข้อความที่ผู้เข้าชมเห็นได้ตามต้องการ เช่น “ข่าวล่าสุด” → “ข่าวจากโรงเรียน” · เว้นว่าง = ใช้ค่าเริ่มต้น"
      />
      <LabelsForm schoolCode={schoolCode} schoolName={site.school.name} brandColor={site.settings.primaryColor} initial={site.settings.labels} />
    </div>
  );
}
