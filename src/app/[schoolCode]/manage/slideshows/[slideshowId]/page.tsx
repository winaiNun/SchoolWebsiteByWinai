import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb } from "@/core/tenant/db";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { toBangkokLocal } from "@/core/thai-date";
import { slideshowTexts } from "@/core/site/label";
import { isSlideAspect, isSlideEffect, isSlideFont, isSlideShade, isSlideTextPos, resolveSlideMediaUrl } from "@/core/slideshow/meta";
import { contrastText } from "@/core/site/themes";
import { getLinkTargets, isInternalLinkBroken } from "@/core/site/link-targets";
import { SlideshowEditor, type EditorSlide } from "./editor";
import { PageHeader } from "@/components/backoffice/page-header";

export default function SlideshowPage({ params }: PageProps<"/[schoolCode]/manage/slideshows/[slideshowId]">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: PageProps<"/[schoolCode]/manage/slideshows/[slideshowId]">["params"] }) {
  const { schoolCode, slideshowId } = await params;
  const { school } = await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  if (!/^[0-9a-f-]{36}$/i.test(slideshowId)) notFound();
  const site = await getSite(schoolCode);
  const show = await tenantDb(school.id).slideshow.findFirst({
    where: { id: slideshowId },
    include: { slides: { orderBy: { sortOrder: "asc" } } },
  });
  if (!site || !show) notFound();

  const [targets, broken] = await Promise.all([getLinkTargets(site), Promise.all(show.slides.map((s) => isInternalLinkBroken(site, s.linkUrl)))]);
  const slides: EditorSlide[] = show.slides.map((s, i) => ({
    id: s.id,
    imageKey: s.imageKey,
    image: resolveSlideMediaUrl(s.imageKey, schoolCode),
    mobileImageKey: s.mobileImageKey,
    mobileImage: s.mobileImageKey ? resolveSlideMediaUrl(s.mobileImageKey, schoolCode) : null,
    focusX: s.focusX,
    focusY: s.focusY,
    title: s.title,
    caption: s.caption,
    linkUrl: s.linkUrl,
    linkNewTab: s.linkNewTab,
    linkBroken: broken[i],
    buttonText: s.buttonText,
    textPos: isSlideTextPos(s.textPos) ? s.textPos : null,
    videoKey: s.videoKey,
    video: s.videoKey ? mediaUrl(schoolCode, s.videoKey) : null,
    videoOnPhone: s.videoOnPhone,
    startsAt: s.startsAt ? toBangkokLocal(s.startsAt) : null,
    endsAt: s.endsAt ? toBangkokLocal(s.endsAt) : null,
    startsAtMs: s.startsAt?.getTime() ?? null,
    endsAtMs: s.endsAt?.getTime() ?? null,
    enabled: s.enabled,
  }));

  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <PageHeader back={{ href: `/${schoolCode}/manage/slideshows`, label: "ชุดสไลด์ทั้งหมด" }} title={show.name} description="ตั้งค่าชุด เพิ่ม/เรียงสไลด์ และดูตัวอย่างบนคอมและมือถือ" />
      <SlideshowEditor
        schoolCode={schoolCode}
        isDistrict={school.siteType === "EDUCATION_AREA"}
        show={{
          id: show.id,
          name: show.name,
          aspect: isSlideAspect(show.aspect) ? show.aspect : "16/9",
          effect: isSlideEffect(show.effect) ? show.effect : "slide",
          textPos: isSlideTextPos(show.textPos) ? show.textPos : "bottom-left",
          shade: isSlideShade(show.shade) ? show.shade : "medium",
          titleFont: isSlideFont(show.titleFont) ? show.titleFont : "inherit",
          intervalSec: show.intervalSec,
          showArrows: show.showArrows,
          showDots: show.showDots,
          shareWithChildren: show.shareWithChildren,
        }}
        slides={slides}
        linkTargets={targets}
        texts={slideshowTexts(site)}
        brandColor={site.settings.primaryColor}
        brandFg={contrastText(site.settings.primaryColor)}
      />
    </div>
  );
}
