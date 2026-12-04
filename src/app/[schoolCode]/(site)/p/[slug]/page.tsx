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
import { getPreviewPage, getPublishedPage, type PageView, type PreviewKind } from "@/core/pages";
import { withAnchors } from "@/core/content/toc";
import { menuSectionFor } from "@/core/site/menu";
import { siteMenu } from "@/core/site/menu-server";
import { PageToc } from "@/components/page-toc";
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
  const sp = await searchParams;
  const kind: PreviewKind | null = typeof sp.rev === "string" ? { revision: sp.rev } : sp.preview === "submitted" ? "submitted" : sp.preview === "1" ? "draft" : null;
  let site: Site | null;
  let page: PageView | null;
  if (kind) {
    // back-office preview: school admins, or the teacher who owns the page (redirects to login otherwise)
    const { school, session, membership } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
    site = await getSite(schoolCode);
    const canSee = (ownerId: string | null) => membership.role === "SCHOOL_ADMIN" || ownerId === session.user.id;
    page = site?.modules.pages ? await getPreviewPage(school.id, decodeSlug(slug), kind, canSee) : null;
  } else {
    const found = await load(schoolCode, slug);
    site = found?.site ?? null;
    page = found?.page ?? null;
  }
  if (!site || !page) notFound();
  const section = page.layout === "sidebar" ? menuSectionFor((await siteMenu(site)).entries, `/${site.school.code}/p/${encodeURIComponent(page.slug)}`) : null;
  return <PageBody site={site} page={page} preview={kind} section={section} />;
}

const PREVIEW_NOTE = {
  draft: "ตัวอย่างฉบับร่างล่าสุดที่บันทึก — ผู้เข้าชมยังไม่เห็นการแก้ไขที่ยังไม่เผยแพร่",
  submitted: "ตัวอย่างฉบับที่ส่งขออนุมัติ — จะเผยแพร่ตามนี้เมื่อแอดมินอนุมัติ",
  revision: "ตัวอย่างฉบับเก่าจากประวัติการเผยแพร่ — ผู้เข้าชมไม่เห็นฉบับนี้",
};

type Section = ReturnType<typeof menuSectionFor>;

function SideNav({ site, section, current }: { site: Site; section: NonNullable<Section>; current: string }) {
  return (
    <nav aria-label={label(site, "pages.sideNav")} className="page-sidenav">
      <p className="page-sidenav-title">{section.label}</p>
      {section.groups.map((g) => (
        <div key={g.id}>
          {g.title && <p className="page-sidenav-group">{g.title}</p>}
          <ul>
            {g.links.map((l) => (
              <li key={l.id}>
                <Link
                  href={l.href}
                  aria-current={l.href === current ? "page" : undefined}
                  {...(l.newTab ? { target: "_blank", rel: l.external ? "noopener noreferrer" : "noopener" } : {})}
                >
                  {l.icon && <AppIcon name={l.icon} className="h-4 w-4 shrink-0" />}
                  <span>{l.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function PageBody({ site, page, preview, section }: { site: Site; page: PageView; preview: PreviewKind | null; section: Section }) {
  const code = site.school.code;
  const texts = commonTexts(site);
  // stored JSON is never rendered unchecked; headings get anchors for the table of contents
  const { doc, toc } = withAnchors(sanitizeDoc(page.content as never, code, { html: "keep" }));
  const showToc = Boolean(page.toc) && toc.length >= 2;
  const coverUrl = page.coverKey ? mediaUrl(code, page.coverKey) : null;
  const cover = coverUrl ? [{ src: coverUrl, alt: page.title }] : [];
  const images = [...cover, ...docImages(doc)];
  const banner = page.header === "banner" && coverUrl;
  const updated = page.showUpdated && <p className={`text-sm ${banner ? "text-white/80" : "opacity-60"}`}>{label(site, "pages.updated", { date: thaiDate(page.publishedAt) })}</p>;
  const current = `/${code}/p/${encodeURIComponent(page.slug)}`;
  const aside = page.layout === "sidebar" && (section || showToc);
  const tocTitle = label(site, "pages.toc");

  const header = banner ? (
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
  );
  const content = <RichContent doc={doc} imageOffset={cover.length} schoolCode={code} texts={texts} albumsFor={site.modules.gallery ? site.school.id : undefined} />;

  return (
    <LightboxGroup images={images}>
      <div className={aside ? "mx-auto max-w-6xl" : (WIDTH[page.layout as keyof typeof WIDTH] ?? WIDTH.standard)}>
        {preview && (
          // seen only in the back office (preview requires login)
          <div role="status" className="mb-4 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <AppIcon name="eye" className="h-4 w-4 shrink-0" /> {PREVIEW_NOTE[typeof preview === "string" ? preview : "revision"]}
          </div>
        )}
        <nav aria-label="breadcrumb" className="mb-3 flex min-w-0 items-center gap-1.5 text-sm opacity-70">
          <Link href={`/${code}`} className="shrink-0 hover:underline">
            {label(site, "nav.home")}
          </Link>
          <AppIcon name="chevron" className="h-3.5 w-3.5 shrink-0" />
          {aside && section && (
            <>
              <span className="shrink-0">{section.label}</span>
              <AppIcon name="chevron" className="h-3.5 w-3.5 shrink-0" />
            </>
          )}
          <span className="truncate">{page.title}</span>
        </nav>

        {aside ? (
          <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-10">
            <aside className="page-aside">
              {/* phones: folded above the content */}
              <details className="page-aside-mobile lg:hidden">
                <summary>
                  <AppIcon name="menu" className="h-4 w-4 shrink-0" /> {section ? label(site, "pages.asideToggle") : tocTitle}
                </summary>
                <div className="flex flex-col gap-5 pt-3">
                  {section && <SideNav site={site} section={section} current={current} />}
                  {showToc && <PageToc items={toc} title={tocTitle} />}
                </div>
              </details>
              {/* desktop: stays in view while reading */}
              <div className="sticky top-24 hidden max-h-[calc(100vh-7rem)] flex-col gap-6 overflow-y-auto pb-4 lg:flex">
                {section && <SideNav site={site} section={section} current={current} />}
                {showToc && <PageToc items={toc} title={tocTitle} track />}
              </div>
            </aside>
            <article className="min-w-0">
              {header}
              {content}
            </article>
          </div>
        ) : (
          <article>
            {header}
            {showToc && (
              <div className="mb-6">
                <PageToc items={toc} title={tocTitle} />
              </div>
            )}
            {content}
          </article>
        )}
      </div>
    </LightboxGroup>
  );
}
