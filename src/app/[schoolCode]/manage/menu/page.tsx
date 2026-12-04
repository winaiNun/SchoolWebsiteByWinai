import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { contrastText } from "@/core/site/themes";
import { themeTexts } from "@/core/site/label";
import { getLinkTargets } from "@/core/site/link-targets";
import { defaultMenu, SYSTEM_PAGES, type SystemPage } from "@/core/site/menu";
import { publishedPageMap, systemLabels } from "@/core/site/menu-server";
import type { PageSnapshot } from "@/core/pages";
import { PageHeader } from "@/components/backoffice/page-header";
import { MenuEditor } from "./menu-editor";

export default function MenuPage({ params }: PageProps<"/[schoolCode]/manage/menu">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Menu params={params} />
    </Suspense>
  );
}

async function Menu({ params }: { params: PageProps<"/[schoolCode]/manage/menu">["params"] }) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site) notFound();

  const labels = systemLabels(site);
  const [published, allPages, targets] = await Promise.all([
    site.modules.pages ? publishedPageMap(school.id) : Promise.resolve({}),
    site.modules.pages
      ? tenantDb(school.id).page.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true, slug: true, publishedAt: true, published: true } })
      : Promise.resolve([]),
    getLinkTargets(site),
  ]);

  return (
    <div className="flex w-full flex-col">
      <PageHeader
        title="เมนูเว็บไซต์"
        description="จัดเมนูบนหัวเว็บ: ลิงก์ตรง เมนูย่อย หรือเมก้าเมนู (แผงกว้างหลายคอลัมน์) — ติ๊ก “ท้ายเว็บ” ที่ลิงก์ที่อยากให้แสดงในเมนูท้ายเว็บด้วย"
      />
      <MenuEditor
        schoolCode={school.code}
        schoolName={school.name}
        initial={site.settings.navMenu ?? defaultMenu()}
        custom={Boolean(site.settings.navMenu)}
        options={{
          system: (Object.keys(SYSTEM_PAGES) as SystemPage[]).map((k) => ({ key: k, label: labels[k], available: !SYSTEM_PAGES[k].module || site.modules[SYSTEM_PAGES[k].module!] })),
          pages: allPages.map((p) => ({ id: p.id, title: (p.published as PageSnapshot | null)?.title ?? p.title, published: Boolean(p.publishedAt) })),
          paths: targets.filter((g) => g.key === "news" || g.key === "albums").map((g) => ({ label: g.label, items: g.items })),
          pagesModule: site.modules.pages,
        }}
        preview={{
          modules: site.modules,
          systemLabels: labels,
          pages: published,
          theme: site.settings.theme,
          brand: site.settings.primaryColor,
          brandFg: contrastText(site.settings.primaryColor),
          themeTexts: themeTexts(site),
        }}
      />
    </div>
  );
}
