import { Fragment } from "react";
import type { Site } from "@/core/site/data";
import { SECTIONS, type PageKey, type Section } from "@/core/site/sections";
import { slideshowTexts } from "@/core/site/label";
import { getLiveSlideshow } from "@/core/slideshow/public";
import { Slideshow } from "@/components/slideshow/slideshow";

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
    <div className={`page-sections flex flex-col ${page === "home" ? "gap-12 sm:gap-14" : "gap-8 sm:gap-10"}`}>
      {visible.map((s) =>
        s.type === "slideshow" ? <SlideshowSection key={s.id} site={site} section={s} /> : <Fragment key={s.id}>{render(s)}</Fragment>,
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
