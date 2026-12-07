import "server-only";
import { tenantDb } from "@/core/tenant/db";
import {
  isBlockKind,
  resolveBlockImageUrl,
  type ContentBlockView,
  type ImageLinksConfig,
} from "./meta";

/** Load one enabled ContentBlock for public rendering (resolves image keys to public media URLs). */
export async function getLiveContentBlock(
  schoolId: string,
  schoolCode: string,
  blockId: string,
): Promise<ContentBlockView | null> {
  const row = await tenantDb(schoolId).contentBlock.findFirst({
    where: { id: blockId, enabled: true },
  });
  if (!row || !isBlockKind(row.kind)) return null;

  const rawConfig = (row.config && typeof row.config === "object" ? row.config : {}) as Record<string, unknown>;

  if (row.kind === "IMAGE_LINKS") {
    const cfg = rawConfig as unknown as ImageLinksConfig;
    const items = Array.isArray(cfg.items)
      ? cfg.items.map((it) => ({
          ...it,
          imageUrl: resolveBlockImageUrl(it.imageKey, schoolCode),
        }))
      : [];
    return {
      id: row.id,
      kind: row.kind,
      name: row.name,
      style: row.style,
      config: { ...cfg, cols: cfg.cols || 3, items },
    };
  }

  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    style: row.style,
    config: rawConfig as unknown as ContentBlockView["config"],
  };
}
