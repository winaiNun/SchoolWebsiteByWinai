import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSchoolByCode } from "@/core/tenant/school";

// Public school website (placeholder until phase 2 themes/blocks)
export default function SchoolHome({ params }: PageProps<"/[schoolCode]">) {
  return (
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
      <SchoolHomeContent params={params} />
    </Suspense>
  );
}

async function SchoolHomeContent({ params }: { params: PageProps<"/[schoolCode]">["params"] }) {
  const { schoolCode } = await params;
  const school = await getSchoolByCode(schoolCode);
  if (!school) notFound();

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 p-6">
      <header className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div>
          <p className="text-sm text-zinc-500">รหัสโรงเรียน {school.code}</p>
          <h1 className="text-2xl font-bold">{school.name}</h1>
        </div>
        <Link href={`/${school.code}/login`} className="text-sm text-blue-700 underline dark:text-blue-400">
          เข้าสู่ระบบ
        </Link>
      </header>
      {school.status === "SUSPENDED" ? (
        <p className="mt-6 rounded-md bg-amber-50 p-4 text-amber-800">เว็บไซต์นี้ปิดให้บริการชั่วคราว</p>
      ) : (
        <p className="mt-6 text-zinc-600 dark:text-zinc-400">หน้าเว็บไซต์โรงเรียน (ธีมและเนื้อหาจะมาในระยะที่ 2)</p>
      )}
    </main>
  );
}
