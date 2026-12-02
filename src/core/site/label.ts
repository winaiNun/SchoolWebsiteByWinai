import type { Site } from "./data";
import { resolveHeadingLook, resolveLabel, resolveLabelColor, resolveLabelIcon, type LabelKey } from "./labels";

/** Text for a visitor-facing key, as this school named it (falls back to the default). */
export function label(site: Site, key: LabelKey) {
  return resolveLabel(site.settings.labels, key, site.school.name);
}

/** Icon for a heading key, as this school chose it. */
/** Hover / screen-reader text for the news view, click and like counters. */
export function newsStatLabels(site: Site) {
  return {
    newTab: label(site, "news.newTab"),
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
