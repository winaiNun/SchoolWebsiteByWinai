import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { requireSuperAdmin } from "@/core/auth/session";
import { AnnouncementForm, type AnnouncementValues } from "../announcement-form";
import { loadTargetChoices } from "../form-data";

const EMPTY: AnnouncementValues = {
  id: "",
  title: "",
  body: "",
  image: null,
  buttonText: "",
  linkKind: "none",
  manageTarget: "modules",
  externalUrl: "",
  published: false,
  startsAt: null,
  endsAt: null,
  priority: 0,
  dismissible: true,
  audience: "ADMINS",
  provinceCodes: [],
  areaIds: [],
  affiliations: [],
  missingModule: "",
};

export default function NewAnnouncementPage() {
  return (
    <Suspense fallback={<p className="text-zinc-500">กำลังโหลด…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireSuperAdmin();
  const choices = await loadTargetChoices();
  return (
    <div className="mx-auto w-full max-w-4xl">
      <BackLink href="/admin/announcements">ประกาศถึงโรงเรียน</BackLink>
      <h1 className="mb-4 mt-2 text-xl font-bold">สร้างประกาศ</h1>
      <AnnouncementForm values={EMPTY} {...choices} />
    </div>
  );
}
