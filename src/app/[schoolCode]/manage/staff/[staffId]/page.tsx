import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { STAFF_STATUS, fullName } from "@/core/staff/meta";
import { formatThaiDate } from "@/core/thai-date";
import { ConfirmButton } from "@/components/confirm-button";
import { AppIcon } from "@/components/icons/registry";
import { deleteStaff, saveStaff } from "../actions";
import { StaffForm } from "../staff-form";
import { PageHeader } from "@/components/backoffice/page-header";
import { Alert } from "@/components/backoffice/ui";

const UUID = /^[0-9a-f-]{36}$/i;

export default function EditStaffPage(props: PageProps<"/[schoolCode]/manage/staff/[staffId]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/staff/[staffId]">) {
  const { schoolCode, staffId } = await params;
  const { created } = await searchParams;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!(await getSite(schoolCode))?.modules.staff || !UUID.test(staffId)) notFound();
  const tdb = tenantDb(school.id);
  const [s, units] = await Promise.all([
    tdb.staff.findUnique({ where: { id: staffId }, include: { person: true, user: { select: { username: true } }, assignments: true } }),
    tdb.orgUnit.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, kind: true } }),
  ]);
  if (!s) notFound();
  const prefix = `${schoolCode}_`;
  const username = s.user?.username?.startsWith(prefix) ? s.user.username.slice(prefix.length) : null;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        back={{ href: `/${schoolCode}/manage/staff`, label: "บุคลากร" }}
        title={fullName(s.person)}
        badge={<span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STAFF_STATUS[s.status].cls}`}>{STAFF_STATUS[s.status].text}</span>}
        description={
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <AppIcon name="key" className="h-4 w-4" /> {username ? <>บัญชีผู้ใช้ <span className="font-mono">{username}</span></> : "ไม่มีบัญชีผู้ใช้ (แสดงในทำเนียบเท่านั้น)"}
            </span>
            {s.registeredAt && <span>ลงทะเบียนเอง {formatThaiDate(s.registeredAt)}</span>}
          </span>
        }
      />
      {created && <Alert tone="success">เพิ่มบุคลากรแล้ว</Alert>}
      <StaffForm
        action={saveStaff.bind(null, schoolCode)}
        units={units}
        uploadUrl={`/${schoolCode}/manage/upload`}
        value={{
          id: s.id,
          prefix: s.person.prefix ?? "",
          firstName: s.person.firstName,
          lastName: s.person.lastName,
          gender: s.person.gender ?? "",
          position: s.position,
          standing: s.standing ?? "",
          leadership: s.leadership,
          leadershipTitle: s.leadershipTitle ?? "",
          major: s.major ?? "",
          education: s.education ?? "",
          phone: s.phone ?? "",
          email: s.email ?? "",
          showContact: s.showContact,
          showInDirectory: s.showInDirectory,
          status: s.status,
          sortOrder: s.sortOrder,
          photo: s.photoKey ? { key: s.photoKey, url: mediaUrl(schoolCode, s.photoKey) } : null,
          units: Object.fromEntries(s.assignments.map((a) => [a.unitId, a.role])),
        }}
      />
      <form action={deleteStaff.bind(null, schoolCode)} className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <input type="hidden" name="id" value={s.id} />
        <ConfirmButton
          message={`ลบ ${fullName(s.person)} ออกจากทำเนียบ?`} detail="ข้อมูลและรูปจะถูกลบ บัญชีผู้ใช้ (ถ้ามี) ยังอยู่ในเมนู “ผู้ใช้”" confirmText="ลบบุคลากร"
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
        >
          <AppIcon name="delete" className="h-4 w-4" /> ลบบุคลากรนี้
        </ConfirmButton>
      </form>
    </div>
  );
}
