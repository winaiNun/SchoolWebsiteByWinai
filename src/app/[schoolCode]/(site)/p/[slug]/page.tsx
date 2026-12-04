import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { excerpt, thaiDate } from "@/core/site/posts";
import { mediaUrl } from "@/core/site/urls";
import { commonTexts, label } from "@/core/site/label";
import { requireSchoolMember } from "@/core/auth/session";
import { docImages, sanitizeDoc } from "@/core/content/doc";
import { getDraftPage, getPublishedPage, type PageView } from "@/core/pages";
import { LightboxGroup, ZoomImage } from "@/components/lightbox";
import { RichContent } from "@/components/rich-content";
import { AppIcon } from "@/components/icons/registry";
import type { Site } from "@/core/site/data";

type Params = PageProps<"/[schoolCode]/p/[slug]">["params"];

const WIDTH = { standard: "mx-auto max-w-3xl", wide: "mx-auto max-w-5xl", full: "w-full" } as const;

function decodeSlug(raw: string) {
  try {
    return decodeURIComponent(raw).normalize("NFC");
  } catch {
    return raw;
  }
}

async function load(schoolCode: string, rawSlug: string) {
  const site = await getSite(schoolCode);
  if (!site?.modules.pages) return null;
  const page = await getPublishedPage(site.school.id, decodeSlug(rawSlug));
  return page ? { site, page } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { schoolCode, slug } = await params;
  const found = await load(schoolCode, slug);
  if (!found) return { robots: { index: false } };
  const { page } = found;
  return {
    title: page.title,
    description: page.summary ?? excerpt(page.body, 160),
    openGraph: { title: page.title, images: page.coverKey ? [mediaUrl(schoolCode, page.coverKey)] : undefined },
  };
}

export default function ContentPage(props: PageProps<"/[schoolCode]/p/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-64 max-w-3xl animate-pulse rounded-2xl bg-black/5 dark:bg-white/5" />}>
      <PageContent {...props} />
    </Suspense>
  );
}

async function PageContent({ params, searchParams }: PageProps<"/[schoolCode]/p/[slug]">) {
  const { schoolCode, slug } = await params;
  const preview = (await searchParams).preview === "1";
  let site: Site | null;
  let page: PageView | null;
  if (preview) {
    // working copy, school admins only (redirects to login otherwise)
    const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
    site = await getSite(schoolCode);
    page = site?.modules.pages ? await getDraftPage(school.id, decodeSlug(slug)) : null;
  } else {
    const found = await load(schoolCode, slug);
    site = found?.site ?? null;
    page = found?.page ?? null;
  }
  if (!site || !page) notFound();
  return <PageBody site={site} page={page} preview={preview} />;
}

function PageBody({ site, page, preview }: { site: Site; page: PageView; preview: boolean }) {
  const code = site.school.code;
  const texts = commonTexts(site);
  const doc = sanitizeDoc(page.content as never, code, { html: "keep" }); // stored JSON is never rendered unchecked
  const coverUrl = page.coverKey ? mediaUrl(code, page.coverKey) : null;
  const cover = coverUrl ? [{ src: coverUrl, alt: page.title }] : [];
  const images = [...cover, ...docImages(doc)];
  const banner = page.header === "banner" && coverUrl;
  const updated = page.showUpdated && <p className={`text-sm ${banner ? "text-white/80" : "opacity-60"}`}>{label(site, "pages.updated", { date: thaiDate(page.publishedAt) })}</p>;

  return (
    <LightboxGroup images={images}>
      <article className={WIDTH[page.layout] ?? WIDTH.standard}>
        {preview && (
          // seen only by school admins (preview requires login)
          <div role="status" className="mb-4 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <AppIcon name="eye" className="h-4 w-4 shrink-0" /> ตัวอย่างฉบับร่างล่าสุดที่บันทึก — ผู้เข้าชมยังไม่เห็นการแก้ไขที่ยังไม่เผยแพร่
          </div>
        )}
        <nav aria-label="breadcrumb" className="mb-3 flex min-w-0 items-center gap-1.5 text-sm opacity-70">
          <Link href={`/${code}`} className="shrink-0 hover:underline">
            {label(site, "nav.home")}
          </Link>
          <AppIcon name="chevron" className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{page.title}</span>
        </nav>

        {banner ? (
          <header className="card relative isolate mb-6 overflow-hidden">
            <ZoomImage index={0} src={coverUrl} alt={page.title} className="aspect-[4/3] w-full sm:aspect-[21/9]" imgClassName="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-5 pb-5 pt-16 text-white sm:px-8 sm:pb-7">
              <h1 className="text-2xl font-bold leading-snug [text-wrap:balance] sm:text-4xl">{page.title}</h1>
              {page.summary && <p className="mt-2 max-w-3xl text-base text-white/90 sm:text-lg">{page.summary}</p>}
              <div className="mt-2">{updated}</div>
            </div>
          </header>
        ) : (
          <header className="mb-6">
            <h1 className="text-2xl font-bold leading-snug [text-wrap:balance] sm:text-3xl">{page.title}</h1>
            {page.summary && <p className="mt-2 text-lg opacity-75">{page.summary}</p>}
            <div className="mt-2">{updated}</div>
            {cover[0] && <ZoomImage index={0} src={cover[0].src} alt={page.title} className="card mt-5" badge={texts.zoom} />}
          </header>
        )}

        <RichContent doc={doc} imageOffset={cover.length} schoolCode={code} texts={texts} albumsFor={site.modules.gallery ? site.school.id : undefined} />
      </article>
    </LightboxGroup>
  );
}
