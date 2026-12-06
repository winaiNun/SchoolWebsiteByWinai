import { Suspense } from "react";
import { StudentStatsSection } from "@/components/student-stats";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSite, type Site } from "@/core/site/data";
import { excerpt, getPublishedPosts, paragraphs } from "@/core/site/posts";
import { NewsCard, NewsGrid } from "@/components/news-card";
import { InfoRow } from "@/components/section-heading";
import { LabelHeading } from "@/components/label-heading";
import { AppIcon } from "@/components/icons/registry";
import { label, newsStatLabels, videoTexts } from "@/core/site/label";
import { BannerMedia } from "@/components/banner-media";
import { AlbumCard } from "@/components/album-card";
import { getPublishedAlbums } from "@/core/gallery/public";
import { getPublicMediaLibrary } from "@/core/media-library/public";
import { MediaLibraryTicker } from "@/components/media-library-strip";
import { SchoolLogo } from "@/components/school-logo";
import { mediaUrl } from "@/core/site/urls";
import { focusPosition } from "@/core/site/layout";
import { PageSections } from "@/components/page-sections";

// Home page built from the school's ordered sections (docs/PLAN.md §7)
export default function SchoolHome({ params }: PageProps<"/[schoolCode]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Home params={params} />
    </Suspense>
  );
}

async function Home({ params }: { params: PageProps<"/[schoolCode]">["params"] }) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site) notFound();

  return (
    <PageSections
      site={site}
      page="home"
      render={(s) => {
        switch (s.type) {
          case "hero":
            return <Hero site={site} fullBleed={Boolean(s.fullBleed)} />;
          case "news":
            return <LatestNews site={site} />;
          case "mediaLibrary":
            return <HomeMediaLibrary site={site} />;
          case "gallery":
            return <LatestAlbums site={site} />;
          case "about":
            return <AboutPreview site={site} />;
          case "studentStats":
            return <StudentStatsSection site={site} />;
          case "contact":
            return <ContactPreview site={site} />;
          default:
            return null;
        }
      }}
    />
  );
}

/**
 * School banner: picture, animated picture or short muted video, with any part hidable.
 * Phones: the media keeps its own shape on top and the text sits in a brand panel below;
 * larger screens: text over the media. With every part hidden it is a pure media banner.
 */
