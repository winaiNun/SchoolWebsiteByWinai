import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { saveStaff } from "../actions";
import { StaffForm } from "../staff-form";
import { PageHeader } from "@/components/backoffice/page-header";

export default function NewStaffPage(props: PageProps<"/[schoolCode]/manage/staff/new">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/[schoolCode]/manage/staff/new">) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!(await getSite(schoolCode))?.modules.staff) notFound();
  const units = await tenantDb(school.id).orgUnit.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, kind: true } });
  return (
    <div className="flex flex-col gap-4">
      <PageHeader back={{ href: `/${schoolCode}/manage/staff`, label: "บุคลากร" }} title="เพิ่มบุคลากร" description="เพิ่มเพื่อแสดงในทำเนียบ (ไม่สร้างบัญชีผู้ใช้) — ถ้าต้องการให้เข้าสู่ระบบได้ ให้ครูลงทะเบียนเองด้วยรหัสโรงเรียน" />
      <StaffForm
        action={saveStaff.bind(null, schoolCode)}
        units={units}
        uploadUrl={`/${schoolCode}/manage/upload`}
        value={{ id: "", prefix: "", firstName: "", lastName: "", gender: "", position: "ครู", standing: "", leadership: "NONE", leadershipTitle: "", major: "", education: "", phone: "", email: "", showContact: false, showInDirectory: true, status: "ACTIVE", sortOrder: 0, photo: null, units: {} }}
      />
    </div>
  );
}
