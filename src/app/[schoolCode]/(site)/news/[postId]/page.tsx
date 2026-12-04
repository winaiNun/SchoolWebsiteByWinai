import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { excerpt, getPublicPost, paragraphs, thaiDate } from "@/core/site/posts";
import { mediaUrl } from "@/core/site/urls";
import { LightboxGroup, ZoomImage } from "@/components/lightbox";
import { RichContent } from "@/components/rich-content";
import { docImages, sanitizeDoc } from "@/core/content/doc";
import { PostStats } from "@/components/post-stats";
import { AppIcon } from "@/components/icons/registry";
import { commonTexts, label, newsStatLabels } from "@/core/site/label";

type Params = PageProps<"/[schoolCode]/news/[postId]">["params"];
const UUID = /^[0-9a-f-]{36}$/i;

async function getPost(schoolCode: string, postId: string) {
  const site = await getSite(schoolCode);
  if (!site || !site.modules.news || !UUID.test(postId)) return null;
  const post = /^[0-9a-f-]{36}$/i.test(postId) ? await getPublicPost(site.school.id, postId) : null;
  return post ? { site, post } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { schoolCode, postId } = await params;
  const found = await getPost(schoolCode, postId);
  if (!found) return {};
  const { post } = found;
  return {
    title: post.title,
    description: excerpt(post.body, 160),
    openGraph: { title: post.title, images: post.coverKey ? [mediaUrl(schoolCode, post.coverKey)] : undefined },
  };
}

export default function PostPage({ params }: PageProps<"/[schoolCode]/news/[postId]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <PostContent params={params} />
    </Suspense>
  );
}

async function PostContent({ params }: { params: Params }) {
  const { schoolCode, postId } = await params;
  const found = await getPost(schoolCode, postId);
  if (!found) notFound();
  const { post } = found;
  const texts = commonTexts(found.site);

  // Re-sanitize on read too: stored JSON is never rendered unchecked
  const doc = post.content ? sanitizeDoc(post.content, schoolCode, { html: "keep" }) : null;
  const cover = post.coverKey ? [{ src: mediaUrl(schoolCode, post.coverKey), alt: post.title }] : [];
  const gallery = [...cover, ...(doc ? docImages(doc) : [])];

  return (
    <LightboxGroup images={gallery}>
      <article className="mx-auto max-w-3xl">
        <BackLink href={`/${schoolCode}/news`} tone="site">
          {label(found.site, "news.back")}
        </BackLink>
        <h1 className="mt-3 text-2xl font-bold leading-snug sm:text-3xl">{post.title}</h1>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm opacity-60">{thaiDate(post.publishedAt)}</p>
          <PostStats statsUrl={`/${schoolCode}/news/${post.id}/stats`} postId={post.id} initial={{ views: post.viewCount, likes: post.likeCount }} labels={newsStatLabels(found.site)} />
        </div>
        {cover[0] && <ZoomImage index={0} src={cover[0].src} alt={post.title} className="card mt-4" badge={texts.zoom} />}
        <div className="mt-5">
          {doc ? (
            <RichContent doc={doc} imageOffset={cover.length} schoolCode={schoolCode} texts={texts} albumsFor={found.site.modules.gallery ? found.site.school.id : undefined} />
          ) : (
            <div className="rich-content">
              {paragraphs(post.body).map((p, i) => (
                <p key={i} className="whitespace-pre-line">
                  {p}
                </p>
              ))}
            </div>
          )}
        </div>
        {post.externalUrl && (
          // External-link post opened directly (e.g. shared URL): offer the link, counted via /go
          <a
            href={`/${schoolCode}/news/${post.id}/go`}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="btn-brand mt-6 inline-flex items-center gap-2 px-5 py-2.5 font-medium"
          >
            <AppIcon name="external" className="h-5 w-5" /> {label(found.site, "news.readAt", {
              host: (() => {
                try {
                  return new URL(post.externalUrl).hostname.replace(/^www\./, "");
                } catch {
                  return label(found.site, "news.external");
                }
              })(),
            })}
          </a>
        )}
      </article>
    </LightboxGroup>
  );
}
