import { Suspense } from "react";
import Link from "next/link";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";

export default function ManageHome({ params }: PageProps<"/[schoolCode]/manage">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Dashboard params={params} />
    </Suspense>
  );
}

async function Dashboard({ params }: { params: PageProps<"/[schoolCode]/manage">["params"] }) {
  const { schoolCode } = await params;
  const { school, membership, session } = await requireSchoolMember(schoolCode);
  const tdb = tenantDb(school.id);
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const mine = isAdmin ? {} : { authorId: session.user.id };

  const [published, pending, drafts, members] = await Promise.all([
    tdb.post.count({ where: { ...mine, status: "PUBLISHED" } }),
    tdb.post.count({ where: { ...mine, status: "PENDING" } }),
    tdb.post.count({ where: { ...mine, status: { in: ["DRAFT", "REJECTED"] } } }),
    isAdmin ? tdb.membership.count() : Promise.resolve(null),
  ]);

  const cards = [
    { label: isAdmin ? "ข่าวที่เผยแพร่" : "ข่าวของฉันที่เผยแพร่", value: published, href: `news?status=PUBLISHED` },
    { label: isAdmin ? "รออนุมัติ" : "ส่งรออนุมัติ", value: pending, href: `news?status=PENDING`, highlight: isAdmin && pending > 0 },
    { label: "ฉบับร่าง / ส่งกลับแก้ไข", value: drafts, href: `news?status=DRAFT` },
    ...(members !== null ? [{ label: "ผู้ใช้ในโรงเรียน", value: members, href: "users" }] : []),
  ];

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold">ภาพรวม</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={`/${school.code}/manage/${c.href}`}
            className={`rounded-xl border bg-white p-4 hover:shadow-sm dark:bg-zinc-900 ${c.highlight ? "border-amber-400" : "border-zinc-200 dark:border-zinc-800"}`}
          >
            <p className="text-sm text-zinc-500">{c.label}</p>
            <p className="mt-1 text-2xl font-bold">{c.value}</p>
          </Link>
        ))}
      </div>
      {membership.role !== "STUDENT" && <Link
        href={`/${school.code}/manage/news/new`}
        className="mt-6 inline-block rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800"
      >
        + เขียนข่าวใหม่
      </Link>}
    </div>
  );
}
