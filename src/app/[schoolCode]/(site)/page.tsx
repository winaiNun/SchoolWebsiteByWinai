import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSite, type Site } from "@/core/site/data";
import { SECTIONS } from "@/core/site/sections";
import { excerpt, getPublishedPosts, paragraphs, thaiDate } from "@/core/site/posts";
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
    <div className="flex flex-col gap-8">
      {visible.map((s) => {
        switch (s.type) {
          case "hero":
            return <Hero key={s.type} site={site} />;
          case "news":
            return <LatestNews key={s.type} site={site} />;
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
      <p className="text-sm opacity-80">ยินดีต้อนรับสู่</p>
      <h1 className="mt-1 text-2xl font-bold sm:text-4xl">{site.school.name}</h1>
      {site.settings.motto && <p className="mt-3 text-base opacity-90 sm:text-lg">{site.settings.motto}</p>}
    </section>
  );
}

async function LatestNews({ site }: { site: Site }) {
  const posts = await getPublishedPosts(site.school.id, 6);
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-xl font-bold">ข่าวล่าสุด</h2>
        <Link href={`/${site.school.code}/news`} className="text-sm underline">
          ดูทั้งหมด
        </Link>
      </div>
      {posts.length === 0 ? (
        <p className="card p-4 text-sm opacity-70">ยังไม่มีข่าว</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <Link key={p.id} href={`/${site.school.code}/news/${p.id}`} className="card block overflow-hidden hover:opacity-90">
              {p.coverKey && (
                // eslint-disable-next-line @next/next/no-img-element -- pre-resized WebP from our media route
                <img src={mediaUrl(site.school.code, p.coverKey)} alt="" className="aspect-video w-full object-cover" loading="lazy" />
              )}
              <div className="p-4">
                <p className="text-xs opacity-60">{thaiDate(p.publishedAt)}</p>
                <h3 className="mt-1 font-semibold leading-snug">{p.title}</h3>
                <p className="mt-1 text-sm opacity-75">{excerpt(p.body, 90)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function AboutPreview({ site }: { site: Site }) {
  if (!site.settings.about) return null;
  const first = paragraphs(site.settings.about)[0];
  return (
    <section className="card p-5">
      <h2 className="text-xl font-bold">เกี่ยวกับโรงเรียน</h2>
      <p className="mt-2 opacity-80">{excerpt(first ?? "", 280)}</p>
      <Link href={`/${site.school.code}/about`} className="mt-3 inline-block text-sm underline">
        อ่านต่อ
      </Link>
    </section>
  );
}

function ContactPreview({ site }: { site: Site }) {
  const { address, phone, email } = site.settings;
  if (!address && !phone && !email) return null;
  return (
    <section className="card p-5">
      <h2 className="text-xl font-bold">ติดต่อเรา</h2>
      <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-[6rem_1fr]">
        {address && (<><dt className="opacity-60">ที่อยู่</dt><dd>{address}</dd></>)}
        {phone && (<><dt className="opacity-60">โทรศัพท์</dt><dd><a href={`tel:${phone}`} className="underline">{phone}</a></dd></>)}
        {email && (<><dt className="opacity-60">อีเมล</dt><dd><a href={`mailto:${email}`} className="underline">{email}</a></dd></>)}
      </dl>
    </section>
  );
}
