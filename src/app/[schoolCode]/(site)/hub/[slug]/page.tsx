import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { label, slideshowTexts } from "@/core/site/label";
import { getPublicTopicBoard } from "@/core/topic-hub/public";
import { getLiveSlideshow } from "@/core/slideshow/public";
import { Slideshow } from "@/components/slideshow/slideshow";
import { TopicSectionBlock } from "@/components/topic-hub-view";
import { AppIcon } from "@/components/icons/registry";

export async function generateMetadata({ params }: PageProps<"/[schoolCode]/hub/[slug]">): Promise<Metadata> {
  const { schoolCode, slug } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.topicHub) return {};
  const board = await getPublicTopicBoard(site.school.id, site.school.code, slug);
  return board ? { title: board.title, description: board.description ?? undefined } : {};
}

export default function SchoolHubBoardPage(props: PageProps<"/[schoolCode]/hub/[slug]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <HubBoard {...props} />
    </Suspense>
  );
}

async function HubBoard({ params }: PageProps<"/[schoolCode]/hub/[slug]">) {
  const { schoolCode, slug } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.topicHub) notFound();

  const board = await getPublicTopicBoard(site.school.id, site.school.code, slug);
  if (!board) notFound();

  const slideshow = board.slideshowId
    ? await getLiveSlideshow(site.school.id, site.school.code, board.slideshowId)
    : null;

  const texts = {
    empty: label(site, "topicHub.empty"),
    openLink: label(site, "topicHub.openLink"),
    viewCards: label(site, "topicHub.viewCards"),
    viewRows: label(site, "topicHub.viewRows"),
    openDrive: label(site, "topicHub.openDrive"),
    driveLoading: label(site, "topicHub.driveLoading"),
    driveEmpty: label(site, "topicHub.driveEmpty"),
    driveSearch: label(site, "topicHub.driveSearch"),
    driveNoResult: label(site, "topicHub.driveNoResult"),
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Optional full-bleed header slideshow */}
      {slideshow && (
        <div className="full-bleed">
          <Slideshow {...slideshow} texts={slideshowTexts(site)} fullBleed />
        </div>
      )}

      {/* Board header + quick-jump pills */}
      <header className="space-y-3 pt-4">
        <Link
          href={`/${site.school.code}/hub`}
          className="inline-flex items-center gap-1 text-xs font-medium opacity-70 hover:underline"
        >
          <AppIcon name="back" className="h-3.5 w-3.5" />
          {label(site, "topicHub.allBoards")}
        </Link>
        <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{board.title}</h1>
        {board.description && <p className="max-w-3xl text-sm opacity-80 sm:text-base">{board.description}</p>}
        {board.sections.length > 1 && (
          <nav aria-label="สารบัญหัวข้อ" className="flex flex-wrap gap-2 pt-1">
            {board.sections.map((sec) => (
              <a
                key={sec.id}
                href={`#sec-${sec.id}`}
                className="rounded-full border border-black/15 px-3 py-1 text-xs font-medium transition hover:border-[var(--brand)] hover:text-[var(--brand-text,var(--brand))] dark:border-white/20"
              >
                {sec.title}
              </a>
            ))}
          </nav>
        )}
      </header>

      {/* Sections */}
      <div className="space-y-8">
        {board.sections.length === 0 ? (
          <p className="card p-6 text-center text-sm opacity-75">{texts.empty}</p>
        ) : (
          board.sections.map((sec, idx) => (
            <TopicSectionBlock
              key={sec.id}
              section={sec}
              index={idx + 1}
              driveApiUrl={`/${site.school.code}/hub/drive`}
              texts={texts}
            />
          ))
        )}
      </div>
    </div>
  );
}
