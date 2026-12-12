import { Suspense } from "react";
import { StudentStatsSection } from "@/components/student-stats";
import { StaffStatsSection } from "@/components/staff-stats";
import { DailyAttendanceSection } from "@/components/daily-attendance-section";
import { FaqHomeSection } from "@/components/faq-section";
import { EServiceHomeSection } from "@/components/e-service-sections";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSite, type Site } from "@/core/site/data";
import { excerpt, getPickedSharedNews, getPublishedPosts, paragraphs } from "@/core/site/posts";
import { NewsCard, NewsGrid } from "@/components/news-card";
import { NewsRowCarousel } from "@/components/news-row-carousel";
import { InfoRow } from "@/components/section-heading";
import { LabelHeading } from "@/components/label-heading";
import { AppIcon } from "@/components/icons/registry";
import { label, newsStatLabels } from "@/core/site/label";
import { AlbumCard } from "@/components/album-card";
import { getPublishedAlbums } from "@/core/gallery/public";
import { getPublicMediaLibrary } from "@/core/media-library/public";
import { MediaLibraryTicker } from "@/components/media-library-strip";
import { mediaUrl } from "@/core/site/urls";
import { PageSections } from "@/components/page-sections";
import { getAffiliatedSchools, getDistrictSharedPosts, tenantPathSegment } from "@/core/district";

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

  const isDistrict = site.school.siteType === "EDUCATION_AREA";

  return (
    <>
      <PageSections
        site={site}
        page="home"
        render={(s) => {
          switch (s.type) {
            case "news":
              return <LatestNews site={site} />;
            case "eServices":
              return <EServiceHomeSection site={site} />;
            case "mediaLibrary":
              return <HomeMediaLibrary site={site} />;
            case "gallery":
              return <LatestAlbums site={site} />;
            case "about":
              return <AboutPreview site={site} />;
            case "studentStats":
              return isDistrict ? null : <StudentStatsSection site={site} />;
            case "dailyAttendance":
              return isDistrict ? null : <DailyAttendanceSection site={site} />;
            case "staffStats":
              return <StaffStatsSection site={site} />;
            case "faq":
              return <FaqHomeSection site={site} />;
            case "contact":
              return <ContactPreview site={site} />;
            default:
              return null;
          }
        }}
      />
      {isDistrict && <DistrictHomeShowcase site={site} />}
    </>
  );
}

async function LatestNews({ site }: { site: Site }) {
  const { cols, rows } = site.settings.layout.homeNews;
  const isSingleRow = rows === 1;
  const limit = isSingleRow ? Math.max(cols * 3, 12) : cols * rows;
  const [ownPosts, sharedPosts] = await Promise.all([
    getPublishedPosts(site.school.id, limit),
    getPickedSharedNews(site.school.id, site.school.parentSiteId),
  ]);
  const posts = [...ownPosts, ...sharedPosts]
    .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0))
    .slice(0, limit);
  const statLabels = newsStatLabels(site);
  const cards = posts.map((p) => (
    <NewsCard key={p.id} schoolCode={site.school.code} post={p} labels={statLabels} compact={cols >= 4} />
  ));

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
      ) : isSingleRow ? (
        <NewsRowCarousel
          cols={cols}
          prevLabel={label(site, "common.prev")}
          nextLabel={label(site, "common.next")}
          items={cards}
        />
      ) : (
        <NewsGrid cols={cols}>{cards}</NewsGrid>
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

async function DistrictHomeShowcase({ site }: { site: Site }) {
  const [sharedPosts, schools] = await Promise.all([
    getDistrictSharedPosts(site.school.id, { status: "APPROVED", limit: 6 }),
    getAffiliatedSchools(site.school.id),
  ]);
  const districtSeg = tenantPathSegment(site.school);

  return (
    <div className="mt-10 flex flex-col gap-10">
      {/* Affiliated school news syndicated to this district */}
      <section>
        <LabelHeading
          site={site}
          labelKey="district.schoolNews.title"
          action={
            <Link href={`/${districtSeg}/school-news`} className="inline-flex items-center gap-1 text-sm font-medium text-[var(--brand-text,var(--brand))] hover:underline">
              {label(site, "district.schoolNews.more")} <AppIcon name="next" className="h-4 w-4" />
            </Link>
          }
        />
        {sharedPosts.length === 0 ? (
          <p className="card mt-4 p-6 text-center text-sm opacity-70">{label(site, "district.schoolNews.empty")}</p>
        ) : (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {sharedPosts.map((p) => {
              const schoolSeg = tenantPathSegment(p.school);
              return (
                <Link
                  key={p.id}
                  href={`/${schoolSeg}/news/${p.id}`}
                  className="card card-lift group flex flex-col overflow-hidden transition"
                >
                  <div className="relative aspect-video bg-black/5 dark:bg-white/5">
                    {p.coverKey ? (
                      // eslint-disable-next-line @next/next/no-img-element -- post cover
                      <img src={mediaUrl(p.school.code, p.coverKey)} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs opacity-40">{p.school.name}</div>
                    )}
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                      {p.school.name}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-4">
                    {p.publishedAt && <time className="text-xs opacity-60">{p.publishedAt.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })}</time>}
                    <h3 className="line-clamp-2 font-bold leading-snug group-hover:text-[var(--brand-text,var(--brand))]">{p.title}</h3>
                    {p.body && <p className="line-clamp-2 text-xs opacity-75">{p.body}</p>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Affiliated schools directory */}
      <section>
        <LabelHeading
          site={site}
          labelKey="district.schools.title"
          action={
            <Link href={`/${districtSeg}/schools`} className="inline-flex items-center gap-1 text-sm font-medium text-[var(--brand-text,var(--brand))] hover:underline">
              {label(site, "district.schools.more")} <AppIcon name="next" className="h-4 w-4" />
            </Link>
          }
        />
        {schools.length === 0 ? (
          <p className="card mt-4 p-6 text-center text-sm opacity-70">{label(site, "district.schools.empty")}</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {schools.slice(0, 6).map((s) => {
              const seg = tenantPathSegment(s);
              return (
                <Link key={s.id} href={`/${seg}`} className="card card-lift group flex items-center gap-3 p-4 transition">
                  {s.logoKey ? (
                    // eslint-disable-next-line @next/next/no-img-element -- school logo
                    <img src={mediaUrl(s.code, s.logoKey)} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-black/5 object-contain p-1 dark:bg-white/5" />
                  ) : (
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                      style={{ backgroundColor: s.primaryColor }}
                    >
                      {s.name.slice(0, 2)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold group-hover:text-[var(--brand-text,var(--brand))]">{s.name}</p>
                    {s.slogan && <p className="truncate text-xs opacity-70">{s.slogan}</p>}
                  </div>
                  <AppIcon name="next" className="h-4 w-4 shrink-0 opacity-40 group-hover:opacity-100" />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