function Hero({ site, fullBleed }: { site: Site; fullBleed: boolean }) {
  const { school, settings, modules } = site;
  const h = settings.layout.hero;
  const photo = settings.heroImageKey ? mediaUrl(school.code, settings.heroImageKey) : null;
  const video = settings.heroVideoKey ? mediaUrl(school.code, settings.heroVideoKey) : null;
  const hasMedia = Boolean(photo || video);
  const buttons = h.showButtons && (modules.news || modules.contact);
  const hasText = h.showWelcome || h.showName || (h.showMotto && settings.motto);
  const contentless = !h.showLogo && !hasText && !buttons;
  const focus = focusPosition(settings.layout.heroFocus);
  const media = <BannerMedia image={photo} video={video} focus={focus} videoOnPhone={h.videoOnPhone} texts={videoTexts(site)} priority />;

  // Everything hidden: the banner is just the picture/video (the name stays for screen readers)
  if (contentless) {
    if (!hasMedia) return <h1 className="sr-only">{school.name}</h1>;
    return (
      <section className={`site-hero has-photo relative isolate overflow-hidden ${fullBleed ? "full-bleed" : ""}`}>
        <h1 className="sr-only">{school.name}</h1>
        <div className="relative aspect-video max-h-[75vh] w-full sm:aspect-[21/9]">{media}</div>
      </section>
    );
  }

  return (
    <section className={`site-hero relative isolate overflow-hidden ${hasMedia ? "has-photo" : ""} ${fullBleed ? "full-bleed" : ""}`}>
      {hasMedia && (
        <>
          <div className="relative aspect-video sm:absolute sm:inset-0 sm:-z-20 sm:aspect-auto">{media}</div>
          <div aria-hidden className="site-hero-shade pointer-events-none absolute inset-0 -z-10 hidden sm:block" />
        </>
      )}
      {!h.showName && <h1 className="sr-only">{school.name}</h1>}
      <div className={`hero-body ${fullBleed ? "mx-auto max-w-[var(--site-max)] sm:px-6" : "sm:px-10"} px-5 py-6 sm:py-16 lg:py-20`}>
        <div className={`grid items-center gap-x-4 gap-y-5 sm:gap-x-8 ${h.showLogo ? "grid-cols-[auto_1fr]" : "grid-cols-1"}`}>
          {h.showLogo && (
            <span
              className={`sm:row-span-2 ${
                h.logoFrame === "circle" ? "rounded-full bg-white p-1 shadow-lg ring-4 ring-white/25 sm:p-1.5" : "drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
              }`}
            >
              <SchoolLogo site={site} className={h.logoFrame === "circle" ? "h-14 w-14 text-2xl sm:h-28 sm:w-28 sm:text-4xl" : "h-16 w-16 text-2xl sm:h-32 sm:w-32 sm:text-4xl"} />
            </span>
          )}
          {hasText && (
            <div className="min-w-0">
              {h.showWelcome && (
                <p className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium tracking-wide backdrop-blur-sm sm:px-3 sm:py-1 sm:text-sm">
                  {label(site, "home.hero.welcome")}
                </p>
              )}
              {h.showName && <h1 className="mt-1.5 text-2xl font-bold leading-tight drop-shadow-sm sm:mt-3 sm:text-5xl">{school.name}</h1>}
              {h.showMotto && settings.motto && <p className="mt-1.5 line-clamp-2 max-w-2xl text-sm opacity-90 sm:mt-3 sm:line-clamp-none sm:text-xl">{settings.motto}</p>}
            </div>
          )}
          {buttons && (
            <div className={`flex gap-2 sm:gap-3 ${h.showLogo ? "col-span-2 sm:col-span-1 sm:col-start-2" : ""}`}>
              {modules.news && (
                <Link
                  href={`/${school.code}/news`}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 shadow-md transition-transform hover:-translate-y-0.5 sm:flex-none sm:px-5"
                >
                  <AppIcon name="news" className="h-4 w-4" /> {label(site, "home.hero.newsButton")}
                </Link>
              )}
              {modules.contact && (
                <Link
                  href={`/${school.code}/contact`}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-current/50 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-white/15 sm:flex-none sm:px-5"
                >
                  <AppIcon name="phone" className="h-4 w-4" /> {label(site, "home.hero.contactButton")}
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

async function LatestNews({ site }: { site: Site }) {
  const { cols, rows } = site.settings.layout.homeNews;
  const posts = await getPublishedPosts(site.school.id, cols * rows);
  const statLabels = newsStatLabels(site);
  return (
    <section>
      <LabelHeading
        site={site}
        labelKey="home.news.title"
        className="mb-3"
        action={
          <Link href={`/${site.school.code}/news`} className="inline-flex items-center gap-1 text-sm underline">
            {label(site, "home.more")} <AppIcon name="next" className="h-4 w-4" />
          </Link>
        }
      />
      {posts.length === 0 ? (
        <p className="card p-4 text-sm opacity-70">{label(site, "news.empty")}</p>
      ) : (
        <NewsGrid cols={cols}>
          {posts.map((p) => (
            <NewsCard key={p.id} schoolCode={site.school.code} post={p} labels={statLabels} compact={cols >= 4} />
          ))}
        </NewsGrid>
      )}
    </section>
  );
}

async function HomeMediaLibrary({ site }: { site: Site }) {
  const items = await getPublicMediaLibrary(site.school.id, site.school.code);
  if (items.length === 0) return null;
  return (
    <section>
      <LabelHeading
        site={site}
        labelKey="mediaLibrary.homeTitle"
        className="mb-4"
        action={
          <Link href={`/${site.school.code}/resources`} className="inline-flex items-center gap-1 text-sm underline">
            {label(site, "home.more")} <AppIcon name="next" className="h-4 w-4" />
          </Link>
        }
      />
      <MediaLibraryTicker
        items={items}
        statsUrl={`/${site.school.code}/resources/stats`}
        texts={{
          sourceSchool: label(site, "mediaLibrary.sourceSchool"),
          sourceCentral: label(site, "mediaLibrary.sourceCentral"),
          open: label(site, "mediaLibrary.open"),
          views: label(site, "mediaLibrary.views"),
          like: label(site, "mediaLibrary.like"),
          liked: label(site, "mediaLibrary.liked"),
          byAuthor: label(site, "mediaLibrary.byAuthor"),
          centralAuthor: label(site, "mediaLibrary.centralAuthor"),
          scrollPrev: label(site, "mediaLibrary.scrollPrev"),
          scrollNext: label(site, "mediaLibrary.scrollNext"),
        }}
      />
    </section>
  );
}

async function LatestAlbums({ site }: { site: Site }) {
  const albums = await getPublishedAlbums(site.school.id, 4);
  if (albums.length === 0) return null;
  return (
    <section>
      <LabelHeading
        site={site}
        labelKey="home.gallery.title"
        className="mb-4"
        action={
          <Link href={`/${site.school.code}/gallery`} className="inline-flex items-center gap-1 text-sm underline">
            {label(site, "home.more")} <AppIcon name="next" className="h-4 w-4" />
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
        {albums.map((a) => (
          <AlbumCard key={a.id} schoolCode={site.school.code} album={a} />
        ))}
      </div>
    </section>
  );
}

function AboutPreview({ site }: { site: Site }) {
  if (!site.settings.about) return null;
  const first = paragraphs(site.settings.about)[0];
  return (
    <section className="card relative overflow-hidden p-6 sm:p-8">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-[var(--brand)]" />
      <LabelHeading site={site} labelKey="home.about.title" />
      <p className="mt-3 max-w-3xl leading-relaxed opacity-80">{excerpt(first ?? "", 320)}</p>
      <Link href={`/${site.school.code}/about`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[var(--brand-text,var(--brand))] hover:underline">
        {label(site, "home.readMore")} <AppIcon name="next" className="h-4 w-4" />
      </Link>
    </section>
  );
}

function ContactPreview({ site }: { site: Site }) {
  const { address, phone, email } = site.settings;
  if (!address && !phone && !email) return null;
  return (
    <section className="card p-6 sm:p-8">
      <LabelHeading site={site} labelKey="home.contact.title" />
      <div className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
        {address && <InfoRow icon="location" label={label(site, "contact.address")}>{address}</InfoRow>}
        {phone && <InfoRow icon="phone" label={label(site, "contact.phone")}><a href={`tel:${phone}`} className="underline">{phone}</a></InfoRow>}
        {email && <InfoRow icon="mail" label={label(site, "contact.email")}><a href={`mailto:${email}`} className="underline">{email}</a></InfoRow>}
      </div>
    </section>
  );
}
