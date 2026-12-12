import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { tenantDb } from "@/core/tenant/db";
import { ChangePasswordForm } from "./change-password-form";

export default function ChangePasswordPage(props: PageProps<"/[schoolCode]/student/change-password">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-zinc-500">กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/[schoolCode]/student/change-password">) {
  const { schoolCode } = await params;
  const { school, session } = await requireSchoolMember(schoolCode);
  const site = await getSite(schoolCode);
  if (!site) notFound();
  const me = await tenantDb(school.id).user.findUnique({ where: { id: session.user.id }, select: { mustChangePassword: true } });

  return (
    <main className="flex min-h-dvh items-center justify-center bg-zinc-50 p-4 dark:bg-zinc-950">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-5 flex items-center gap-3">
          {site.settings.logoKey && (
            // eslint-disable-next-line @next/next/no-img-element -- school logo
            <img src={mediaUrl(school.code, site.settings.logoKey)} alt="" className="h-10 w-10 object-contain" />
          )}
          <div>
            <p className="text-xs text-zinc-500">{school.name}</p>
            <h1 className="text-lg font-bold">ตั้งรหัสผ่านใหม่</h1>
          </div>
        </div>
        {me?.mustChangePassword && (
          <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
            เข้าระบบครั้งแรกด้วยรหัสเริ่มต้น (วันเกิด) — กรุณาตั้งรหัสผ่านใหม่ที่คนอื่นเดาไม่ได้ก่อนใช้งาน
          </p>
        )}
        <ChangePasswordForm schoolCode={schoolCode} />
      </div>
    </main>
  );
}
