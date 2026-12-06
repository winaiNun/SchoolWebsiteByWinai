import { Suspense } from "react";
import { requireSchoolMember } from "@/core/auth/session";
import { PostForm } from "../post-form";
import { PageHeader } from "@/components/backoffice/page-header";
import { getParentDistrict } from "@/core/district";

export default function NewPostPage({ params }: PageProps<"/[schoolCode]/manage/news/new">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <NewPost params={params} />
    </Suspense>
  );
}

async function NewPost({ params }: { params: PageProps<"/[schoolCode]/manage/news/new">["params"] }) {
  const { schoolCode } = await params;
  const { school, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const parentDistrict = await getParentDistrict(school.parentSiteId);
  return (
    <div className="max-w-4xl">
      <PageHeader back={{ href: `/${schoolCode}/manage/news`, label: "ข่าวทั้งหมด" }} title="เขียนข่าวใหม่" description="บันทึกเป็นฉบับร่างก่อนได้ แล้วส่งตรวจหรือเผยแพร่ภายหลัง" />
      <PostForm schoolCode={schoolCode} isAdmin={membership.role === "SCHOOL_ADMIN"} parentDistrictName={parentDistrict?.name ?? null} />
    </div>
  );
}
