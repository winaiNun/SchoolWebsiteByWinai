import { Suspense } from "react";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { ROLE_LABEL } from "@/core/auth/roles";
import { AddUserForm } from "./add-user-form";
import { PageHeader } from "@/components/backoffice/page-header";
import { Badge, Card } from "@/components/backoffice/ui";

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
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title="ผู้ใช้" description="บัญชีที่เข้าหลังบ้านโรงเรียนนี้ได้ และบทบาทของแต่ละคน" />
      <Card title="เพิ่มผู้ใช้" icon="add" description="บัญชีนักเรียนจะสร้างจากการนำเข้าข้อมูล DMC ในระยะถัดไป">
        <AddUserForm schoolCode={schoolCode} />
      </Card>
      <Card title={`ผู้ใช้ในโรงเรียน (${members.length})`} icon="staff" bodyClassName="">
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-5 py-3 text-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{m.user.name.slice(0, 1)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{m.user.name}</span>
                <code className="text-xs text-zinc-500">{m.user.username?.slice(school.code.length + 1)}</code>
              </span>
              <Badge tone={m.role === "SCHOOL_ADMIN" ? "blue" : m.role === "TEACHER" ? "green" : "gray"}>{ROLE_LABEL[m.role]}</Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
