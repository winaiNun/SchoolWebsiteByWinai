import { Suspense } from "react";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { tenantDb } from "@/core/tenant/db";
import { MODULE_KEYS, MODULES } from "@/core/site/modules";

async function saveModules(form: FormData) {
  "use server";
  const schoolCode = String(form.get("schoolCode"));
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const tdb = tenantDb(school.id);
  for (const key of MODULE_KEYS) {
    const enabled = form.get(key) === "on";
    await tdb.schoolModule.upsert({
      where: { schoolId_module: { schoolId: school.id, module: key } },
      update: { enabled },
      create: { schoolId: school.id, module: key, enabled },
    });
  }
  revalidatePath(`/${schoolCode}`, "layout");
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
    <div className="max-w-xl">
      <h1 className="mb-1 text-xl font-bold">ระบบย่อย</h1>
      <p className="mb-4 text-sm text-zinc-500">เปิดหรือปิดส่วนต่าง ๆ ของเว็บไซต์โรงเรียน ระบบที่ปิดจะหายจากเมนูและหน้าแรก</p>
      {saved && <p className="mb-3 rounded-md bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">บันทึกแล้ว</p>}
      <form action={saveModules} className="flex flex-col gap-2">
        <input type="hidden" name="schoolCode" value={schoolCode} />
        {MODULE_KEYS.map((k) => (
          <label key={k} className="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
            <span>{MODULES[k].label}</span>
            <input type="checkbox" name={k} defaultChecked={site?.modules[k]} className="h-5 w-5" />
          </label>
        ))}
        <button className="mt-2 self-start rounded-md bg-blue-700 px-5 py-2 font-medium text-white hover:bg-blue-800">บันทึก</button>
      </form>
    </div>
  );
}
