import { Suspense } from "react";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { ROLE_LABEL } from "@/core/auth/roles";
import { AddUserForm } from "./add-user-form";

export default function UsersPage({ params }: PageProps<"/[schoolCode]/manage/users">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Users params={params} />
    </Suspense>
  );
}

async function Users({ params }: { params: PageProps<"/[schoolCode]/manage/users">["params"] }) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const members = await tenantDb(school.id).membership.findMany({
    include: { user: { select: { name: true, username: true } } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-3 font-semibold">เพิ่มผู้ใช้</h2>
        <AddUserForm schoolCode={schoolCode} />
        <p className="mt-3 text-xs text-zinc-500">บัญชีนักเรียนจะสร้างจากการนำเข้าข้อมูล DMC ในระยะถัดไป</p>
      </section>
      <section>
        <h2 className="mb-2 font-semibold">ผู้ใช้ในโรงเรียน ({members.length})</h2>
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span className="min-w-0 truncate">{m.user.name}</span>
              <span className="shrink-0 text-zinc-500">
                <code>{m.user.username?.slice(school.code.length + 1)}</code> · {ROLE_LABEL[m.role]}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
