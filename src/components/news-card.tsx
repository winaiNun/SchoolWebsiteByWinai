import Link from "next/link";
import { NewsCover } from "@/components/news-cover";
import { compactCount, excerpt, thaiDate } from "@/core/site/posts";
import { GRID_CLASS, type GridCols } from "@/core/site/layout";
import { AppIcon } from "@/components/icons/registry";
import type { NewsStatLabels } from "@/core/site/label";

export type NewsCardPost = {
  id: string;
  title: string;
  body: string;
  coverKey: string | null;
  publishedAt: Date | null;
  viewCount: number;
  likeCount: number;
  externalUrl?: string | null;
  /** Optional origin badge & direct URL override for shared Central / District news (opens in new tab) */
  sourceBadge?: string;
  coverUrlOverride?: string | null;
  hrefOverride?: string;
  openInNewTab?: boolean;
};

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * Card used by the home page and the news archive.
 * External-link posts open in a new tab through /news/{id}/go (counts the click).
 */
export function NewsCard({ schoolCode, post, labels, compact = false }: { schoolCode: string; post: NewsCardPost; labels: NewsStatLabels; compact?: boolean }) {
  const external = Boolean(post.externalUrl);
  const newTab = Boolean(post.openInNewTab || external);
  const href = post.hrefOverride ?? (external ? `/${schoolCode}/news/${post.id}/go` : `/${schoolCode}/news/${post.id}`);
  const linkProps = newTab ? { target: "_blank", rel: "noopener noreferrer", prefetch: false } : {};

  return (
    <Link href={href} {...linkProps} className="card card-lift group flex flex-col overflow-hidden">
      <div className="relative overflow-hidden">
        {post.coverUrlOverride ? (
          <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.coverUrlOverride} alt={post.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
          </div>
        ) : (
          <NewsCover schoolCode={schoolCode} coverKey={post.coverKey} title={post.title} className="transition-transform duration-300 group-hover:scale-[1.03]" />
        )}
        {post.sourceBadge && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-indigo-700/90 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm backdrop-blur">
            {post.sourceBadge}
          </span>
        )}
        {external && (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[11px] text-white backdrop-blur">
            <AppIcon name="external" className="h-3 w-3" /> {hostOf(post.externalUrl!) || labels.external}
          </span>
        )}
      </div>
      <div className={`flex flex-1 flex-col ${compact ? "p-3.5" : "p-4"}`}>
        <p className="inline-flex items-center gap-1 text-xs opacity-60">
          <AppIcon name="calendar" className="h-3.5 w-3.5" /> {thaiDate(post.publishedAt)}
        </p>
        <h3 className={`mt-1.5 line-clamp-2 font-semibold leading-snug transition-colors group-hover:text-[var(--brand-text,var(--brand))] ${compact ? "text-[0.95rem]" : ""}`}>{post.title}</h3>
        {post.body && <p className={`mt-1 line-clamp-2 opacity-75 ${compact ? "text-[0.8125rem]" : "text-sm"}`}>{excerpt(post.body, 120)}</p>}
        <p className="mt-auto flex gap-3 pt-3 text-xs opacity-60">
          <span className="inline-flex items-center gap-1" title={external ? labels.clicks : labels.views}>
            <AppIcon name={external ? "click" : "eye"} className="h-3.5 w-3.5" label={external ? labels.clicks : labels.views} />
            {compactCount(post.viewCount)}
          </span>
          {!newTab && (
            <span className="inline-flex items-center gap-1" title={labels.likes}>
              <AppIcon name="heart" className="h-3.5 w-3.5" label={labels.likes} />
              {compactCount(post.likeCount)}
            </span>
          )}
          {newTab && <span className="ml-auto inline-flex items-center gap-1">{labels.newTab} <AppIcon name="external" className="h-3 w-3" /></span>}
        </p>
      </div>
    </Link>
  );
}

export function NewsGrid({ cols = 3, children }: { cols?: GridCols; children: React.ReactNode }) {
  return <div className={`grid gap-4 ${cols >= 4 ? "lg:gap-5" : ""} ${GRID_CLASS[cols]}`}>{children}</div>;
}
