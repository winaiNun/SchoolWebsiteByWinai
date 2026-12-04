import { Suspense } from "react";
import { requireSuperAdmin } from "@/core/auth/session";
import { AnnouncementForm, type AnnouncementValues } from "../announcement-form";
import { loadTargetChoices } from "../form-data";
import { PageHeader } from "@/components/backoffice/page-header";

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
    <div className="w-full max-w-4xl">
      <PageHeader back={{ href: "/admin/announcements", label: "ประกาศถึงโรงเรียน" }} title="สร้างประกาศ" description="เลือกกลุ่มเป้าหมาย ช่วงเวลาแสดง และปุ่มที่ให้โรงเรียนกด" />
      <AnnouncementForm values={EMPTY} {...choices} />
    </div>
  );
}
