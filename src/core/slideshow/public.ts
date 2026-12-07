import "server-only";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { mediaUrl } from "@/core/site/urls";
import {
  isSlideAspect,
  isSlideEffect,
  isSlideFont,
  isSlideShade,
  isSlideTextPos,
  resolveSlideMediaUrl,
  type SlideAspect,
  type SlideEffect,
  type SlideFont,
  type SlideShade,
  type SlideTextPos,
  type SlideView,
} from "./meta";

const UUID = /^[0-9a-f-]{36}$/i;

/** A slideshow with only the slides that are live right now (null when none). */
export async function getLiveSlideshow(schoolId: string, schoolCode: string, slideshowId: string) {
  if (!UUID.test(slideshowId)) return null;
  return cachedSlideshow(schoolId, schoolCode, slideshowId);
}

// "minutes": slides with a start/end time switch on/off within about a minute
async function cachedSlideshow(schoolId: string, schoolCode: string, slideshowId: string) {
  "use cache";
  cacheForSchool(schoolId, "minutes");
  const now = new Date();
  const show = await tenantDb(schoolId).slideshow.findFirst({
    where: { id: slideshowId },
    select: {
      aspect: true,
      intervalSec: true,
      effect: true,
      textPos: true,
      shade: true,
      titleFont: true,
      showArrows: true,
      showDots: true,
      slides: {
        where: {
          enabled: true,
          OR: [{ startsAt: null }, { startsAt: { lte: now } }],
          AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
        },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!show || show.slides.length === 0) return null;
  const slides: SlideView[] = show.slides.map((s) => ({
    id: s.id,
    image: resolveSlideMediaUrl(s.imageKey, schoolCode),
    mobileImage: s.mobileImageKey ? resolveSlideMediaUrl(s.mobileImageKey, schoolCode) : null,
    focusX: s.focusX,
    focusY: s.focusY,
    title: s.title,
    caption: s.caption,
    linkUrl: s.linkUrl,
    linkNewTab: s.linkNewTab,
    buttonText: s.buttonText,
    textPos: isSlideTextPos(s.textPos) ? s.textPos : null,
    video: s.videoKey ? mediaUrl(schoolCode, s.videoKey) : null,
    videoOnPhone: s.videoOnPhone,
  }));
  return {
    aspect: (isSlideAspect(show.aspect) ? show.aspect : "16/9") as SlideAspect,
    intervalSec: show.intervalSec,
    effect: (isSlideEffect(show.effect) ? show.effect : "slide") as SlideEffect,
    textPos: (isSlideTextPos(show.textPos) ? show.textPos : "bottom-left") as SlideTextPos,
    shade: (isSlideShade(show.shade) ? show.shade : "medium") as SlideShade,
    titleFont: (isSlideFont(show.titleFont) ? show.titleFont : "inherit") as SlideFont,
    showArrows: show.showArrows,
    showDots: show.showDots,
    slides,
  };
}
