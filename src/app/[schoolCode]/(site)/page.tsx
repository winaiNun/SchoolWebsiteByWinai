import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSite, type Site } from "@/core/site/data";
import { SECTIONS } from "@/core/site/sections";
import { excerpt, getPublishedPosts, paragraphs } from "@/core/site/posts";
import { NewsCard, NewsGrid } from "@/components/news-card";
import { InfoRow } from "@/components/section-heading";
import { LabelHeading } from "@/components/label-heading";
import { AppIcon } from "@/components/icons/registry";
import { label, newsStatLabels } from "@/core/site/label";
import { AlbumCard } from "@/components/album-card";
import { getPublishedAlbums } from "@/core/gallery/public";
import { SchoolLogo } from "@/components/school-logo";
import { mediaUrl } from "@/core/site/urls";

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

  const visible = site.settings.homeSections.filter((s) => {
    const mod = SECTIONS[s.type].module;
    return s.enabled && (mod === null || site.modules[mod]);
  });

  return (
    <div className="flex flex-col gap-12 sm:gap-14">
      {visible.map((s) => {
        switch (s.type) {
          case "hero":
            return <Hero key={s.type} site={site} />;
          case "news":
            return <LatestNews key={s.type} site={site} />;
          case "gallery":
            return <LatestAlbums key={s.type} site={site} />;
          case "about":
            return <AboutPreview key={s.type} site={site} />;
          case "contact":
            return <ContactPreview key={s.type} site={site} />;
        }
      })}
    </div>
  );
}

function Hero({ site }: { site: Site }) {
  const { school, settings, modules } = site;
  const photo = settings.heroImageKey ? mediaUrl(school.code, settings.heroImageKey) : null;
  return (
    <section className={`site-hero relative isolate overflow-hidden ${photo ? "has-photo" : ""}`}>
      {photo && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- our resized media; LCP image */}
          <img src={photo} alt="" fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover" />
          <div aria-hidden className="site-hero-shade absolute inset-0 -z-10" />
        </>
      )}
      <div className="flex flex-col items-start gap-6 px-6 py-10 sm:flex-row sm:items-center sm:gap-8 sm:px-10 sm:py-16 lg:py-20">
        <span className="rounded-full bg-white p-1.5 shadow-lg ring-4 ring-white/25">
          <SchoolLogo site={site} className="h-20 w-20 text-3xl sm:h-28 sm:w-28 sm:text-4xl" />
        </span>
        <div className="min-w-0">
          <p className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-medium tracking-wide backdrop-blur-sm sm:text-sm">
            {label(site, "home.hero.welcome")}
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-tight drop-shadow-sm sm:text-5xl">{school.name}</h1>
          {settings.motto && <p className="mt-3 max-w-2xl text-base opacity-90 sm:text-xl">{settings.motto}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            {modules.news && (
              <Link href={`/${school.code}/news`} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 shadow-md transition-transform hover:-translate-y-0.5">
                <AppIcon name="news" className="h-4 w-4" /> {label(site, "home.hero.newsButton")}
              </Link>
            )}
            {modules.contact && (
              <Link href={`/${school.code}/contact`} className="inline-flex items-center gap-2 rounded-full border border-white/60 px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-white/15">
                <AppIcon name="phone" className="h-4 w-4" /> {label(site, "home.hero.contactButton")}
              </Link>
            )}
          </div>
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
            <NewsCard key={p.id} schoolCode={site.school.code} post={p} labels={statLabels} compact={cols === 4} />
          ))}
        </NewsGrid>
      )}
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
