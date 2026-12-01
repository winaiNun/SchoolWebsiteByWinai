import { LoginForm } from "@/components/login-form";

export default function AdminLoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 p-6 shadow-sm dark:border-zinc-800">
        <p className="text-sm text-zinc-500">แพลตฟอร์มเว็บไซต์โรงเรียน</p>
        <h1 className="mb-4 text-xl font-bold">เข้าสู่ระบบแอดมินใหญ่</h1>
        <LoginForm mode="platform" redirectTo="/admin" />
      </div>
    </main>
  );
}
