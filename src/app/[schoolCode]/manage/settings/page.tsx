import Link from "next/link";
import { AppIcon } from "@/components/icons/registry";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { tenantDb } from "@/core/tenant/db";
import { mediaUrl } from "@/core/site/urls";
import { SettingsForm } from "./settings-form";
import { PageHeader } from "@/components/backoffice/page-header";

export default function SettingsPage({ params }: PageProps<"/[schoolCode]/manage/settings">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Settings params={params} />
    </Suspense>
  );
}

async function Settings({ params }: { params: PageProps<"/[schoolCode]/manage/settings">["params"] }) {
  const { schoolCode } = await params;
  await requireSchoolMember(schoolCode, ["SCHOOL_ADMIN"]);
  const site = await getSite(schoolCode);
  if (!site) notFound();
  const { logoKey, heroImageKey, heroVideoKey, headerImageKey, headerImageDarkKey, ...rest } = site.settings;
  const tdb = tenantDb(site.school.id);
  const [slideshows, blocks] = await Promise.all([
    tdb.slideshow.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    tdb.contentBlock.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, kind: true } }),
  ]);

  return (
    <div className="max-w-4xl">
      <PageHeader title="ตั้งค่าเว็บไซต์" description="ข้อมูลโรงเรียน / องค์กร ธีม สี ฟอนต์ ภาพหัวเว็บ และส่วนต่าง ๆ ของแต่ละหน้า" />
      <Link
        href={`/${schoolCode}/manage/labels`}
        className="mb-5 flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm transition-colors hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-500/10 dark:hover:bg-blue-500/15"
      >
        <AppIcon name="tag" className="h-6 w-6 shrink-0 text-blue-700 dark:text-blue-300" />
        <span className="flex-1">
          <span className="block font-semibold">ข้อความและสีหัวข้อ</span>
          <span className="text-zinc-600 dark:text-zinc-400">เปลี่ยนชื่อเมนู หัวข้อ ไอคอน และสีหัวข้อที่ผู้เข้าชมเห็น</span>
        </span>
        <AppIcon name="next" className="h-5 w-5 shrink-0 opacity-60" />
      </Link>
      <SettingsForm
        schoolCode={schoolCode}
        schoolName={site.school.name}
        isDistrict={site.school.siteType === "EDUCATION_AREA"}
        hasParent={Boolean(site.school.parentSiteId)}
        slideshows={slideshows}
        blocks={blocks}
        modules={site.modules}
        values={{
          ...rest,
          logo: logoKey ? { key: logoKey, url: mediaUrl(schoolCode, logoKey) } : null,
          hero: heroImageKey ? { key: heroImageKey, url: mediaUrl(schoolCode, heroImageKey) } : null,
          heroVideo: heroVideoKey ? { key: heroVideoKey, url: mediaUrl(schoolCode, heroVideoKey) } : null,
          headerImage: headerImageKey ? { key: headerImageKey, url: mediaUrl(schoolCode, headerImageKey) } : null,
          headerImageDark: headerImageDarkKey ? { key: headerImageDarkKey, url: mediaUrl(schoolCode, headerImageDarkKey) } : null,
          loginImage: rest.layout.login.imageKey ? { key: rest.layout.login.imageKey, url: mediaUrl(schoolCode, rest.layout.login.imageKey) } : null,
        }} />
    </div>
  );
}
