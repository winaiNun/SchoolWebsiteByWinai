import Link from "next/link";

// Platform landing placeholder. School sites live at /{schoolCode}.
export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="max-w-lg text-center">
        <h1 className="text-3xl font-bold">แพลตฟอร์มเว็บไซต์โรงเรียน</h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">ระยะที่ 1: แกนระบบ multi-tenant</p>
        <nav className="mt-6 flex justify-center gap-4 text-sm">
          <Link className="text-blue-700 underline dark:text-blue-400" href="/admin">
            แอดมินใหญ่
          </Link>
          <Link className="text-blue-700 underline dark:text-blue-400" href="/1000000001">
            โรงเรียนตัวอย่าง
          </Link>
          <Link className="text-blue-700 underline dark:text-blue-400" href="/api/health" prefetch={false}>
            สถานะระบบ
          </Link>
        </nav>
      </div>
    </main>
  );
}
