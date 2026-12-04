import type { Site } from "./data";
import { resolveHeadingLook, resolveLabel, resolveLabelColor, resolveLabelIcon, type LabelKey } from "./labels";

/** Text for a visitor-facing key, as this school named it (falls back to the default). */
export function label(site: Site, key: LabelKey, vars?: Record<string, string | number>) {
  return resolveLabel(site.settings.labels, key, site.school.name, vars);
}

/** Icon for a heading key, as this school chose it. */
/** Hover / screen-reader text for the news view, click and like counters. */
export function newsStatLabels(site: Site) {
  return {
    newTab: label(site, "news.newTab"),
    external: label(site, "news.external"),
    views: label(site, "news.views"),
    clicks: label(site, "news.clicks"),
    likes: label(site, "news.likes"),
    like: label(site, "news.like"),
    liked: label(site, "news.liked"),
  };
}
export type NewsStatLabels = ReturnType<typeof newsStatLabels>;

export function labelIcon(site: Site, key: LabelKey) {
  return resolveLabelIcon(site.settings.labels, key) ?? "hash";
}

export function labelColor(site: Site, key: LabelKey) {
  return resolveLabelColor(site.settings.labels, key);
}

export function headingLook(site: Site, key: LabelKey) {
  return resolveHeadingLook(site.settings.labels, key);
}

/** Shared button/navigation texts for components that are reused across modules (placeholders kept). */
export function commonTexts(site: Site) {
  return {
    prev: label(site, "common.prev"),
    next: label(site, "common.next"),
    pageOf: label(site, "common.pageOf"),
    zoom: label(site, "common.zoom"),
    open: label(site, "common.open"),
    download: label(site, "common.download"),
    openNewTab: label(site, "common.openNewTab"),
    openMaps: label(site, "common.openMaps"),
    fullscreen: label(site, "common.fullscreen"),
    htmlFrame: label(site, "common.htmlFrame"),
    /** keeps {count}; the album embed fills it in */
    albumMore: label(site, "common.albumMore"),
    fbNotice: label(site, "common.fbNotice"),
    fbShow: label(site, "common.fbShow"),
    fbOpen: label(site, "common.fbOpen"),
  };
}
export type CommonTexts = ReturnType<typeof commonTexts>;

/** Texts for the light / dark / follow-device switch. */
export function themeTexts(site: Site) {
  return {
    title: label(site, "theme.title"),
    light: label(site, "theme.light"),
    dark: label(site, "theme.dark"),
    system: label(site, "theme.system"),
  };
}

/** Texts for the slideshow carousel (placeholders {n}/{total} kept). */
export function slideshowTexts(site: Site) {
  return {
    region: label(site, "common.slideRegion"),
    prev: label(site, "common.slidePrev"),
    next: label(site, "common.slideNext"),
    pause: label(site, "common.slidePause"),
    play: label(site, "common.slidePlay"),
    of: label(site, "common.slideOf"),
    more: label(site, "common.slideMore"),
    video: videoTexts(site),
  };
}
export type SlideshowTexts = ReturnType<typeof slideshowTexts>;

/** Texts for banner/slide video controls. */
export function videoTexts(site: Site) {
  return {
    pause: label(site, "common.videoPause"),
    play: label(site, "common.videoPlay"),
    unmute: label(site, "common.videoUnmute"),
    mute: label(site, "common.videoMute"),
  };
}
export type VideoTexts = ReturnType<typeof videoTexts>;
