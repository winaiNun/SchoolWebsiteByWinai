import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { devQuickLoginEnabled } from "@/core/auth/dev";
import { LoginForm } from "@/components/login-form";
import { DevQuickLogin } from "@/components/dev-quick-login";
import { AppIcon } from "@/components/icons/registry";

export const metadata: Metadata = { title: "เข้าสู่ระบบแอดมินใหญ่" };

export default function AdminLoginPage() {
  return (
    <main className="grid min-h-dvh flex-1 bg-zinc-50 lg:grid-cols-[1.05fr_1fr] dark:bg-zinc-950" style={{ "--brand": "#0f172a", "--brand-fg": "#ffffff" } as React.CSSProperties}>
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-blue-900 px-6 py-8 text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-blue-500/20 blur-2xl" />
        <Link href="/" className="relative inline-flex w-fit items-center gap-1.5 self-start rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium hover:bg-white/20">
          <AppIcon name="back" className="h-4 w-4" /> กลับหน้าหลัก
        </Link>
        <div className="relative mt-6 flex items-center gap-4 lg:mt-0 lg:flex-col lg:items-start lg:gap-6">
          <span aria-hidden className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20 lg:h-24 lg:w-24">
            <AppIcon name="landmark" className="h-8 w-8 lg:h-12 lg:w-12" strokeWidth={1.5} />
          </span>
          <div>
            <p className="text-sm text-blue-200">แพลตฟอร์มเว็บไซต์โรงเรียน</p>
            <h1 className="text-2xl font-bold leading-tight lg:text-4xl">ศูนย์ควบคุมแอดมินใหญ่</h1>
          </div>
        </div>
        <ul className="relative mt-10 hidden gap-3 text-sm text-blue-100 lg:grid">
          <li className="flex items-center gap-2"><AppIcon name="school" className="h-4 w-4" /> เพิ่มและจัดการโรงเรียน</li>
          <li className="flex items-center gap-2"><AppIcon name="budget" className="h-4 w-4" /> แพ็กเกจและการชำระเงิน</li>
          <li className="flex items-center gap-2"><AppIcon name="transparency" className="h-4 w-4" /> ความปลอดภัยและการสำรองข้อมูล</li>
        </ul>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-6">
            <span aria-hidden className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/10 text-slate-900 dark:bg-white/10 dark:text-white">
              <AppIcon name="lock" className="h-6 w-6" />
            </span>
            <h2 className="text-2xl font-bold">เข้าสู่ระบบแอดมินใหญ่</h2>
            <p className="mt-1 text-sm text-zinc-500">สำหรับผู้ดูแลแพลตฟอร์มเท่านั้น</p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <LoginForm mode="platform" redirectTo="/admin" />
          </div>
          <Suspense>
            <DevButtons />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

// Reads env at request time (keeps the rest of the page static)
async function DevButtons() {
  await connection();
  if (!devQuickLoginEnabled()) return null;
  return (
    <div className="mt-4">
      <DevQuickLogin buttons={[{ label: "แอดมินใหญ่", target: { kind: "platform" }, redirectTo: "/admin" }]} />
    </div>
  );
}
