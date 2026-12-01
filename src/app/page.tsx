// Phase 0 placeholder. Platform landing page comes later; school sites live at /{schoolCode}.
export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="max-w-lg text-center">
        <h1 className="text-3xl font-bold">แพลตฟอร์มเว็บไซต์โรงเรียน</h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">
          ระยะ 0: ตั้งโปรเจกต์เรียบร้อย — ตรวจสถานะระบบได้ที่{" "}
          <a className="underline" href="/api/health">
            /api/health
          </a>
        </p>
      </div>
    </main>
  );
}
