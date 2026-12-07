import { Suspense } from "react";
import Link from "next/link";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { PageHeader } from "@/components/backoffice/page-header";
import { FaqManager, type ManagedFaq } from "./faq-manager";
import type { FaqStatus } from "@/core/faq/meta";

export default function ManageFaqPage({ params }: PageProps<"/[schoolCode]/manage/faq">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <FaqManageContent params={params} />
    </Suspense>
  );
}

async function FaqManageContent({ params }: { params: PageProps<"/[schoolCode]/manage/faq">["params"] }) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const rows = await tenantDb(school.id).schoolFaq.findMany({
    orderBy: [{ status: "asc" }, { pinned: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
  });

  const items: ManagedFaq[] = rows.map((r) => ({
    id: r.id,
    category: r.category,
    question: r.question,
    answer: r.answer,
    status: r.status as FaqStatus,
    askedByName: r.askedByName,
    pinned: r.pinned,
    shareWithChildren: r.shareWithChildren,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="ถาม-ตอบ (Q&A / FAQ)"
        description="จัดการคำถามที่พบบ่อยและตอบคำถามจากผู้เข้าชม (คำถามจากผู้เข้าชมจะยังไม่แสดงหน้าเว็บจนกว่าแอดมินจะตอบและอนุมัติ)"
        actions={
          <Link
            href={`/${school.code}/faq`}
            target="_blank"
            className="rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            ดูหน้าถาม-ตอบจริง ↗
          </Link>
        }
      />
      <FaqManager schoolCode={schoolCode} isDistrict={school.siteType === "EDUCATION_AREA"} items={items} />
    </div>
  );
}
