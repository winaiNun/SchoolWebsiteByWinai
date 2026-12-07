import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canManageModule, requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { PageHeader } from "@/components/backoffice/page-header";
import { AppIcon } from "@/components/icons/registry";
import {
  isBlockKind,
  resolveBlockImageUrl,
  type ContentBlockView,
  type ImageLinksConfig,
} from "@/core/blocks/meta";
import { BlocksManager, type CatalogBlockItem, type ManagedBlock } from "./blocks-manager";

export default function BlocksManagePage({ params }: PageProps<"/[schoolCode]/manage/blocks">) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-zinc-500">กำลังโหลดบล็อกตกแต่งหน้าเว็บ…</p>}>
      <BlocksContent params={params} />
    </Suspense>
  );
}

function hydrateBlockConfig(kind: string, rawConfig: unknown, schoolCode?: string): ContentBlockView["config"] {
  const rawCfg = (rawConfig && typeof rawConfig === "object" ? rawConfig : {}) as Record<string, unknown>;
  if (kind === "IMAGE_LINKS") {
    const imgCfg = rawCfg as unknown as ImageLinksConfig;
    return {
      ...imgCfg,
      cols: imgCfg.cols || 3,
      items: Array.isArray(imgCfg.items)
        ? imgCfg.items.map((it) => ({
            ...it,
            imageUrl: resolveBlockImageUrl(it.imageKey, schoolCode),
          }))
        : [],
    };
  }
  return rawCfg as unknown as ContentBlockView["config"];
}

async function BlocksContent({ params }: { params: PageProps<"/[schoolCode]/manage/blocks">["params"] }) {
  const { schoolCode } = await params;
  const { school, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  if (!canManageModule(membership, "blocks")) notFound();
  const isAdmin = membership.role === "SCHOOL_ADMIN";
  const isDistrict = school.siteType === "EDUCATION_AREA";

  const tdb = tenantDb(school.id);
  const pdb = platformDb();

  const [rows, teachers, centralRows, parentSite] = await Promise.all([
    tdb.contentBlock.findMany({ orderBy: [{ updatedAt: "desc" }] }),
    isAdmin
      ? pdb.membership.findMany({
          where: { schoolId: school.id, role: "TEACHER" },
          include: { user: { select: { name: true, email: true } } },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
    pdb.centralContentBlock.findMany({
      where: { published: true },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    }),
    school.parentSiteId
      ? pdb.school.findUnique({ where: { id: school.parentSiteId }, select: { id: true, code: true, name: true } })
      : Promise.resolve(null),
  ]);

  const districtRows = parentSite
    ? await tenantDb(parentSite.id).contentBlock.findMany({
        where: { shareWithChildren: true, enabled: true },
        orderBy: [{ updatedAt: "desc" }],
      })
    : [];

  const blocks: ManagedBlock[] = rows
    .filter((r) => isBlockKind(r.kind))
    .map((r) => ({
      id: r.id,
      kind: r.kind as ContentBlockView["kind"],
      name: r.name,
      style: r.style,
      enabled: r.enabled,
      shareWithChildren: r.shareWithChildren,
      sourceLabel: r.sourceLabel ?? undefined,
      sourceCentralId: r.sourceCentralId ?? undefined,
      sourceBlockId: r.sourceBlockId ?? undefined,
      config: hydrateBlockConfig(r.kind, r.config, schoolCode),
    }));

  const centralBlocks: CatalogBlockItem[] = centralRows
    .filter((r) => isBlockKind(r.kind))
    .map((r) => ({
      id: r.id,
      kind: r.kind as ContentBlockView["kind"],
      name: r.name,
      style: r.style,
      category: r.category,
      description: r.description ?? undefined,
      config: hydrateBlockConfig(r.kind, r.config),
    }));

  const districtBlocks: CatalogBlockItem[] = districtRows
    .filter((r) => isBlockKind(r.kind))
    .map((r) => ({
      id: r.id,
      kind: r.kind as ContentBlockView["kind"],
      name: r.name,
      style: r.style,
      category: parentSite?.name ?? "เขตพื้นที่",
      config: hydrateBlockConfig(r.kind, r.config, parentSite?.code),
    }));

  return (
    <div className="max-w-6xl space-y-6">
      <PageHeader
        title="บล็อกตกแต่งหน้าเว็บ"
        description={
          isDistrict
            ? "สร้างภาพลิงก์ ปุ่มโฆษณา ตัวอักษรแอนิเมต และวิดีโอ YouTube สำหรับเว็บเขตพื้นที่ และสามารถแชร์ให้โรงเรียนในสังกัดดึงไปใช้งานได้"
            : "สร้างภาพลิงก์ ปุ่มโฆษณา ตัวอักษรแอนิเมต และวิดีโอ YouTube หรือดึงจากคลังกลาง/เขตพื้นที่มาใช้งานได้ในคลิกเดียว"
        }
        actions={
          isAdmin ? (
            <Link
              href={`/${schoolCode}/manage/settings`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <AppIcon name="settings" className="h-4 w-4" />
              จัดวางในหน้าเว็บ →
            </Link>
          ) : undefined
        }
      />

      <BlocksManager
        schoolCode={schoolCode}
        isAdmin={isAdmin}
        isDistrict={isDistrict}
        blocks={blocks}
        centralBlocks={centralBlocks}
        districtBlocks={districtBlocks}
        parentDistrictName={parentSite?.name ?? null}
        teachers={teachers.map((t) => ({
          membershipId: t.id,
          name: t.user.name,
          email: t.user.email,
          delegated: t.delegatedModules.includes("blocks"),
        }))}
      />
    </div>
  );
}
