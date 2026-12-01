import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSchoolByCode } from "@/core/tenant/school";
import { LoginForm } from "@/components/login-form";

export default function SchoolLoginPage(props: PageProps<"/[schoolCode]/login">) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Suspense fallback={<p>กำลังโหลด…</p>}>
        <SchoolLogin {...props} />
      </Suspense>
    </main>
  );
}

async function SchoolLogin({ params, searchParams }: PageProps<"/[schoolCode]/login">) {
  const { schoolCode } = await params;
  const { error } = await searchParams;
  const school = await getSchoolByCode(schoolCode);
  if (!school) notFound();

  return (
    <div className="w-full max-w-sm rounded-xl border border-zinc-200 p-6 shadow-sm dark:border-zinc-800">
      <p className="text-sm text-zinc-500">เข้าสู่ระบบ</p>
      <h1 className="mb-4 text-xl font-bold">{school.name}</h1>
      {error === "wrong-school" && (
        <p className="mb-3 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          บัญชีที่เข้าสู่ระบบอยู่ไม่ได้เป็นสมาชิกของโรงเรียนนี้ กรุณาเข้าสู่ระบบด้วยบัญชีของโรงเรียนนี้
        </p>
      )}
      <LoginForm mode="school" schoolCode={school.code} redirectTo={`/${school.code}/manage`} />
    </div>
  );
}
