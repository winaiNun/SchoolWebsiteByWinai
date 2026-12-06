import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { label } from "@/core/site/label";
import { LabelHeading } from "@/components/label-heading";
import { AppIcon } from "@/components/icons/registry";
import { getPublishedTopicBoards } from "@/core/topic-hub/public";

export async function generateMetadata({ params }: PageProps<"/[schoolCode]/hub">): Promise<Metadata> {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.topicHub) return {};
  return { title: label(site, "topicHub.title") };
}

export default function SchoolHubIndexPage(props: PageProps<"/[schoolCode]/hub">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <HubIndex {...props} />
    </Suspense>
  );
}

async function HubIndex({ params }: PageProps<"/[schoolCode]/hub">) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.topicHub) notFound();

  const boards = await getPublishedTopicBoards(site.school.id);

  return (
    <div className="space-y-6 py-6">
      <LabelHeading site={site} labelKey="topicHub.title" as="h1" />

      {boards.length === 0 ? (
        <p className="card p-6 text-center text-sm opacity-75">{label(site, "topicHub.empty")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((b) => (
            <Link
              key={b.id}
              href={`/${site.school.code}/hub/${b.slug}`}
              className="card flex flex-col gap-2 p-5 transition hover:-translate-y-0.5 hover:border-[var(--brand)]"
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-bold leading-snug">{b.title}</h2>
                <AppIcon name="next" className="mt-1 h-4 w-4 shrink-0 opacity-60" />
              </div>
              {b.description && <p className="line-clamp-3 text-sm opacity-75">{b.description}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
