import { Suspense } from "react";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb, platformTx } from "@/core/tenant/db";
import { storageReachable } from "@/core/storage";
import { quotaBytes } from "@/core/files";
import { formatThaiDate } from "@/core/thai-date";
import { PageHeader } from "@/components/backoffice/page-header";
import { Card, Badge } from "@/components/backoffice/ui";
import { AppIcon, type IconName } from "@/components/icons/registry";
import nextPkg from "next/package.json";
import reactPkg from "react/package.json";
import prismaPkg from "prisma/package.json";

const fmt = new Intl.NumberFormat("th-TH");

export default function SystemPage() {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังตรวจ…</p>}>
      <SystemStatus />
    </Suspense>
  );
}

async function timed<T>(fn: () => Promise<T>) {
  const t0 = performance.now();
  try {
    const value = await fn();
    return { ok: true as const, value, ms: Math.round(performance.now() - t0) };
  } catch {
    return { ok: false as const, value: null, ms: Math.round(performance.now() - t0) };
  }
}

function Check({ icon, title, ok, detail }: { icon: IconName; title: string; ok: boolean; detail: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${ok ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300"}`}>
        <AppIcon name={icon} className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{detail}</span>
      </span>
      <Badge tone={ok ? "green" : "red"}>{ok ? "ปกติ" : "มีปัญหา"}</Badge>
    </div>
  );
}

async function SystemStatus() {
  await requireSuperAdmin();
  const [db, storage, counts] = await Promise.all([
    timed(() => platformTx((tx) => tx.$queryRaw<{ version: string; size: bigint }[]>`SELECT version() AS version, pg_database_size(current_database()) AS size`)),
    timed(() => storageReachable().then((ok) => (ok ? true : Promise.reject(new Error("unreachable"))))),
    Promise.all([platformDb().school.count(), platformDb().user.count(), platformDb().auditLog.count(), platformDb().storedFile.count()]),
  ]);
  const pg = db.value?.[0];
  const env = [
    { label: "โหมด", value: process.env.NODE_ENV === "production" ? "production" : "development" },
    { label: "โควตาไฟล์ต่อโรงเรียน", value: `${fmt.format(quotaBytes() / 1024 / 1024)} MB` },
    { label: "Google API (ซิงก์ Drive)", value: process.env.GOOGLE_API_KEY ? "ตั้งค่าแล้ว" : "ยังไม่ตั้ง" },
    { label: "Next.js / React / Prisma", value: `${nextPkg.version} / ${reactPkg.version} / ${prismaPkg.version}` },
    { label: "ตรวจเมื่อ", value: formatThaiDate(new Date(), { time: true }) },
  ];

  return (
    <div className="flex w-full max-w-5xl flex-col gap-5">
      <PageHeader title="สถานะระบบ" description="ตรวจการเชื่อมต่อฐานข้อมูลและที่เก็บไฟล์ ณ ตอนที่เปิดหน้านี้ (รีเฟรชเพื่อตรวจใหม่)" />
      <section className="grid gap-3 md:grid-cols-2">
        <Check icon="archive" title="ฐานข้อมูล PostgreSQL" ok={db.ok} detail={db.ok ? `${pg?.version.split(" ").slice(0, 2).join(" ")} · ${db.ms} ms · ขนาด ${(Number(pg?.size ?? 0) / 1024 / 1024).toFixed(0)} MB` : `เชื่อมต่อไม่ได้ (${db.ms} ms)`} />
        <Check icon="folder" title="ที่เก็บไฟล์ (S3)" ok={storage.ok} detail={storage.ok ? `เข้าถึงได้ · ${storage.ms} ms` : `เข้าถึงไม่ได้ (${storage.ms} ms)`} />
      </section>
      <div className="grid gap-5 md:grid-cols-2">
        <Card title="ข้อมูลในระบบ" icon="stats">
          <dl className="grid grid-cols-2 gap-4">
            {[
              ["โรงเรียน", counts[0]],
              ["บัญชีผู้ใช้", counts[1]],
              ["บันทึกการใช้งาน", counts[2]],
              ["ไฟล์ที่บันทึก", counts[3]],
            ].map(([k, v]) => (
              <div key={String(k)}>
                <dt className="text-xs text-zinc-500">{k}</dt>
                <dd className="text-xl font-bold tabular-nums">{fmt.format(Number(v))}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card title="การตั้งค่า" icon="settings" bodyClassName="">
          <dl className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {env.map((e) => (
              <div key={e.label} className="flex items-center justify-between gap-3 px-5 py-2.5">
                <dt className="text-zinc-500">{e.label}</dt>
                <dd className="text-right font-medium">{e.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
