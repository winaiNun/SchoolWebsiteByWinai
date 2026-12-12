import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { tenantPathSegment } from "@/core/district";
import { normalizeAcademicDocConfig } from "@/core/academic/doc-config";
import { buildTranscript } from "@/core/academic/transcript";
import { classLabel } from "@/core/students/grades";
import { TranscriptSheet } from "@/components/academic/transcript-sheet";
import { PrintButton } from "@/app/[schoolCode]/manage/students/accounts/print/print-button";

// Student Portal: ผลการเรียนสะสม of the signed-in student — only terms งานวัดผล has published.
// (Admin preview: ?studentId=… shows every term.)

export default function StudentTranscriptPage(props: PageProps<"/[schoolCode]/student/transcript">) {
  return (
    <Suspense fallback={<p className="p-6">กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/student/transcript">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const { school, membership, session } = await requireSchoolMember(schoolCode);
  const site = await getSite(schoolCode);
  if (!site) notFound();
  const seg = tenantPathSegment(school);
  const tdb = tenantDb(school.id);
  const previewId = membership.role === "SCHOOL_ADMIN" && typeof sp.studentId === "string" && /^[0-9a-f-]{36}$/i.test(sp.studentId) ? sp.studentId : null;
  if (!previewId) {
    const me = await tdb.user.findUnique({ where: { id: session.user.id }, select: { mustChangePassword: true } });
    if (me?.mustChangePassword) redirect(`/${seg}/student/change-password`);
  }
  const s = await tdb.student.findFirst({
    where: previewId ? { id: previewId } : { userId: session.user.id },
    select: {
      id: true,
      studentCode: true,
      person: { select: { prefix: true, firstName: true, lastName: true } },
      enrollments: { orderBy: { year: { year: "desc" } }, take: 1, select: { number: true, classroom: { select: { grade: true, room: true } } } },
    },
  });
  if (!s) redirect(`/${seg}/student`);

  const [t, settings] = await Promise.all([
    buildTranscript(school.id, s.id, { publishedOnly: !previewId }),
    tdb.schoolSettings.findUnique({ where: { schoolId: school.id }, select: { academicDocConfig: true } }),
  ]);
  const cfg = normalizeAcademicDocConfig(settings?.academicDocConfig);
  const e = s.enrollments[0];
  const back = `/${seg}/student${previewId ? `?studentId=${previewId}` : ""}`;

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={back} className="text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400">
          ← กลับ Student Portal
        </Link>
        <PrintButton />
      </div>
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 print:hidden dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        ตรวจสอบรายวิชาและผลการเรียนของตัวเอง ถ้าพบข้อผิดพลาดให้แจ้งครูที่ปรึกษาหรืองานทะเบียน · ใบนี้ไม่ใช่เอกสารทางการ
      </p>
      <style>{`@page { size: A4 portrait; margin: 10mm; } @media print { body { background: white !important; } }`}</style>
      <TranscriptSheet
        t={t}
        schoolName={school.name}
        affiliation={cfg.affiliationLabel}
        logo={site.settings.logoKey ? mediaUrl(school.code, site.settings.logoKey) : null}
        student={{
          name: `${s.person.prefix ?? ""}${s.person.firstName} ${s.person.lastName}`,
          code: s.studentCode,
          classLabel: e ? classLabel(e.classroom.grade, e.classroom.room) : "",
          rollNo: e?.number ?? null,
        }}
        registrarName={cfg.registrarName}
        showSignatures={false}
      />
    </main>
  );
}
