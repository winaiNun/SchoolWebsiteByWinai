import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { classLabel } from "@/core/students/grades";
import { EVENT_KIND, STUDENT_STATUS } from "@/core/students/meta";
import { maskId } from "@/core/students/pii";
import { formatThaiDate, toBangkokLocal } from "@/core/thai-date";
import { BackLink } from "@/components/back-link";
import { StudentEventForm } from "./event-form";
import { StudentPhotoField } from "./photo-field";
import { GpaxProfileForm } from "./gpax-profile-form";
import { studentPhotoUrl } from "@/core/students/access";

const ROLE = { GUARDIAN: "ผู้ปกครอง", FATHER: "บิดา", MOTHER: "มารดา" } as const;
const box = "rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900";

export default function StudentPage({ params }: PageProps<"/[schoolCode]/manage/students/[studentId]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd>{children || "—"}</dd>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/[schoolCode]/manage/students/[studentId]">["params"] }) {
  const { schoolCode, studentId } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!/^[0-9a-f-]{36}$/i.test(studentId)) notFound();
  await connection();
  const s = await tenantDb(school.id).student.findUnique({
    where: { id: studentId },
    include: {
      person: true,
      contacts: true,
      enrollments: { orderBy: { year: { year: "desc" } }, include: { year: { select: { year: true } }, classroom: { select: { grade: true, room: true } } } },
      events: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] },
      snapshots: { orderBy: { import: { dataDate: "desc" } }, take: 1, include: { import: { select: { dataDate: true } } } },
    },
  });
  if (!s) notFound();
  const p = s.person;
  const snap = s.snapshots[0];
  const address = [p.houseNo, p.moo && `หมู่ ${p.moo}`, p.road, p.subdistrict && `ต.${p.subdistrict}`, p.district && `อ.${p.district}`, p.province && `จ.${p.province}`].filter(Boolean).join(" ");

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <BackLink href={`/${schoolCode}/manage/students`} className="-mb-1">
        นักเรียน
      </BackLink>
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-end">
        <StudentPhotoField schoolCode={schoolCode} studentId={s.id} initialUrl={studentPhotoUrl(schoolCode, s.id, p.photoKey)} initials={p.firstName.slice(0, 1)} />
        <div className="flex flex-col items-center gap-2 pb-8 text-center sm:items-start sm:text-left">
          <h1 className="text-2xl font-bold">
            {p.prefix}
            {p.firstName} {p.lastName}
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className={`rounded-full px-2.5 py-0.5 ${STUDENT_STATUS[s.status].cls}`}>{STUDENT_STATUS[s.status].text}</span>
            {s.enrollments[0] && (
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 dark:bg-zinc-800">
                {classLabel(s.enrollments[0].classroom.grade, s.enrollments[0].classroom.room)} · ปี {s.enrollments[0].year.year}
              </span>
            )}
            <span className="font-mono text-zinc-500">เลขประจำตัว {s.studentCode}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-5">
          <section className={box}>
            <h2 className="mb-3 font-semibold">ข้อมูลส่วนตัว</h2>
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <Field label="เลขประจำตัวประชาชน">{maskId(p.nationalIdLast4)}</Field>
              <Field label="เพศ">{p.gender === "MALE" ? "ชาย" : p.gender === "FEMALE" ? "หญิง" : null}</Field>
              <Field label="วันเกิด">{p.birthDate && formatThaiDate(p.birthDate)}</Field>
              <Field label="สัญชาติ / เชื้อชาติ">{[p.nationality, p.ethnicity].filter(Boolean).join(" / ")}</Field>
              <Field label="ศาสนา">{p.religion}</Field>
              <Field label="กลุ่มเลือด">{p.bloodGroup}</Field>
              <div className="col-span-2 sm:col-span-3">
                <Field label="ที่อยู่">{address}</Field>
              </div>
              <Field label="ความด้อยโอกาส">{s.disadvantages.join(", ")}</Field>
              {snap && (
                <>
                  <Field label={`น้ำหนัก (ณ ${formatThaiDate(snap.import.dataDate, { short: true })})`}>{snap.weightKg && `${Number(snap.weightKg)} กก.`}</Field>
                  <Field label="ส่วนสูง">{snap.heightCm && `${Number(snap.heightCm)} ซม.`}</Field>
                </>
              )}
            </dl>
          </section>

          <section className={box}>
            <h2 className="mb-3 font-semibold">ผู้ปกครอง</h2>
            {s.contacts.length === 0 ? (
              <p className="text-sm text-zinc-500">ไม่มีข้อมูล</p>
            ) : (
              <dl className="grid gap-3 text-sm sm:grid-cols-3">
                {(["GUARDIAN", "FATHER", "MOTHER"] as const).map((role) => {
                  const c = s.contacts.find((x) => x.role === role);
                  if (!c) return null;
                  return (
                    <Field key={role} label={ROLE[role] + (c.relation ? ` (${c.relation})` : "")}>
                      {[c.prefix, c.firstName, c.lastName].filter(Boolean).join(" ")}
                      {c.nationalIdLast4 && <span className="block font-mono text-xs text-emerald-700 dark:text-emerald-400">บัตร {maskId(c.nationalIdLast4)}</span>}
                      {c.phone && <span className="block text-xs text-zinc-500">โทร {c.phone}</span>}
                      {c.occupation && <span className="block text-xs text-zinc-500">{c.occupation}</span>}
                    </Field>
                  );
                })}
              </dl>
            )}
          </section>

          <GpaxProfileForm
            schoolCode={schoolCode}
            studentId={s.id}
            initial={{
              studentNationalIdLast4: p.nationalIdLast4,
              firstNameEn: p.firstNameEn,
              lastNameEn: p.lastNameEn,
              phone: p.phone,
              email: p.email,
              previousSchool: s.previousSchool,
              profileVerifiedAt: s.profileVerifiedAt ? s.profileVerifiedAt.toISOString() : null,
              father: s.contacts.find((c) => c.role === "FATHER") ?? null,
              mother: s.contacts.find((c) => c.role === "MOTHER") ?? null,
              guardian: s.contacts.find((c) => c.role === "GUARDIAN") ?? null,
            }}
          />

          <section className={box}>
            <h2 className="mb-3 font-semibold">ประวัติการเรียน</h2>
            <ul className="flex flex-wrap gap-2 text-sm">
              {s.enrollments.map((e) => (
                <li key={e.id} className="rounded-lg border border-zinc-200 px-3 py-1.5 dark:border-zinc-700">
                  ปี {e.year.year} · {classLabel(e.classroom.grade, e.classroom.room)} · เลขที่ {e.number ?? "—"}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-5">
          <section className={box}>
            <h2 className="mb-3 font-semibold">บันทึกเหตุการณ์</h2>
            <StudentEventForm schoolCode={schoolCode} studentId={s.id} today={toBangkokLocal(new Date()).slice(0, 10)} />
          </section>
          <section className={box}>
            <h2 className="mb-3 font-semibold">ไทม์ไลน์</h2>
            <ol className="relative flex flex-col gap-3 border-l border-zinc-200 pl-4 text-sm dark:border-zinc-700">
              {s.events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[1.3rem] top-1.5 h-2.5 w-2.5 rounded-full bg-blue-600 ring-2 ring-white dark:ring-zinc-900" />
                  <span className="font-medium">{EVENT_KIND[e.kind]}</span>
                  <span className="ml-2 text-xs text-zinc-500">{formatThaiDate(e.date, { short: true })}</span>
                  {(e.note || e.reference) && <p className="text-xs text-zinc-500">{[e.reference && `หนังสือ ${e.reference}`, e.note].filter(Boolean).join(" · ")}</p>}
                </li>
              ))}
              {s.events.length === 0 && <li className="text-zinc-500">ยังไม่มีเหตุการณ์</li>}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
