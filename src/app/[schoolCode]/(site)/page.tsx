import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSite, type Site } from "@/core/site/data";
import { SECTIONS } from "@/core/site/sections";
import { excerpt, getPublishedPosts, paragraphs } from "@/core/site/posts";
import { NewsCard, NewsGrid } from "@/components/news-card";
import { InfoRow, SectionHeading } from "@/components/section-heading";
import { AppIcon } from "@/components/icons/registry";
import { label, labelIcon, newsStatLabels } from "@/core/site/label";
import { AlbumCard } from "@/components/album-card";
import { getPublishedAlbums } from "@/core/gallery/public";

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
    <div className="flex flex-col gap-8">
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
  return (
    <section className="btn-brand px-6 py-10 sm:py-14">
      <p className="text-sm opacity-80">{label(site, "home.hero.welcome")}</p>
      <h1 className="mt-1 text-2xl font-bold sm:text-4xl">{site.school.name}</h1>
      {site.settings.motto && <p className="mt-3 text-base opacity-90 sm:text-lg">{site.settings.motto}</p>}
    </section>
  );
}

async function LatestNews({ site }: { site: Site }) {
  const { cols, rows } = site.settings.layout.homeNews;
  const posts = await getPublishedPosts(site.school.id, cols * rows);
  const statLabels = newsStatLabels(site);
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <SectionHeading icon={labelIcon(site, "home.news.title")}>{label(site, "home.news.title")}</SectionHeading>
        <Link href={`/${site.school.code}/news`} className="inline-flex items-center gap-1 text-sm underline">
          {label(site, "home.more")} <AppIcon name="next" className="h-4 w-4" />
        </Link>
      </div>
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
      <div className="mb-4 flex items-baseline justify-between">
        <SectionHeading icon={labelIcon(site, "home.gallery.title")}>{label(site, "home.gallery.title")}</SectionHeading>
        <Link href={`/${site.school.code}/gallery`} className="inline-flex items-center gap-1 text-sm underline">
          {label(site, "home.more")} <AppIcon name="next" className="h-4 w-4" />
        </Link>
      </div>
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
    <section className="card p-5">
      <SectionHeading icon={labelIcon(site, "home.about.title")}>{label(site, "home.about.title")}</SectionHeading>
      <p className="mt-2 opacity-80">{excerpt(first ?? "", 280)}</p>
      <Link href={`/${site.school.code}/about`} className="mt-3 inline-block text-sm underline">
        {label(site, "home.readMore")}
      </Link>
    </section>
  );
}

function ContactPreview({ site }: { site: Site }) {
  const { address, phone, email } = site.settings;
  if (!address && !phone && !email) return null;
  return (
    <section className="card p-5">
      <SectionHeading icon={labelIcon(site, "home.contact.title")}>{label(site, "home.contact.title")}</SectionHeading>
      <div className="mt-3 grid gap-x-6 text-sm sm:grid-cols-3">
        {address && <InfoRow icon="location" label="ที่อยู่">{address}</InfoRow>}
        {phone && <InfoRow icon="phone" label="โทรศัพท์"><a href={`tel:${phone}`} className="underline">{phone}</a></InfoRow>}
        {email && <InfoRow icon="mail" label="อีเมล"><a href={`mailto:${email}`} className="underline">{email}</a></InfoRow>}
      </div>
    </section>
  );
}
