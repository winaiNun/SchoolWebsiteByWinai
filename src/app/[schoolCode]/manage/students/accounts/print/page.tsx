import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { tenantPathSegment } from "@/core/district";
import { classLabel } from "@/core/students/grades";
import { PageHeader } from "@/components/backoffice/page-header";
import { PrintButton } from "./print-button";

// Per-classroom account slips (PLAN §19.4): cut and hand out. The birth date itself is NOT printed —
// only the rule — so a lost slip does not leak personal data.

export default function AccountSlipsPage(props: PageProps<"/[schoolCode]/manage/students/accounts/print">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/manage/students/accounts/print">) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site?.modules.students) notFound();
  const sp = await searchParams;
  const classId = typeof sp.class === "string" && /^[0-9a-f-]{36}$/i.test(sp.class) ? sp.class : null;
  if (!classId) notFound();
  const tdb = tenantDb(school.id);

  const room = await tdb.classroom.findUnique({ where: { id: classId }, select: { id: true, grade: true, room: true, yearId: true } });
  if (!room) notFound();
  const rows = await tdb.studentEnrollment.findMany({
    where: { classroomId: room.id, yearId: room.yearId, student: { status: "ACTIVE", userId: { not: null } } },
    orderBy: [{ number: "asc" }],
    select: { number: true, student: { select: { studentCode: true, person: { select: { prefix: true, firstName: true, lastName: true } } } } },
  });

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const loginUrl = `${proto}://${host}/${tenantPathSegment(school)}/login`;
  const logo = site.settings.logoKey ? mediaUrl(school.code, site.settings.logoKey) : null;
  const label = classLabel(room.grade, room.room);

  return (
    <div className="flex flex-col gap-4">
      <div className="print:hidden">
        <PageHeader
          title={`ใบแจ้งบัญชีนักเรียน ${label}`}
          description={`${rows.length} คน · ตัดแจกนักเรียน (หน้า A4 ละ 10 ใบ) · ใบนี้ไม่พิมพ์วันเกิด เพื่อความปลอดภัยของข้อมูลส่วนบุคคล`}
          back={{ href: `/${schoolCode}/manage/students/accounts?class=${room.id}`, label: "บัญชีนักเรียน" }}
          actions={<PrintButton />}
        />
      </div>
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 8mm; }
          body { background: white !important; color: black !important; }
        }
      `}</style>
      <div className="grid grid-cols-2 gap-0 bg-white text-black">
        {rows.map((r) => (
          <div key={r.student.studentCode} className="break-inside-avoid border border-dashed border-zinc-400 p-3 text-[11px] leading-snug">
            <div className="flex items-center gap-2 border-b border-zinc-300 pb-1.5">
              {logo && (
                // eslint-disable-next-line @next/next/no-img-element -- school emblem on slip
                <img src={logo} alt="" className="h-8 w-8 object-contain" />
              )}
              <div className="min-w-0">
                <p className="truncate font-bold">{school.name}</p>
                <p className="text-[10px] text-zinc-600">บัญชีเข้าระบบผู้เรียน (Student Portal)</p>
              </div>
            </div>
            <p className="mt-1.5">
              <b>
                {r.student.person.prefix ?? ""}
                {r.student.person.firstName} {r.student.person.lastName}
              </b>{" "}
              · {label}
              {r.number ? ` เลขที่ ${r.number}` : ""}
            </p>
            <table className="mt-1 w-full">
              <tbody>
                <tr>
                  <td className="w-20 text-zinc-600">เข้าระบบที่</td>
                  <td className="break-all font-mono">{loginUrl}</td>
                </tr>
                <tr>
                  <td className="text-zinc-600">ชื่อผู้ใช้</td>
                  <td className="font-mono text-sm font-bold">{r.student.studentCode}</td>
                </tr>
                <tr>
                  <td className="align-top text-zinc-600">รหัสผ่าน</td>
                  <td>
                    วันเกิด <b>วว ดด ปปปป</b> (พ.ศ.) 8 หลัก
                    <br />
                    <span className="text-[10px] text-zinc-600">เช่น เกิด 5 มีนาคม 2555 → 05032555</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="mt-1 text-[10px] text-zinc-600">เข้าครั้งแรกระบบจะให้ตั้งรหัสผ่านใหม่ — ห้ามบอกรหัสผ่านให้ผู้อื่น</p>
          </div>
        ))}
      </div>
      {rows.length === 0 && <p className="text-sm text-zinc-500 print:hidden">ห้องนี้ยังไม่มีนักเรียนที่มีบัญชี</p>}
    </div>
  );
}
