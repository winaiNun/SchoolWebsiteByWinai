import { Suspense } from "react";
import { redirect } from "next/navigation";
import { refreshSite } from "@/core/tenant/cache";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { tenantDb } from "@/core/tenant/db";
import { MODULE_KEYS, MODULES, isModuleKey, manifestOf, type ModuleCategory } from "@/core/site/modules";
import { AppIcon } from "@/components/icons/registry";
import { PageHeader } from "@/components/backoffice/page-header";
import { Alert } from "@/components/backoffice/ui";
import { btn } from "@/components/backoffice/styles";

const CATEGORY: Record<ModuleCategory, string> = { website: "ส่วนของเว็บไซต์", school: "ระบบงานโรงเรียน" };

async function saveModules(form: FormData) {
  "use server";
  const schoolCode = String(form.get("schoolCode"));
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const tdb = tenantDb(school.id);
  const on = new Set(MODULE_KEYS.filter((k) => form.get(k) === "on"));
  // a module cannot stay on without what it depends on (manifest dependsOn)
  for (let changed = true; changed; ) {
    changed = false;
    for (const k of [...on]) {
      if ((manifestOf(k).dependsOn ?? []).some((d) => isModuleKey(d) && !on.has(d))) {
        on.delete(k);
        changed = true;
      }
    }
  }
  for (const key of MODULE_KEYS) {
    const enabled = on.has(key);
    await tdb.schoolModule.upsert({
      where: { schoolId_module: { schoolId: school.id, module: key } },
      update: { enabled },
      create: { schoolId: school.id, module: key, enabled },
    });
  }
  await refreshSite(schoolCode);
  redirect(`/${schoolCode}/manage/modules?saved=1`);
}

export default function ModulesPage(props: PageProps<"/[schoolCode]/manage/modules">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Modules {...props} />
    </Suspense>
  );
}

async function Modules({ params, searchParams }: PageProps<"/[schoolCode]/manage/modules">) {
  const { schoolCode } = await params;
  const { saved } = await searchParams;
  await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);

  return (
    <div className="max-w-2xl">
      <PageHeader title="ระบบย่อย" description="เปิดหรือปิดส่วนต่าง ๆ ของเว็บไซต์โรงเรียน ระบบที่ปิดจะหายจากเมนู หน้าแรก และหลังบ้าน" />
      {saved && <Alert tone="success" className="mb-4">บันทึกแล้ว</Alert>}
      <form action={saveModules} className="flex flex-col gap-5">
        <input type="hidden" name="schoolCode" value={schoolCode} />
        {(Object.keys(CATEGORY) as ModuleCategory[]).map((cat) => (
          <section key={cat}>
            <h2 className="mb-2 text-sm font-semibold text-zinc-500">{CATEGORY[cat]}</h2>
            <div className="flex flex-col gap-2">
              {MODULE_KEYS.filter((k) => MODULES[k].category === cat).map((k) => {
                const m = manifestOf(k);
                return (
                  <label key={k} className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 has-checked:border-blue-300 has-checked:bg-blue-50/40 dark:border-zinc-800 dark:bg-zinc-900 dark:has-checked:border-blue-800 dark:has-checked:bg-blue-950/30">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      <AppIcon name={m.icon} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{m.label}</span>
                      <span className="block text-sm text-zinc-500">{m.description}</span>
                      {m.dependsOn?.length ? (
                        <span className="mt-1 block text-xs text-amber-700 dark:text-amber-400">ต้องเปิด: {m.dependsOn.map((d) => (isModuleKey(d) ? MODULES[d].label : d)).join(", ")}</span>
                      ) : null}
                    </span>
                    <input type="checkbox" name={k} defaultChecked={site?.modules[k]} className="mt-2 h-5 w-5 shrink-0" />
                  </label>
                );
              })}
            </div>
          </section>
        ))}
        <button className={`${btn("primary")} self-start`}>บันทึก</button>
      </form>
    </div>
  );
}
