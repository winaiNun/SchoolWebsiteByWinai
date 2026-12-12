import { Suspense } from "react";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { ROLE_LABEL } from "@/core/auth/roles";
import { AddUserForm } from "./add-user-form";
import { UserOrderDelegationToggle } from "./delegation-toggle";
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
  const db = tenantDb(school.id);
  const [members, unlinkedStaffRows] = await Promise.all([
    db.membership.findMany({
      // student accounts are managed in /manage/students/accounts
      where: { role: { not: "STUDENT" } },
      include: { user: { select: { name: true, username: true } } },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    }),
    db.staff.findMany({
      where: { status: "ACTIVE", userId: null },
      include: { person: { select: { prefix: true, firstName: true, lastName: true } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);
  const unlinkedStaff = unlinkedStaffRows.map((s) => ({
    id: s.id,
    name: `${s.person.prefix ?? ""}${s.person.firstName} ${s.person.lastName}`.trim(),
    position: s.position,
  }));
  const unlinkedCount = unlinkedStaff.length;

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title="ผู้ใช้" description="บัญชีที่เข้าหลังบ้านโรงเรียนนี้ได้ บทบาท และสิทธิ์ที่มอบหมายให้แต่ละคน" />
      <Card title="เพิ่มผู้ใช้" icon="add" description="สร้างบัญชีให้ครู/บุคลากร พร้อมเลือกผูกกับทำเนียบบุคลากรได้ทันที (บัญชีนักเรียนสร้างจากการนำเข้า DMC)">
        <AddUserForm schoolCode={schoolCode} unlinkedStaff={unlinkedStaff} />
      </Card>
      <Card title={`ผู้ใช้ที่ผูกบัญชีแล้ว (${members.length})`} icon="staff" bodyClassName="">
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{m.user.name.slice(0, 1)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{m.user.name}</span>
                <code className="text-xs text-zinc-500">{m.user.username?.slice(school.code.length + 1)}</code>
              </span>
              {m.role === "TEACHER" && (
                <UserOrderDelegationToggle
                  schoolCode={schoolCode}
                  membershipId={m.id}
                  enabled={m.delegatedModules.includes("orders")}
                />
              )}
              <Badge tone={m.role === "SCHOOL_ADMIN" ? "blue" : m.role === "TEACHER" ? "green" : "gray"}>{ROLE_LABEL[m.role]}</Badge>
            </li>
          ))}
        </ul>
      </Card>
      {unlinkedCount > 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          มีบุคลากรในทำเนียบที่ยังไม่มีบัญชีล็อกอินอีก <b>{unlinkedCount}</b> คน — สามารถสร้างบัญชีด้านบน หรือให้บุคลากรลงทะเบียนเองที่ <code>/{schoolCode}/register</code> แล้วค่อยติ๊กมอบหมายสิทธิ์ได้ทันที
        </p>
      )}
    </div>
  );
}
