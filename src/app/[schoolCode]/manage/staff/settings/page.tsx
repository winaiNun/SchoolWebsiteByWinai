import { Suspense } from "react";
import { CopyButton } from "@/components/copy-button";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { LEADERSHIP, fullName, normalizeChart, type ChartTier } from "@/core/staff/meta";
import { AppIcon } from "@/components/icons/registry";
import { ConfirmButton } from "@/components/confirm-button";
import { moveStaff, saveChart, saveJoin } from "../actions";
import { StaffTabs } from "../staff-tabs";
import { ChartForm } from "./chart-form";

const iconBtn = "flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800";

export default function StaffSettingsPage(props: PageProps<"/[schoolCode]/manage/staff/settings">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/[schoolCode]/manage/staff/settings">) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!(await getSite(schoolCode))?.modules.staff) notFound();
  const tdb = tenantDb(school.id);
  const [settings, leaders, heads, pending] = await Promise.all([
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { staffJoinCode: true, staffJoinApproval: true, orgChart: true } }),
    tdb.staff.findMany({
      where: { leadership: { not: "NONE" }, status: "ACTIVE" },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, leadership: true, leadershipTitle: true, person: { select: { prefix: true, firstName: true, lastName: true } } },
    }),
    tdb.staffAssignment.findMany({ where: { role: "HEAD", staff: { status: "ACTIVE" } }, select: { unit: { select: { kind: true } } } }),
    tdb.staff.count({ where: { status: "PENDING" } }),
  ]);
  const join = saveJoin.bind(null, schoolCode);
  const move = moveStaff.bind(null, schoolCode);
  const counts: Partial<Record<ChartTier, number>> = {
    director: leaders.filter((l) => l.leadership === "DIRECTOR").length,
    deputy: leaders.filter((l) => l.leadership === "DEPUTY").length,
    assistant: leaders.filter((l) => l.leadership === "ASSISTANT").length,
    adminHeads: heads.filter((h) => h.unit.kind === "ADMIN").length,
    subjectHeads: heads.filter((h) => h.unit.kind === "SUBJECT").length,
    supportHeads: heads.filter((h) => h.unit.kind === "SUPPORT" || h.unit.kind === "OTHER").length,
  };
  const code = settings?.staffJoinCode ?? null;
  const registerUrl = `/${schoolCode}/register`;

  return (
    <div className="flex flex-col gap-6">
      <StaffTabs schoolCode={schoolCode} current="/settings" pending={pending} />

      <section className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="flex items-center gap-2 font-semibold">
          <AppIcon name="key" className="h-5 w-5" /> รหัสลงทะเบียนครูและบุคลากร
        </h2>
        <p className="text-sm text-zinc-500">
          ครูลงทะเบียนเองที่ <a href={registerUrl} className="font-mono text-blue-700 underline dark:text-blue-400">{registerUrl}</a> โดยต้องใส่รหัสนี้ (กันบอทและบุคคลภายนอก) · แจกรหัสในกลุ่มไลน์ครูเท่านั้น ถ้ารหัสหลุดให้สร้างใหม่
        </p>
        {code ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 px-4 py-2 font-mono text-2xl font-bold tracking-[0.3em] text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300">{code}</span>
            <CopyButton text={code} done="คัดลอกรหัสแล้ว" />
            <form action={join} className="flex flex-wrap gap-2">
              <ConfirmButton
                name="op"
                value="new"
                icon="key"
                message="สร้างรหัสลงทะเบียนใหม่?"
                detail={<>รหัส <b className="font-mono">{code}</b> จะใช้ไม่ได้ทันที ครูที่ยังไม่ได้ลงทะเบียนต้องใช้รหัสใหม่ — อย่าลืมแจ้งในกลุ่มครู</>}
                confirmText="สร้างรหัสใหม่" className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
                <AppIcon name="sparkles" className="h-4 w-4" /> สร้างรหัสใหม่
              </ConfirmButton>
              <ConfirmButton
                name="op"
                value="off"
                icon="lock"
                message="ปิดรับลงทะเบียน?"
                detail="หน้าลงทะเบียนจะแจ้งว่าปิดรับ รหัสเดิมจะถูกยกเลิก เปิดใหม่ได้ภายหลัง (จะได้รหัสใหม่)"
                confirmText="ปิดรับลงทะเบียน" className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 dark:border-zinc-700 dark:text-red-400 dark:hover:bg-red-950">
                <AppIcon name="lock" className="h-4 w-4" /> ปิดรับลงทะเบียน
              </ConfirmButton>
            </form>
          </div>
        ) : (
          <form action={join}>
            <button name="op" value="new" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              <AppIcon name="key" className="h-4 w-4" /> เปิดรับลงทะเบียน (สร้างรหัส)
            </button>
          </form>
        )}
        <form action={join} className="flex flex-wrap items-center gap-3 border-t border-zinc-200 pt-3 text-sm dark:border-zinc-800">
          <input type="hidden" name="op" value="approval" />
          <label className="flex items-center gap-2">
            <input type="checkbox" name="approval" defaultChecked={settings?.staffJoinApproval ?? true} className="h-4 w-4" />
            ต้องให้แอดมินอนุมัติก่อนเข้าสู่ระบบได้ (แนะนำ)
          </label>
          <button className="rounded-lg border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">บันทึก</button>
        </form>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <AppIcon name="directory" className="h-5 w-5" /> ผังโครงสร้างการบริหาร: แถวและคอลัมน์
        </h2>
        <p className="text-sm text-zinc-500">เรียงแถวจากบนลงล่าง (ผอ. → รอง → ผู้ช่วย → หัวหน้ากลุ่ม) ปิดแถวที่ไม่ใช้ และกำหนดจำนวนคนต่อแถว</p>
        <ChartForm action={saveChart.bind(null, schoolCode)} initial={normalizeChart(settings?.orgChart)} counts={counts} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <AppIcon name="director" className="h-5 w-5" /> ลำดับผู้บริหารในผัง
        </h2>
        <p className="text-sm text-zinc-500">ลำดับหัวหน้ากลุ่มเรียงตามลำดับกลุ่มในแท็บ “กลุ่มและฝ่าย” · ตั้งตำแหน่งบริหารได้ในหน้าแก้ไขบุคลากร</p>
        {(["DIRECTOR", "DEPUTY", "ASSISTANT"] as const).map((tier) => {
          const list = leaders.filter((l) => l.leadership === tier);
          if (list.length === 0) return null;
          return (
            <div key={tier} className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="mb-2 text-xs font-semibold text-zinc-500">{LEADERSHIP[tier]}</p>
              <ol className="flex flex-col gap-1">
                {list.map((l, i) => (
                  <li key={l.id} className="flex items-center gap-2 text-sm">
                    <form action={move} className="flex gap-0.5">
                      <input type="hidden" name="id" value={l.id} />
                      <button name="dir" value="up" disabled={i === 0} className={iconBtn} aria-label="เลื่อนขึ้น">
                        <AppIcon name="chevron" className="h-4 w-4 -rotate-90" />
                      </button>
                      <button name="dir" value="down" disabled={i === list.length - 1} className={iconBtn} aria-label="เลื่อนลง">
                        <AppIcon name="chevron" className="h-4 w-4 rotate-90" />
                      </button>
                    </form>
                    <span className="font-medium">{fullName(l.person)}</span>
                    {l.leadershipTitle && <span className="truncate text-zinc-500">· {l.leadershipTitle}</span>}
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </section>
    </div>
  );
}
