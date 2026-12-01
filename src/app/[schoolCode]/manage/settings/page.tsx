import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { getSite } from "@/core/site/data";
import { mediaUrl } from "@/core/site/urls";
import { SettingsForm } from "./settings-form";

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
  const { logoKey, ...rest } = site.settings;

  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 text-xl font-bold">ตั้งค่าเว็บไซต์</h1>
      <SettingsForm schoolCode={schoolCode} values={{ ...rest, logo: logoKey ? { key: logoKey, url: mediaUrl(schoolCode, logoKey) } : null }} />
    </div>
  );
}
