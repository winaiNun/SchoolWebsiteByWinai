import { Suspense } from "react";
import Link from "next/link";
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
    <Suspense fallback={<main className="p-8">กำลังโหลด…</main>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireSuperAdmin();
  const choices = await loadTargetChoices();
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 p-6">
      <Link href="/admin/announcements" className="text-sm text-blue-700 underline dark:text-blue-400">
        ← ประกาศถึงโรงเรียน
      </Link>
      <h1 className="mb-4 mt-2 text-xl font-bold">สร้างประกาศ</h1>
      <AnnouncementForm values={EMPTY} {...choices} />
    </main>
  );
}
