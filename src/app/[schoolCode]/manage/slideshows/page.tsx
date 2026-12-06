import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { PAGE_KEYS, PAGES } from "@/core/site/sections";
import { isSlideLive, SLIDE_ASPECTS, isSlideAspect, SLIDE_EFFECTS, isSlideEffect } from "@/core/slideshow/meta";
import { AppIcon } from "@/components/icons/registry";
import { CreateSlideshowForm } from "./create-form";
import { PageHeader } from "@/components/backoffice/page-header";
import { EmptyState } from "@/components/backoffice/ui";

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
  const shows = await tenantDb(school.id).slideshow.findMany({
    orderBy: { createdAt: "asc" },
    include: { slides: { orderBy: { sortOrder: "asc" }, select: { imageKey: true, enabled: true, startsAt: true, endsAt: true } } },
  });
  const now = new Date();
  // which pages show each slideshow (from the page sections settings)
  const usedOn = (id: string) =>
    PAGE_KEYS.filter((p) => site.settings.pageSections[p].some((s) => s.type === "slideshow" && s.slideshowId === id && s.enabled)).map((p) => PAGES[p].label);

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <PageHeader
        title="แบนเนอร์สไลด์"
        description={
          <>
            สร้างชุดสไลด์ แล้วเลือกว่าจะแสดงที่หน้าไหนใน{" "}
            <Link href={`/${schoolCode}/manage/settings`} className="text-blue-700 underline dark:text-blue-400">
              ตั้งค่าเว็บไซต์ → ส่วนต่าง ๆ ของแต่ละหน้า
            </Link>
          </>
        }
      />

      <CreateSlideshowForm schoolCode={schoolCode} />

      {shows.length === 0 ? (
        <EmptyState icon="film" title="ยังไม่มีชุดสไลด์" description="ตั้งชื่อแล้วกด “สร้างชุดสไลด์” ด้านบน" />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {shows.map((sh) => {
            const live = sh.slides.filter((s) => isSlideLive(s, now)).length;
            const pages = usedOn(sh.id);
            const cover = sh.slides[0]?.imageKey;
            return (
              <li key={sh.id}>
                <Link
                  href={`/${schoolCode}/manage/slideshows/${sh.id}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="relative aspect-[21/9] bg-zinc-100 dark:bg-zinc-800">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element -- our media
                      <img src={mediaUrl(schoolCode, cover)} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <AppIcon name="film" className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 opacity-30" />
                    )}
                    <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">
                      {isSlideAspect(sh.aspect) ? SLIDE_ASPECTS[sh.aspect].label : sh.aspect}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-4">
                    <p className="font-semibold group-hover:text-blue-700 dark:group-hover:text-blue-400">{sh.name}</p>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      {sh.slides.length} สไลด์ · แสดงอยู่ {live} · {isSlideEffect(sh.effect) ? SLIDE_EFFECTS[sh.effect].label : sh.effect} ·{" "}
                      {sh.intervalSec === 0 ? "กดเปลี่ยนเอง" : `${sh.intervalSec} วิ`}
                    </p>
                    <p className="mt-auto pt-2 text-xs">
                      {pages.length ? (
                        <span className="text-emerald-700 dark:text-emerald-400">แสดงที่: {pages.join(", ")}</span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400">ยังไม่ได้วางในหน้าใด</span>
                      )}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
