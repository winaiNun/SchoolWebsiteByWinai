import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { requireSchoolMember } from "@/core/auth/session";
import { PostForm } from "../post-form";

export default function NewPostPage({ params }: PageProps<"/[schoolCode]/manage/news/new">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <NewPost params={params} />
    </Suspense>
  );
}

async function NewPost({ params }: { params: PageProps<"/[schoolCode]/manage/news/new">["params"] }) {
  const { schoolCode } = await params;
  const { membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  return (
    <div className="max-w-3xl">
      <BackLink href={`/${schoolCode}/manage/news`}>ข่าวทั้งหมด</BackLink>
      <h1 className="mb-4 mt-4 text-xl font-bold">เขียนข่าวใหม่</h1>
      <PostForm schoolCode={schoolCode} isAdmin={membership.role === "SCHOOL_ADMIN"} />
    </div>
  );
}
