import { Suspense } from "react";
import Link from "next/link";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { tenantPathSegment } from "@/core/district";
import { canManageAcademic, getAcademicAccess } from "@/core/academic/access";
import { ACADEMIC_ENTITLEMENT_META, ACADEMIC_FEATURE_KEYS } from "@/core/academic/meta";
import { PageHeader } from "@/components/backoffice/page-header";
import { btn } from "@/components/backoffice/styles";
import { AppIcon } from "@/components/icons/registry";
import { toggleAcademicDelegation, toggleAcademicPublicTimetable } from "./actions";
import { TermCopyPanel } from "./term-copy-panel";

export default function AcademicOverviewPage({ params }: PageProps<"/[schoolCode]/manage/academic">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลดระบบฝ่ายบริหารวิชาการ…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[schoolCode]/manage/academic">["params"] }) {
  const { schoolCode } = await params;
  const { school, membership } = await requireSchoolMember(schoolCode);
  const seg = tenantPathSegment(school);
  const base = `/${seg}/manage`;
  const isAdmin = membership.role === "SCHOOL_ADMIN";

  if (!canManageAcademic(membership)) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        คุณยังไม่ได้รับมอบหมายสิทธิ์จัดการระบบฝ่ายบริหารวิชาการ กรุณาติดต่อผู้ดูแลระบบของโรงเรียน
      </div>
    );
  }

  const access = await getAcademicAccess(school.id);
  if (!access.any) {
    return (
      <div className="max-w-3xl space-y-4">
        <PageHeader
          title="ฝ่ายบริหารวิชาการ"
          description="ระบบบริหารจัดการหลักสูตร ตารางเรียน–ตารางสอน ทะเบียน เช็คชื่อ และวัดผล ปพ."
        />
        <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-6 dark:border-blue-900/50 dark:bg-blue-950/20">
          <h2 className="text-base font-semibold text-blue-950 dark:text-blue-200">
            ยังไม่ได้เปิดสิทธิ์ใช้งานระบบฝ่ายบริหารวิชาการ
          </h2>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            ระบบนี้เป็นโมดูลเสริมที่เปิดสิทธิ์โดยผู้ดูแลแพลตฟอร์ม สามารถเลือกเปิดแบบเหมาชุดครบทั้ง 5 งาน
            หรือเปิดเฉพาะงานที่ต้องการ (เช่น งานหลักสูตร และงานจัดตารางเรียน–ตารางสอน) ได้ทันที
          </p>
          <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
            กรุณาติดต่อผู้ดูแลระบบแพลตฟอร์มเพื่อขอเปิดสิทธิ์การใช้งานสำหรับโรงเรียนรหัส <span className="font-mono">{school.code}</span>
          </p>
        </div>
      </div>
    );
  }

  const tdb = tenantDb(school.id);
  const [programsCount, subjectsCount, offeringsCount, slotsCount, settings, years, teachers] = await Promise.all([
    tdb.academicProgram.count(),
    tdb.subject.count(),
    tdb.courseOffering.count(),
    tdb.timetableSlot.count(),
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { academicPublicTimetable: true } }),
    tdb.academicYear.findMany({
      orderBy: [{ isCurrent: "desc" }, { year: "desc" }],
      include: { _count: { select: { classrooms: true } } },
    }),
    isAdmin
      ? tdb.membership.findMany({
          where: { role: "TEACHER" },
          include: { user: { select: { name: true, email: true } } },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const publicTimetable = settings?.academicPublicTimetable ?? true;

  return (
    <div className="space-y-6">
      <PageHeader
        title="ฝ่ายบริหารวิชาการ"
        description="ศูนย์ควบคุมงานหลักสูตร ตารางเรียน–ตารางสอน และสิทธิ์การใช้งานฝ่ายวิชาการของโรงเรียน"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`${base}/academic/measurement`} className={btn("primary", "sm")}>
              <AppIcon name="approved" className="h-4 w-4" /> ศูนย์งานวัดผล & ติดตามคะแนน
            </Link>
            {isAdmin && (
              <Link href={`${base}/students/years`} className={btn("secondary", "sm")}>
                <AppIcon name="calendar" className="h-4 w-4" /> จัดการปีการศึกษา / ภาคเรียน
              </Link>
            )}
            <Link href={`/${seg}/academic`} target="_blank" className={btn("secondary", "sm")}>
              <AppIcon name="globe" className="h-4 w-4" /> ดูหน้าวิชาการบนเว็บไซต์
            </Link>
          </div>
        }
      />

      {/* สรุปตัวเลข */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">แผนการเรียน / หลักสูตร</div>
          <div className="mt-1 text-2xl font-bold">{programsCount}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">รายวิชาในคลัง</div>
          <div className="mt-1 text-2xl font-bold">{subjectsCount}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">รายวิชาที่เปิดสอนรายห้อง</div>
          <div className="mt-1 text-2xl font-bold">{offeringsCount}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">คาบตารางสอนที่จัดแล้ว</div>
          <div className="mt-1 text-2xl font-bold">{slotsCount}</div>
        </div>
      </div>

      {/* ศูนย์ควบคุมเริ่มภาคเรียนใหม่ / ปีการศึกษาใหม่ + คัดลอกเปิดสอน 1 คลิก */}
      {access.curriculum && (
        <TermCopyPanel
          schoolCode={seg}
          basePath={base}
          years={years.map((y) => ({
            id: y.id,
            year: y.year,
            isCurrent: y.isCurrent,
            classroomCount: y._count.classrooms,
          }))}
        />
      )}

      {/* สถานะ 5 งานหลักในฝ่ายวิชาการ */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-semibold">งานย่อยในฝ่ายบริหารวิชาการ</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACADEMIC_FEATURE_KEYS.filter((k) => k !== "academic").map((key) => {
            const meta = ACADEMIC_ENTITLEMENT_META[key];
            const unlocked =
              key === "academic_curriculum"
                ? access.curriculum
                : key === "academic_timetable"
                  ? access.timetable
                  : key === "academic_registry"
                    ? access.registry
                    : key === "academic_attendance"
                      ? access.attendance
                      : access.grading;
            const href =
              key === "academic_curriculum"
                ? `${base}/academic/curriculum`
                : key === "academic_timetable"
                  ? `${base}/academic/timetable`
                  : key === "academic_registry"
                    ? `${base}/academic/gradebook`
                    : key === "academic_attendance"
                      ? `${base}/academic/gradebook?tab=attendance`
                      : `${base}/academic/gradebook?tab=grades`;
            return (
              <div
                key={key}
                className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{meta.shortLabel}</span>
                    <span
                      className={
                        unlocked
                          ? "rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : "rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                      }
                    >
                      {unlocked ? (meta.ready ? "เปิดใช้งาน" : "เปิดสิทธิ์แล้ว (เฟสถัดไป)") : "ยังไม่เปิดสิทธิ์"}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">{meta.description}</p>
                </div>
                {unlocked && href ? (
                  <Link href={href} className={btn("primary", "sm")}>
                    เข้าจัดการ{meta.shortLabel}
                  </Link>
                ) : (
                  <span className="text-xs text-zinc-400 dark:text-zinc-500">
                    {unlocked ? "พร้อมเปิดใช้ในระยะถัดไป" : "ติดต่อผู้ดูแลแพลตฟอร์มเพื่อเปิดสิทธิ์"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ตั้งค่าการแสดงผลหน้าเว็บสาธารณะ */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <h2 className="text-base font-semibold">การแสดงผลบนเว็บไซต์สาธารณะ</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            อนุญาตให้ผู้ปกครองและนักเรียนดูตารางเรียนรายห้องบนหน้า /{seg}/academic (แสดงเฉพาะชื่อวิชา ห้อง และครูผู้สอน ไม่แสดงข้อมูลส่วนบุคคลนักเรียน)
          </p>
        </div>
        <form action={toggleAcademicPublicTimetable}>
          <input type="hidden" name="schoolCode" value={seg} />
          <input type="hidden" name="enabled" value={publicTimetable ? "false" : "true"} />
          <button className={btn(publicTimetable ? "secondary" : "primary", "sm")}>
            {publicTimetable ? "กำลังเปิดแสดงตารางเรียนสาธารณะ (คลิกเพื่อซ่อน)" : "ซ่อนอยู่ (คลิกเพื่อเปิดแสดง)"}
          </button>
        </form>
      </section>

      {/* มอบหมายครู/หัวหน้าฝ่ายวิชาการ (เฉพาะแอดมินโรงเรียน) */}
      {isAdmin && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-base font-semibold">มอบหมายสิทธิ์ผู้รับผิดชอบฝ่ายบริหารวิชาการ</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            เลือกครูหรือหัวหน้าฝ่ายวิชาการที่สามารถเข้าจัดการหลักสูตรและตารางเรียน–ตารางสอนได้ (แอดมินโรงเรียนมีสิทธิ์อยู่แล้วโดยอัตโนมัติ)
          </p>
          {teachers.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">ยังไม่มีบัญชีครูในระบบ</p>
          ) : (
            <div className="mt-4 divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {teachers.map((t) => {
                const granted = t.delegatedModules.includes("academic");
                return (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <div>
                      <span className="font-medium">{t.user.name}</span>
                      <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">{t.user.email}</span>
                    </div>
                    <form action={toggleAcademicDelegation}>
                      <input type="hidden" name="schoolCode" value={seg} />
                      <input type="hidden" name="membershipId" value={t.id} />
                      <input type="hidden" name="grant" value={granted ? "false" : "true"} />
                      <button
                        className={
                          granted
                            ? "text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                            : "text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                        }
                      >
                        {granted ? "ถอนสิทธิ์ฝ่ายวิชาการ" : "+ มอบหมายสิทธิ์ฝ่ายวิชาการ"}
                      </button>
                    </form>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
