import Link from "next/link";
import { NewsCover } from "@/components/news-cover";
import { compactCount, excerpt, thaiDate } from "@/core/site/posts";

export type NewsCardPost = {
  id: string;
  title: string;
  body: string;
  coverKey: string | null;
  publishedAt: Date | null;
  viewCount: number;
  likeCount: number;
};

/** Card used by the home page and the news archive so both look the same. */
export function NewsCard({ schoolCode, post }: { schoolCode: string; post: NewsCardPost }) {
  return (
    <Link href={`/${schoolCode}/news/${post.id}`} className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
      <div className="overflow-hidden">
        <NewsCover schoolCode={schoolCode} coverKey={post.coverKey} title={post.title} className="transition-transform duration-300 group-hover:scale-[1.03]" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs opacity-60">{thaiDate(post.publishedAt)}</p>
        <h3 className="mt-1 line-clamp-2 font-semibold leading-snug">{post.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm opacity-75">{excerpt(post.body, 120)}</p>
        <p className="mt-auto flex gap-3 pt-3 text-xs opacity-60">
          <span>ดู {compactCount(post.viewCount)}</span>
          <span>ถูกใจ {compactCount(post.likeCount)}</span>
        </p>
      </div>
    </Link>
  );
}

export function NewsGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}
