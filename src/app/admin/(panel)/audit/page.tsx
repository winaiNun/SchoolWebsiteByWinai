import { Suspense } from "react";
import Link from "next/link";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { formatThaiDate } from "@/core/thai-date";
import { PageHeader } from "@/components/backoffice/page-header";
import { EmptyState, Badge } from "@/components/backoffice/ui";
import { btn, input, table as t } from "@/components/backoffice/styles";
import type { Prisma } from "@/generated/prisma/client";
import { ACTION_GROUPS, actionLabel } from "./actions-label";

const PER_PAGE = 50;

export default function AuditPage(props: PageProps<"/admin/audit">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
      <Audit {...props} />
    </Suspense>
  );
}

function detailText(d: Prisma.JsonValue) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return "";
  return Object.entries(d)
    .filter(([, v]) => v !== null && typeof v !== "object")
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(" · ");
}

async function Audit({ searchParams }: PageProps<"/admin/audit">) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const school = /^[0-9a-f-]{36}$/i.test(one("school")) ? one("school") : "";
  const group = ACTION_GROUPS.some((g) => g.key === one("group")) ? one("group") : "";
  const page = Math.max(1, Number(one("page")) || 1);
  const pdb = platformDb();
  const where: Prisma.AuditLogWhereInput = { ...(school && { schoolId: school }), ...(group && { action: { startsWith: group } }) };
  const [rows, total, schools] = await Promise.all([
    pdb.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { school: { select: { name: true, id: true } } } }),
    pdb.auditLog.count({ where }),
    pdb.school.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const userIds = [...new Set(rows.map((r) => r.userId).filter((x): x is string => !!x))];
  const users = new Map((await pdb.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, platformRole: true } })).map((u) => [u.id, u]));
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(school && { school }), ...(group && { group }), page: String(p) })}`;

  return (
    <div className="flex w-full max-w-6xl flex-col gap-5">
      <PageHeader title="บันทึกการใช้งาน" description="เหตุการณ์สำคัญของทุกโรงเรียน (เพิ่มได้อย่างเดียว ลบหรือแก้ไม่ได้) รวมการเข้าดูหลังบ้านของแอดมินใหญ่" />
      <form className="flex flex-wrap items-center gap-2">
        <select name="school" defaultValue={school} className={`${input} sm:w-72`} aria-label="โรงเรียน">
          <option value="">ทุกโรงเรียน</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select name="group" defaultValue={group} className={`${input} sm:w-48`} aria-label="ประเภท">
          <option value="">ทุกประเภท</option>
          {ACTION_GROUPS.map((g) => (
            <option key={g.key} value={g.key}>
              {g.label}
            </option>
          ))}
        </select>
        <button className={btn("primary")}>กรอง</button>
        {(school || group) && (
          <Link href="/admin/audit" className={btn("ghost")}>
            ล้างตัวกรอง
          </Link>
        )}
        <span className="ml-auto text-sm text-zinc-500">{new Intl.NumberFormat("th-TH").format(total)} รายการ</span>
      </form>

      {rows.length === 0 ? (
        <EmptyState icon="checklist" title="ไม่มีรายการ" description="ยังไม่มีเหตุการณ์ตามตัวกรองนี้" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className={t.wrap}>
            <table className={t.table}>
              <thead className={t.head}>
                <tr>
                  <th className={`${t.th} w-40`}>เวลา</th>
                  <th className={t.th}>เหตุการณ์</th>
                  <th className={`${t.th} hidden md:table-cell`}>โรงเรียน</th>
                  <th className={`${t.th} hidden lg:table-cell`}>ผู้ทำ</th>
                </tr>
              </thead>
              <tbody className={t.body}>
                {rows.map((r) => {
                  const u = r.userId ? users.get(r.userId) : undefined;
                  const platform = r.action.startsWith("platform.");
                  return (
                    <tr key={r.id} className={t.row}>
                      <td className={`${t.td} whitespace-nowrap align-top text-xs text-zinc-500`}>{formatThaiDate(r.createdAt, { short: true, time: true })}</td>
                      <td className={`${t.td} align-top`}>
                        <span className="flex flex-wrap items-center gap-2">
                          {platform && <Badge tone="amber">แอดมินใหญ่</Badge>}
                          <span className="font-medium">{actionLabel(r.action)}</span>
                        </span>
                        {detailText(r.detail) && <span className="mt-0.5 block break-all text-xs text-zinc-500">{detailText(r.detail)}</span>}
                        <span className="mt-0.5 block text-xs text-zinc-500 md:hidden">{r.school.name}</span>
                      </td>
                      <td className={`${t.td} hidden align-top md:table-cell`}>
                        <Link href={`/admin/schools/${r.school.id}`} className="hover:underline">
                          {r.school.name}
                        </Link>
                      </td>
                      <td className={`${t.td} hidden align-top text-zinc-600 lg:table-cell dark:text-zinc-400`}>{u?.name ?? (r.userId ? "—" : "ระบบ")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-2 text-sm" aria-label="เลขหน้า">
          {page > 1 && (
            <Link href={qs(page - 1)} className={btn("secondary", "sm")}>
              ก่อนหน้า
            </Link>
          )}
          <span className="px-2 text-zinc-500">
            หน้า {page} / {pages}
          </span>
          {page < pages && (
            <Link href={qs(page + 1)} className={btn("secondary", "sm")}>
              ถัดไป
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
