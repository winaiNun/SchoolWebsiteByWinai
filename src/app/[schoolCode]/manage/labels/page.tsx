import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { AppIcon } from "@/components/icons/registry";
import { LabelsForm } from "./labels-form";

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
    <div className="max-w-3xl">
      <h1 className="flex items-center gap-2 text-xl font-bold">
        <AppIcon name="tag" className="h-6 w-6 text-blue-700 dark:text-blue-400" /> ข้อความบนเว็บไซต์
      </h1>
      <p className="mb-5 mt-1 text-sm text-zinc-500">
        เปลี่ยนชื่อเมนู หัวข้อ (พร้อมไอคอนและสี) และข้อความที่ผู้เข้าชมเห็นได้ตามต้องการ เช่น “ข่าวล่าสุด” → “ข่าวจากโรงเรียน” · เว้นว่าง = ใช้ค่าเริ่มต้น
      </p>
      <LabelsForm schoolCode={schoolCode} schoolName={site.school.name} brandColor={site.settings.primaryColor} initial={site.settings.labels} />
    </div>
  );
}
