import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { PageHeader } from "@/components/backoffice/page-header";
import { Card } from "@/components/backoffice/ui";
import { CreatePageForm } from "../create-form";

export default function NewPagePage({ params }: PageProps<"/[schoolCode]/manage/pages/new">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <NewPage params={params} />
    </Suspense>
  );
}

async function NewPage({ params }: { params: PageProps<"/[schoolCode]/manage/pages/new">["params"] }) {
  const { schoolCode } = await params;
  await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.pages) notFound();
  return (
    <div className="flex w-full max-w-2xl flex-col">
      <PageHeader back={{ href: `/${schoolCode}/manage/pages`, label: "หน้าเนื้อหาทั้งหมด" }} title="สร้างหน้าใหม่" description="ตั้งชื่อก่อน แล้วไปเขียนเนื้อหา — หน้าใหม่ยังไม่แสดงบนเว็บจนกว่าจะกดเผยแพร่" />
      <Card bodyClassName="p-5">
        <CreatePageForm schoolCode={schoolCode} />
      </Card>
    </div>
  );
}
