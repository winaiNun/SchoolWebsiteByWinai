import type { Site } from "./data";
import { resolveLabel, resolveLabelIcon, type LabelKey } from "./labels";

/** Text for a visitor-facing key, as this school named it (falls back to the default). */
export function label(site: Site, key: LabelKey) {
  return resolveLabel(site.settings.labels, key, site.school.name);
}

/** Icon for a heading key, as this school chose it. */
export function labelIcon(site: Site, key: LabelKey) {
  return resolveLabelIcon(site.settings.labels, key) ?? "hash";
}
