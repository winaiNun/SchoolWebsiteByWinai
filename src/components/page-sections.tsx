import { Fragment } from "react";
import type { Site } from "@/core/site/data";
import { bgClasses, SECTIONS, type PageKey, type Section, type SectionBg } from "@/core/site/sections";
import { mediaUrl } from "@/core/site/urls";
import { slideshowTexts } from "@/core/site/label";
import { getLiveSlideshow } from "@/core/slideshow/public";
import { Slideshow } from "@/components/slideshow/slideshow";
import { getLiveContentBlock } from "@/core/blocks/public";
import { ContentBlockRenderer } from "@/components/blocks/content-block-renderer";
import { SiteHero } from "@/components/site-hero";
import { tenantPathSegment } from "@/core/district";

/**
 * Renders a page's ordered sections (PLAN §7.4). Built-in content comes from `render`
 * (the page's own body is the "main" section); slideshows are handled here.
 */
export function PageSections({ site, page, render }: { site: Site; page: PageKey; render: (s: Section) => React.ReactNode }) {
  const visible = site.settings.pageSections[page].filter((s) => {
    const mod = SECTIONS[s.type].module;
    return s.enabled && (mod === null || site.modules[mod]);
  });
  return (
    <div className={`page-sections flex flex-col ${page === "home" ? "sec-home" : "sec-page"}`}>
      {visible.map((s) =>
        s.type === "hero" ? (
          <SiteHero key={s.id} site={site} fullBleed={Boolean(s.fullBleed)} />
        ) : s.type === "slideshow" ? (
          <SlideshowSection key={s.id} site={site} section={s} />
        ) : s.type === "block" ? (
          s.bg ? (
            <SectionBackground key={s.id} bg={s.bg} code={site.school.code}>
              <ContentBlockSection site={site} section={s} />
            </SectionBackground>
          ) : (
            <ContentBlockSection key={s.id} site={site} section={s} />
          )
        ) : s.bg ? (
          <SectionBackground key={s.id} bg={s.bg} code={site.school.code}>
            {render(s)}
          </SectionBackground>
        ) : (
          <Fragment key={s.id}>{render(s)}</Fragment>
        ),
      )}
    </div>
  );
}

async function SlideshowSection({ site, section }: { site: Site; section: Section }) {
  if (!section.slideshowId) return null;
  const show = await getLiveSlideshow(site.school.id, site.school.code, section.slideshowId);
  if (!show) return null;
  return <Slideshow {...show} texts={slideshowTexts(site)} fullBleed={section.fullBleed} />;
}

async function ContentBlockSection({ site, section }: { site: Site; section: Section }) {
  if (!section.blockId) return null;
  const block = await getLiveContentBlock(site.school.id, site.school.code, section.blockId);
  if (!block) return null;
  const seg = tenantPathSegment(site.school);
  const content = <ContentBlockRenderer block={block} schoolSeg={seg} />;
  if (section.fullBleed && !section.bg) {
    return <div className="full-bleed px-4 sm:px-6 lg:px-10">{content}</div>;
  }
  return content;
}

/**
 * Band behind a section (colour, pattern or picture with a veil). "full" spans the screen width with
 * the content kept in the site width; "box" is a rounded panel inside the content width.
 * The picture is decorative (alt=""), lazy, and never carries text.
 */
function SectionBackground({ bg, code, children }: { bg: SectionBg; code: string; children: React.ReactNode }) {
  const cls = `sec-bg ${bgClasses(bg)} ${bg.width === "full" ? "full-bleed" : "sec-bg-box"}`;
  return (
    <div className={cls}>
      {bg.imageKey && (
        // eslint-disable-next-line @next/next/no-img-element -- our resized media, decorative
        <img src={mediaUrl(code, bg.imageKey)} alt="" aria-hidden loading="lazy" decoding="async" className="sec-bg-img" />
      )}
      <div className="sec-bg-inner">{children}</div>
    </div>
  );
}
