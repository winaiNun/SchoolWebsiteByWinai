import { Suspense } from "react";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { PageHeader } from "@/components/backoffice/page-header";
import { AppIcon } from "@/components/icons/registry";
import { ACCESS_TIERS, MEDIA_KINDS, centralMediaUrl } from "@/core/media-library/meta";
import { CentralCollectionForm, CentralMediaItemForm } from "./media-forms";
import { deleteCentralCollection, deleteCentralMediaItem, toggleCentralMediaPublished } from "./actions";
import { btn } from "@/components/backoffice/styles";

export default function AdminMediaLibraryPage() {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireSuperAdmin();
  const pdb = platformDb();
  const [collections, items] = await Promise.all([
    pdb.centralMediaCollection.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      include: { _count: { select: { items: true } } },
    }),
    pdb.centralMediaItem.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        collection: { select: { title: true } },
        _count: { select: { picks: true } },
      },
    }),
  ]);

  return (
    <div className="w-full max-w-6xl space-y-6">
      <PageHeader
        title="คลังสื่อส่วนกลาง"
        description="จัดการสื่อการเรียนรู้กลางที่โรงเรียนสามารถเลือกนำไปแสดงบนเว็บไซต์ของโรงเรียนได้ (กำหนดสิทธิ์เป็น ฟรี / ตามแพ็กเกจ / พรีเมียม)"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-3 text-base font-semibold">เพิ่มสื่อลงคลังกลาง</h2>
          <CentralMediaItemForm collections={collections.map((c) => ({ id: c.id, title: c.title }))} />
        </section>

        <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <h2 className="mb-3 text-base font-semibold">ชุดสื่อ (Collections)</h2>
            <CentralCollectionForm />
          </div>
          {collections.length > 0 && (
            <div className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {collections.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{c.title}</p>
                    <p className="text-xs text-zinc-500">
                      <span className="font-mono">{c.slug}</span> · {c._count.items} รายการ · {ACCESS_TIERS[c.accessTier].label}
                    </p>
                  </div>
                  <form action={deleteCentralCollection}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="text-xs text-red-600 hover:underline dark:text-red-400">ลบ</button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-4 text-base font-semibold">รายการสื่อในคลังกลางทั้งหมด ({items.length})</h2>
        {items.length === 0 ? (
          <p className="text-sm text-zinc-500">ยังไม่มีสื่อในคลังส่วนกลาง — เพิ่มสื่อรายการแรกจากฟอร์มด้านบนได้เลย</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((it) => {
              const kind = MEDIA_KINDS[it.kind];
              const tier = ACCESS_TIERS[it.accessTier];
              return (
                <article
                  key={it.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-950/50"
                >
                  {it.coverKey ? (
                    // eslint-disable-next-line @next/next/no-img-element -- platform media
                    <img src={centralMediaUrl(it.coverKey)} alt="" className="aspect-video w-full object-cover" />
                  ) : (
                    <div className="flex aspect-video items-center justify-center bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                      <AppIcon name={kind.icon} className="h-10 w-10" />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className={`rounded-full px-2 py-0.5 font-medium ${tier.tone}`}>
                        {tier.label}
                        {it.accessTier === "PLAN" ? ` (Rank ≥ ${it.minPlanRank})` : ""}
                      </span>
                      <span className="rounded-full bg-zinc-200/70 px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        {kind.label}
                      </span>
                      {!it.published && (
                        <span className="rounded-full bg-zinc-300 px-2 py-0.5 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                          ซ่อนอยู่
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold leading-snug">{it.title}</h3>
                    {it.summary && <p className="line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">{it.summary}</p>}
                    <p className="text-xs text-zinc-500">
                      {it.subjectGroup ? `${it.subjectGroup} · ` : ""}
                      {it.gradeLevels.length > 0 ? `${it.gradeLevels.join(", ")} · ` : ""}
                      ถูกเลือกใช้ {it._count.picks} โรงเรียน · เข้าชม {it.viewCount.toLocaleString("th-TH")} · ถูกใจ {it.likeCount.toLocaleString("th-TH")}
                    </p>
                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                      {it.externalUrl && (
                        <a
                          href={it.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={btn("secondary", "sm")}
                        >
                          เปิดดูสื่อ
                        </a>
                      )}
                      <form action={toggleCentralMediaPublished}>
                        <input type="hidden" name="id" value={it.id} />
                        <input type="hidden" name="published" value={String(!it.published)} />
                        <button className={btn("secondary", "sm")}>{it.published ? "ซ่อน" : "เผยแพร่"}</button>
                      </form>
                      <form action={deleteCentralMediaItem} className="ml-auto">
                        <input type="hidden" name="id" value={it.id} />
                        <button className="text-xs font-medium text-red-600 hover:underline dark:text-red-400">ลบ</button>
                      </form>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
