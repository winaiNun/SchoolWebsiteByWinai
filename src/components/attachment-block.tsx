import { FILE_TYPES, cleanFileName, formatFileSize, isFileExt } from "@/core/media/files";
import { mediaUrl } from "@/core/site/urls";
import { AppIcon } from "@/components/icons/registry";
import type { CommonTexts } from "@/core/site/label";
import { EMBED_RATIOS, type EmbedRatio } from "@/core/content/embeds";
import { PdfPreview } from "@/components/pdf-preview";

/** Download card for an attached document (PDF also opens in a new tab, or shows inline when `preview`). */
export function AttachmentBlock({
  schoolCode,
  fileKey,
  name,
  title,
  size,
  ext,
  preview = false,
  ratio = "a4",
  texts,
}: {
  schoolCode: string;
  fileKey: string;
  name: string;
  title?: string | null;
  size: number;
  ext: string;
  preview?: boolean;
  ratio?: EmbedRatio;
  texts: CommonTexts;
}) {
  if (!isFileExt(ext)) return null;
  const t = FILE_TYPES[ext];
  const url = mediaUrl(schoolCode, fileKey);
  // the download keeps the writer's display name, with the real extension
  const downloadName = title ? cleanFileName(`${title}.${ext}`) : name;
  const card = (
    <div className="card not-prose flex items-center gap-3 p-3 sm:p-4">
      <span aria-hidden className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-[var(--brand-text,var(--brand))]">
        <AppIcon name={t.icon} className="h-5 w-5" />
        <span className="text-[10px] font-bold uppercase leading-none">{ext}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-medium leading-snug" title={title || name}>{title || name}</p>
        <p className="truncate text-xs opacity-60" title={name}>
          {title ? `${name} · ` : ""}
          {t.label} · {formatFileSize(size)}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {ext === "pdf" && (
          <a href={url} target="_blank" rel="noopener noreferrer" className="hidden rounded-[var(--radius)] border border-current/20 px-3 py-2 text-sm sm:inline-flex sm:items-center sm:gap-1.5" style={{ textDecoration: "none", color: "inherit" }}>
            <AppIcon name="eye" className="h-4 w-4" /> {texts.open}
          </a>
        )}
        <a href={`${url}?dl=${encodeURIComponent(downloadName)}`} className="btn-brand inline-flex items-center gap-1.5 px-3 py-2 text-sm" style={{ textDecoration: "none" }}>
          <AppIcon name="download" className="h-4 w-4" /> {texts.download}
        </a>
      </div>
    </div>
  );
  if (!(preview && ext === "pdf")) return card;
  return (
    <figure className="flex flex-col gap-3">
      <PdfPreview src={url} title={title || name} aspect={EMBED_RATIOS[ratio].aspect ?? EMBED_RATIOS.a4.aspect} fullscreenLabel={texts.fullscreen} />
      {card}
    </figure>
  );
}
