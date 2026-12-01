import { Suspense } from "react";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { SignOutButton } from "@/components/sign-out-button";

const ROLE_LABEL = { SCHOOL_ADMIN: "แอดมินโรงเรียน", TEACHER: "ครู", STUDENT: "นักเรียน" } as const;

export default function ManagePage({ params }: PageProps<"/[schoolCode]/manage">) {
  return (
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
      <ManageContent params={params} />
    </Suspense>
  );
}

async function ManageContent({ params }: { params: PageProps<"/[schoolCode]/manage">["params"] }) {
  const { schoolCode } = await params;
  const { session, school, membership } = await requireSchoolMember(schoolCode);

  const members =
    membership.role === "SCHOOL_ADMIN"
      ? await tenantDb(school.id).membership.findMany({
          include: { user: { select: { name: true, username: true } } },
          orderBy: { createdAt: "asc" },
        })
      : [];

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 p-6">
      <header className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div>
          <p className="text-sm text-zinc-500">หลังบ้าน · {school.name}</p>
          <h1 className="text-xl font-bold">
            {session.user.name}{" "}
            <span className="text-base font-normal text-zinc-500">({ROLE_LABEL[membership.role]})</span>
          </h1>
        </div>
        <SignOutButton redirectTo={`/${school.code}/login`} />
      </header>

      {membership.role === "SCHOOL_ADMIN" && (
        <section className="mt-6">
          <h2 className="mb-2 font-semibold">ผู้ใช้ในโรงเรียน ({members.length})</h2>
          <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {members.map((m) => (
              <li key={m.id} className="flex justify-between px-3 py-2 text-sm">
                <span>{m.user.name}</span>
                <span className="text-zinc-500">
                  {m.user.username?.slice(school.code.length + 1)} · {ROLE_LABEL[m.role]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
