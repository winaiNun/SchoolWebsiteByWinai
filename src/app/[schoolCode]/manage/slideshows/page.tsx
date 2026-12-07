import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { platformDb, tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { PAGE_KEYS, PAGES } from "@/core/site/sections";
import {
  isSlideAspect,
  isSlideEffect,
  isSlideLive,
  resolveSlideMediaUrl,
  SLIDE_ASPECTS,
  SLIDE_EFFECTS,
} from "@/core/slideshow/meta";
import { CreateSlideshowForm } from "./create-form";
import { PageHeader } from "@/components/backoffice/page-header";
import { SlideshowsHub, type CatalogSlideshowCard, type OwnSlideshowCard } from "./slideshows-hub";

export default function SlideshowsPage({ params }: PageProps<"/[schoolCode]/manage/slideshows">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Slideshows params={params} />
    </Suspense>
  );
}

async function Slideshows({ params }: { params: PageProps<"/[schoolCode]/manage/slideshows">["params"] }) {
  const { schoolCode } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site) notFound();

  const pdb = platformDb();
  const [shows, centralRows, parentSite] = await Promise.all([
    tenantDb(school.id).slideshow.findMany({
      orderBy: { createdAt: "asc" },
      include: { slides: { orderBy: { sortOrder: "asc" }, select: { imageKey: true, enabled: true, startsAt: true, endsAt: true } } },
    }),
    pdb.centralSlideshow.findMany({
      where: { published: true },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
      include: { slides: { where: { enabled: true }, orderBy: { sortOrder: "asc" }, select: { imageKey: true } } },
    }),
    school.parentSiteId
      ? pdb.school.findUnique({ where: { id: school.parentSiteId }, select: { id: true, code: true, name: true } })
      : Promise.resolve(null),
  ]);

  const districtRows = parentSite
    ? await tenantDb(parentSite.id).slideshow.findMany({
        where: { shareWithChildren: true },
        orderBy: { updatedAt: "desc" },
        include: { slides: { where: { enabled: true }, orderBy: { sortOrder: "asc" }, select: { imageKey: true } } },
      })
    : [];

  const now = new Date();
  const usedOn = (id: string) =>
    PAGE_KEYS.filter((p) => site.settings.pageSections[p].some((s) => s.type === "slideshow" && s.slideshowId === id && s.enabled)).map((p) => PAGES[p].label);

  const ownShows: OwnSlideshowCard[] = shows.map((sh) => ({
    id: sh.id,
    name: sh.name,
    coverUrl: sh.slides[0]?.imageKey ? resolveSlideMediaUrl(sh.slides[0].imageKey, schoolCode) : null,
    aspectLabel: isSlideAspect(sh.aspect) ? SLIDE_ASPECTS[sh.aspect].label : sh.aspect,
    effectLabel: isSlideEffect(sh.effect) ? SLIDE_EFFECTS[sh.effect].label : sh.effect,
    intervalLabel: sh.intervalSec === 0 ? "กดเปลี่ยนเอง" : `${sh.intervalSec} วิ`,
    slideCount: sh.slides.length,
    liveCount: sh.slides.filter((s) => isSlideLive(s, now)).length,
    pages: usedOn(sh.id),
    shareWithChildren: sh.shareWithChildren,
    sourceLabel: sh.sourceLabel ?? undefined,
    sourceCentralId: sh.sourceCentralId ?? undefined,
    sourceSlideshowId: sh.sourceSlideshowId ?? undefined,
  }));

  const centralShows: CatalogSlideshowCard[] = centralRows.map((sh) => ({
    id: sh.id,
    name: sh.name,
    category: sh.category,
    description: sh.description ?? undefined,
    coverUrl: sh.slides[0]?.imageKey ? resolveSlideMediaUrl(sh.slides[0].imageKey) : null,
    aspectLabel: isSlideAspect(sh.aspect) ? SLIDE_ASPECTS[sh.aspect].label : sh.aspect,
    effectLabel: isSlideEffect(sh.effect) ? SLIDE_EFFECTS[sh.effect].label : sh.effect,
    slideCount: sh.slides.length,
  }));

  const districtShows: CatalogSlideshowCard[] = districtRows.map((sh) => ({
    id: sh.id,
    name: sh.name,
    category: parentSite?.name ?? "เขตพื้นที่",
    coverUrl: sh.slides[0]?.imageKey ? resolveSlideMediaUrl(sh.slides[0].imageKey, parentSite?.code) : null,
    aspectLabel: isSlideAspect(sh.aspect) ? SLIDE_ASPECTS[sh.aspect].label : sh.aspect,
    effectLabel: isSlideEffect(sh.effect) ? SLIDE_EFFECTS[sh.effect].label : sh.effect,
    slideCount: sh.slides.length,
  }));

  return (
    <div className="flex max-w-6xl flex-col gap-5">
      <PageHeader
        title="แบนเนอร์สไลด์"
        description={
          <>
            สร้างชุดสไลด์หรือดึงจากคลังกลาง/เขตพื้นที่ แล้วเลือกว่าจะแสดงที่หน้าไหนใน{" "}
            <Link href={`/${schoolCode}/manage/settings`} className="text-blue-700 underline dark:text-blue-400">
              ตั้งค่าเว็บไซต์ → ส่วนต่าง ๆ ของแต่ละหน้า
            </Link>
          </>
        }
      />

      <CreateSlideshowForm schoolCode={schoolCode} />

      <SlideshowsHub
        schoolCode={schoolCode}
        ownShows={ownShows}
        centralShows={centralShows}
        districtShows={districtShows}
        parentDistrictName={parentSite?.name ?? null}
      />
    </div>
  );
}
