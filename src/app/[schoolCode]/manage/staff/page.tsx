import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { LEADER_RANK, LEADERSHIP, STAFF_STATUS, fullName, initialOfName } from "@/core/staff/meta";
import { formatThaiDate } from "@/core/thai-date";
import { AppIcon } from "@/components/icons/registry";
import { ConfirmButton } from "@/components/confirm-button";
import { decideRegistration } from "./actions";
import { StaffTabs } from "./staff-tabs";
import { StaffTable, type StaffRow } from "./staff-table";

export default function StaffPage(props: PageProps<"/[schoolCode]/manage/staff">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/[schoolCode]/manage/staff">) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.staff) notFound();
  const base = `/${schoolCode}/manage/staff`;
  const tdb = tenantDb(school.id);
  const [staff, units] = await Promise.all([
    tdb.staff.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { person: { select: { prefix: true, firstName: true, lastName: true } }, user: { select: { username: true } }, assignments: { select: { unitId: true, role: true } } },
    }),
    tdb.orgUnit.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, name: true } }),
  ]);
  const unitName = new Map(units.map((u) => [u.id, u.name]));
  const pending = staff.filter((s) => s.status === "PENDING");
  const rows: StaffRow[] = staff
    .filter((s) => s.status !== "PENDING")
    .sort((a, b) => LEADER_RANK[a.leadership] - LEADER_RANK[b.leadership])
    .map((s) => ({
      id: s.id,
      name: fullName(s.person),
      initials: initialOfName(s.person),
      photo: s.photoKey ? mediaUrl(schoolCode, s.photoKey) : null,
      position: [s.position, s.standing].filter(Boolean).join(" "),
      leader: s.leadership === "NONE" ? null : (s.leadershipTitle ?? LEADERSHIP[s.leadership]),
      units: s.assignments.filter((a) => unitName.has(a.unitId)).map((a) => ({ id: a.unitId, name: unitName.get(a.unitId)!, head: a.role === "HEAD" })),
      status: { ...STAFF_STATUS[s.status], key: s.status },
      hidden: !s.showInDirectory,
      hasAccount: Boolean(s.userId),
    }));
  const prefix = `${schoolCode}_`;

  return (
    <div className="flex flex-col gap-5">
      <StaffTabs schoolCode={schoolCode} current="" pending={pending.length} />

      {pending.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40">
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
            <AppIcon name="bell" className="h-5 w-5" /> รออนุมัติการลงทะเบียน ({pending.length})
          </h2>
          <ul className="flex flex-col gap-2">
            {pending.map((s) => (
              <li key={s.id} className="flex flex-col gap-2 rounded-xl bg-white p-3 sm:flex-row sm:items-center dark:bg-zinc-900">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{fullName(s.person)}</p>
                  <p className="text-xs text-zinc-500">
                    {s.position} · ชื่อผู้ใช้ <span className="font-mono">{s.user?.username?.startsWith(prefix) ? s.user.username.slice(prefix.length) : "—"}</span>
                    {s.phone && ` · ${s.phone}`}
                    {s.registeredAt && ` · ลงทะเบียน ${formatThaiDate(s.registeredAt)}`}
                  </p>
                </div>
                <form action={decideRegistration.bind(null, schoolCode)} className="flex gap-2">
                  <input type="hidden" name="id" value={s.id} />
                  <button name="decision" value="approve" className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">
                    <AppIcon name="check" className="h-4 w-4" /> อนุมัติ
                  </button>
                  <ConfirmButton
                    name="decision"
                    value="reject"
                    message={`ปฏิเสธการลงทะเบียนของ ${fullName(s.person)}?`} detail="ข้อมูลที่กรอกและบัญชีที่สร้างไว้จะถูกลบ ผู้ลงทะเบียนต้องลงทะเบียนใหม่" confirmText="ปฏิเสธ"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 dark:border-zinc-700 dark:text-red-400 dark:hover:bg-red-950"
                  >
                    <AppIcon name="close" className="h-4 w-4" /> ปฏิเสธ
                  </ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-zinc-500">ผู้บริหารเรียงก่อน แล้วตามลำดับที่ตั้งไว้ · แตะชื่อเพื่อแก้ไข</p>
        <Link href={`${base}/new`} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          <AppIcon name="add" className="h-4 w-4" /> เพิ่มบุคลากร
        </Link>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
          <AppIcon name="staff" className="mx-auto h-10 w-10 text-zinc-400" />
          <p className="mt-2 font-semibold">ยังไม่มีบุคลากร</p>
          <p className="text-sm text-zinc-500">เพิ่มเอง หรือเปิดรหัสลงทะเบียนให้ครูลงทะเบียนเองที่แท็บ “ลงทะเบียนและผังโครงสร้าง”</p>
        </div>
      ) : (
        <StaffTable rows={rows} units={units} base={base} />
      )}
    </div>
  );
}
