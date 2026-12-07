import { Suspense } from "react";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { PageHeader } from "@/components/backoffice/page-header";
import { isSlideAspect, isSlideEffect, isSlideFont, isSlideShade, isSlideTextPos, resolveSlideMediaUrl } from "@/core/slideshow/meta";
import { CentralSlideshowsManager } from "./central-slideshows-manager";

export default function AdminCentralSlideshowsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-zinc-500">กำลังโหลดแบนเนอร์สไลด์กลาง…</p>}>
      <CentralSlideshowsContent />
    </Suspense>
  );
}

async function CentralSlideshowsContent() {
  await requireSuperAdmin();
  const rows = await platformDb().centralSlideshow.findMany({
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: { slides: { orderBy: { sortOrder: "asc" } } },
  });

  const shows = rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    description: r.description ?? "",
    aspect: isSlideAspect(r.aspect) ? r.aspect : ("16/9" as const),
    effect: isSlideEffect(r.effect) ? r.effect : ("kenburns" as const),
    textPos: isSlideTextPos(r.textPos) ? r.textPos : ("bottom-left" as const),
    shade: isSlideShade(r.shade) ? r.shade : ("medium" as const),
    titleFont: isSlideFont(r.titleFont) ? r.titleFont : ("inherit" as const),
    intervalSec: r.intervalSec,
    published: r.published,
    slides: r.slides.map((s) => ({
      id: s.id,
      imageKey: s.imageKey,
      imageUrl: resolveSlideMediaUrl(s.imageKey),
      mobileImageKey: s.mobileImageKey ?? "",
      mobileImageUrl: s.mobileImageKey ? resolveSlideMediaUrl(s.mobileImageKey) : "",
      title: s.title ?? "",
      caption: s.caption ?? "",
      linkUrl: s.linkUrl ?? "",
      linkNewTab: s.linkNewTab,
      buttonText: s.buttonText ?? "",
      enabled: s.enabled,
    })),
  }));

  return (
    <div className="max-w-6xl space-y-6">
      <PageHeader
        title="แบนเนอร์สไลด์กลาง (Platform Hub)"
        description="สร้างชุดแบนเนอร์สไลด์มาตรฐานจากส่วนกลาง (เช่น วันสำคัญ โครงการ สพฐ.) เพื่อให้ทุกโรงเรียนและเขตพื้นที่กดดึงไปใช้งานได้ทันทีในคลิกเดียว"
      />
      <CentralSlideshowsManager shows={shows} />
    </div>
  );
}
