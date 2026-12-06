import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { commonTexts, label } from "@/core/site/label";
import { LabelHeading } from "@/components/label-heading";
import { PageSections } from "@/components/page-sections";
import { getPublicMediaLibrary } from "@/core/media-library/public";
import { isMediaKind } from "@/core/media-library/meta";
import { MediaLibraryExplorer } from "@/components/media-library-strip";

export async function generateMetadata({ params }: PageProps<"/[schoolCode]/resources">): Promise<Metadata> {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.mediaLibrary) return {};
  return { title: label(site, "mediaLibrary.title") };
}

export default function SchoolResourcesPage(props: PageProps<"/[schoolCode]/resources">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <ResourcesContent {...props} />
    </Suspense>
  );
}

async function ResourcesContent({ params, searchParams }: PageProps<"/[schoolCode]/resources">) {
  const [{ schoolCode }, sp] = await Promise.all([params, searchParams]);
  const site = await getSite(schoolCode);
  if (!site || !site.modules.mediaLibrary) notFound();

  const allItems = await getPublicMediaLibrary(site.school.id, site.school.code);
  const initialKind = typeof sp.kind === "string" && isMediaKind(sp.kind) ? sp.kind : null;
  const common = commonTexts(site);

  const main = (
    <div className="space-y-6">
      <LabelHeading
        site={site}
        labelKey="mediaLibrary.title"
        as="h1"
        action={<span className="text-sm opacity-75">{label(site, "mediaLibrary.count", { count: allItems.length })}</span>}
      />

      <MediaLibraryExplorer
        items={allItems}
        statsUrl={`/${site.school.code}/resources/stats`}
        initialKind={initialKind}
        texts={{
          all: label(site, "mediaLibrary.all"),
          empty: label(site, "mediaLibrary.empty"),
          sourceSchool: label(site, "mediaLibrary.sourceSchool"),
          sourceCentral: label(site, "mediaLibrary.sourceCentral"),
          open: label(site, "mediaLibrary.open"),
          views: label(site, "mediaLibrary.views"),
          like: label(site, "mediaLibrary.like"),
          liked: label(site, "mediaLibrary.liked"),
          byAuthor: label(site, "mediaLibrary.byAuthor"),
          centralAuthor: label(site, "mediaLibrary.centralAuthor"),
          searchPlaceholder: label(site, "mediaLibrary.searchPlaceholder"),
          noResult: label(site, "mediaLibrary.noResult"),
          showing: label(site, "mediaLibrary.showing"),
          perPage: label(site, "mediaLibrary.perPage"),
          viewGrid: label(site, "mediaLibrary.viewGrid"),
          viewTable: label(site, "mediaLibrary.viewTable"),
          prev: common.prev,
          next: common.next,
        }}
      />
    </div>
  );

  return <PageSections site={site} page="resources" render={(s) => (s.type === "main" ? main : null)} />;
}
