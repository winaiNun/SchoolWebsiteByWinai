import { Suspense } from "react";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { FILE_AREAS, storageUsage, type FileArea } from "@/core/files";
import { mediaUrl } from "@/core/site/urls";
import { formatThaiDate } from "@/core/thai-date";
import { AppIcon } from "@/components/icons/registry";
import { rescan } from "./actions";

const AREA_COLOR: Record<FileArea, string> = {
  news: "bg-blue-500",
  gallery: "bg-violet-500",
  website: "bg-emerald-500",
  staff: "bg-amber-500",
  students: "bg-pink-500",
  other: "bg-zinc-400",
};

function size(b: number) {
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(2)} GB`;
  if (b >= 1024 ** 2) return `${(b / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(b / 1024))} KB`;
}

export default function FilesPage(props: PageProps<"/[schoolCode]/manage/files">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Files {...props} />
    </Suspense>
  );
}

async function Files({ params, searchParams }: PageProps<"/[schoolCode]/manage/files">) {
  const { schoolCode } = await params;
  const sp = await searchParams;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const [usage, recent] = await Promise.all([
    storageUsage(school.id),
    tenantDb(school.id).storedFile.findMany({ where: { schoolId: school.id }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);
  const pct = Math.min(100, (usage.used / usage.quota) * 100);
  const files = recent.length;

  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 text-xl font-bold">ไฟล์และพื้นที่เก็บข้อมูล</h1>
      <p className="mb-5 text-sm text-zinc-500">ทุกภาพ ไฟล์แนบ และวิดีโอที่โรงเรียนอัปโหลด รวมพื้นที่ที่ใช้และโควตา</p>

      {sp.scanned && (
        <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          ตรวจนับจากที่เก็บจริงแล้ว: {String(sp.scanned)} ไฟล์ (เพิ่มรายการ {String(sp.added)} · ลบรายการที่ไม่มีไฟล์ {String(sp.removed)})
        </p>
      )}

      <section className="mb-5 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-2 flex items-end justify-between gap-3">
          <p>
            <span className="text-2xl font-bold tabular-nums">{size(usage.used)}</span>
            <span className="text-zinc-500"> จาก {size(usage.quota)}</span>
          </p>
          <span className={`text-sm font-semibold tabular-nums ${pct >= 90 ? "text-red-600 dark:text-red-400" : "text-zinc-500"}`}>{pct.toFixed(1)}%</span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800" role="img" aria-label={`ใช้ไป ${pct.toFixed(1)}%`}>
          {usage.byArea.map((a) => (
            <span key={a.area} className={AREA_COLOR[a.area] ?? AREA_COLOR.other} style={{ width: `${(a.bytes / usage.quota) * 100}%` }} />
          ))}
        </div>
        <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          {usage.byArea.map((a) => (
            <li key={a.area} className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${AREA_COLOR[a.area] ?? AREA_COLOR.other}`} />
              <span className="flex-1">{FILE_AREAS[a.area]?.label ?? a.area}</span>
              <span className="tabular-nums text-zinc-500">
                {a.count} ไฟล์ · {size(a.bytes)}
              </span>
            </li>
          ))}
        </ul>
        {pct >= 90 && <p className="mt-3 text-sm text-red-600 dark:text-red-400">พื้นที่ใกล้เต็ม — เมื่อเต็มแล้วจะอัปโหลดไฟล์ใหม่ไม่ได้ ลบข่าว/อัลบั้มที่ไม่ใช้ หรือติดต่อผู้ดูแลระบบเพื่อขยายโควตา</p>}
        <form action={rescan} className="mt-4 flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <input type="hidden" name="schoolCode" value={schoolCode} />
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800">
            <AppIcon name="search" className="h-4 w-4" /> ตรวจนับจากที่เก็บจริง
          </button>
          <span className="text-xs text-zinc-500">ใช้เมื่อตัวเลขดูไม่ตรง หรือมีไฟล์เก่าจากก่อนเปิดระบบนี้</span>
        </form>
      </section>

      <h2 className="mb-2 font-semibold">ไฟล์ล่าสุด</h2>
      {files === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">ยังไม่มีรายการ — กด “ตรวจนับจากที่เก็บจริง” เพื่อนับไฟล์ที่มีอยู่แล้ว</p>
      ) : (
        <ul className="divide-y divide-zinc-100 overflow-hidden rounded-2xl border border-zinc-200 bg-white text-sm dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
          {recent.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${AREA_COLOR[f.module as FileArea] ?? AREA_COLOR.other}`} />
              <a
                href={f.visibility === "PRIVATE" ? `/${schoolCode}/manage/files/${f.id}` : mediaUrl(schoolCode, f.key)}
                target={f.visibility === "PRIVATE" ? undefined : "_blank"}
                rel="noreferrer"
                className="min-w-0 flex-1 truncate hover:underline"
              >
                {f.name}
              </a>
              {f.visibility === "PRIVATE" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  <AppIcon name="lock" className="h-3 w-3" /> ส่วนตัว
                </span>
              )}
              <span className="hidden w-28 text-right text-xs text-zinc-500 sm:block">{formatThaiDate(f.createdAt, { short: true })}</span>
              <span className="w-20 text-right tabular-nums text-zinc-500">{size(f.size)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
