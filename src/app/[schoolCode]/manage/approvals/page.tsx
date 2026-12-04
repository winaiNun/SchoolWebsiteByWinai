import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { approvalInbox } from "@/core/approvals";
import { formatThaiDate } from "@/core/thai-date";
import { AppIcon } from "@/components/icons/registry";
import { ConfirmButton } from "@/components/confirm-button";
import { decide } from "./actions";

const fmt = new Intl.NumberFormat("th-TH");

export default function ApprovalsPage(props: PageProps<"/[schoolCode]/manage/approvals">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Approvals {...props} />
    </Suspense>
  );
}

async function Approvals({ params }: PageProps<"/[schoolCode]/manage/approvals">) {
  const { schoolCode } = await params;
  const { school, session, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  const site = await getSite(schoolCode);
  if (!site) notFound();
  const { groups, total } = await approvalInbox({ schoolId: school.id, code: school.code, userId: session.user.id, role: membership.role, modules: site.modules });

  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 text-xl font-bold">งานรออนุมัติ</h1>
      <p className="mb-5 text-sm text-zinc-500">รวมทุกเรื่องที่รอคุณตรวจหรืออนุมัติจากทุกระบบไว้ที่เดียว</p>

      {total === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
            <AppIcon name="check" className="h-6 w-6" />
          </span>
          <p className="font-semibold">ไม่มีงานค้าง</p>
          <p className="text-sm text-zinc-500">เมื่อมีข่าวส่งตรวจ ครูลงทะเบียน หรือคำขออนุมัติใหม่ จะแสดงที่นี่</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((g) => (
            <section key={g.key} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <header className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400">
                  <AppIcon name={g.icon} className="h-5 w-5" />
                </span>
                <h2 className="flex-1 font-semibold">
                  {g.title} <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">{fmt.format(g.count)}</span>
                </h2>
                {g.key !== "approvals" && (
                  <Link href={g.href} className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline dark:text-blue-400">
                    ไปที่ระบบ <AppIcon name="next" className="h-4 w-4" />
                  </Link>
                )}
              </header>
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {g.items.map((it) => (
                  <li key={it.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      {it.href ? (
                        <Link href={it.href} className="font-medium hover:underline">
                          {it.title}
                        </Link>
                      ) : (
                        <span className="font-medium">{it.title}</span>
                      )}
                      <p className="text-xs text-zinc-500">
                        {it.detail ? `${it.detail} · ` : ""}
                        {formatThaiDate(it.at)}
                      </p>
                    </div>
                    {it.decidable && (
                      <form action={decide} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="schoolCode" value={schoolCode} />
                        <input type="hidden" name="id" value={it.id} />
                        <input name="comment" placeholder="หมายเหตุ (ถ้ามี)" maxLength={1000} className="w-40 rounded-lg border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
                        <ConfirmButton name="decision" value="approve" tone="success" message="อนุมัติรายการนี้?" detail={it.title} confirmText="อนุมัติ" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">
                          อนุมัติ
                        </ConfirmButton>
                        <ConfirmButton name="decision" value="reject" message="ไม่อนุมัติรายการนี้?" detail={`${it.title} — ผู้ขอจะเห็นหมายเหตุที่คุณเขียน`} confirmText="ไม่อนุมัติ" tone="danger" className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950">
                          ไม่อนุมัติ
                        </ConfirmButton>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              {g.count > g.items.length && (
                <Link href={g.href} className="block border-t border-zinc-100 px-4 py-2.5 text-center text-sm text-blue-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-blue-400 dark:hover:bg-zinc-800">
                  ดูอีก {fmt.format(g.count - g.items.length)} รายการ
                </Link>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
