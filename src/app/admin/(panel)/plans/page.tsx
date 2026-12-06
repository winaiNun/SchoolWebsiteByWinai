import { Suspense } from "react";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { ensureDefaultPlans } from "@/core/entitlements";
import { PageHeader } from "@/components/backoffice/page-header";
import { PlanForm } from "./plan-form";
import { togglePlanActive } from "./actions";
import { btn } from "@/components/backoffice/styles";
import { MODULES, isModuleKey } from "@/core/site/modules";

export default function AdminPlansPage() {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireSuperAdmin();
  await ensureDefaultPlans();
  const plans = await platformDb().plan.findMany({
    orderBy: [{ rank: "asc" }, { name: "asc" }],
    include: { _count: { select: { subscriptions: true } } },
  });

  return (
    <div className="w-full max-w-5xl space-y-6">
      <PageHeader
        title="แพ็กเกจและสิทธิ์การใช้งาน"
        description="กำหนดระดับแพ็กเกจ โควตาพื้นที่ และระบบย่อยที่รวม — จากนั้นไปเปิดสิทธิ์ให้แต่ละโรงเรียนได้ในหน้าข้อมูลโรงเรียน (การติดต่อ/ชำระเงินประสานงานนอกระบบ)"
      />

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-3 text-base font-semibold">เพิ่มแพ็กเกจใหม่</h2>
        <PlanForm />
      </section>

      <div className="space-y-4">
        {plans.map((p) => (
          <section
            key={p.id}
            className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold">{p.name}</h3>
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {p.code}
                  </span>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    Rank {p.rank}
                  </span>
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {p._count.subscriptions} โรงเรียน
                  </span>
                  {!p.active && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      ปิดใช้งาน
                    </span>
                  )}
                </div>
                {p.description && <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{p.description}</p>}
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  พื้นที่: {(p.storageQuotaMb / 1024).toFixed(1)} GB · ระบบย่อย:{" "}
                  {p.includedModules.map((m) => (isModuleKey(m) ? MODULES[m].label : m)).join(", ") || "—"}
                </p>
              </div>
              <form action={togglePlanActive}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="active" value={String(!p.active)} />
                <button className={btn("secondary", "sm")}>{p.active ? "ปิดใช้งานแพ็กเกจ" : "เปิดใช้งาน"}</button>
              </form>
            </div>
            <details className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
              <summary className="cursor-pointer text-sm font-medium text-blue-700 dark:text-blue-400">
                แก้ไขรายละเอียดแพ็กเกจ
              </summary>
              <div className="mt-3">
                <PlanForm initial={p} />
              </div>
            </details>
          </section>
        ))}
      </div>
    </div>
  );
}
