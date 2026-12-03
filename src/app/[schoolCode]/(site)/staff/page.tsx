import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { label } from "@/core/site/label";
import { mediaUrl } from "@/core/site/urls";
import { getDirectory } from "@/core/staff/public";
import { LEADERSHIP } from "@/core/staff/meta";
import { LabelHeading } from "@/components/label-heading";
import { BackLink } from "@/components/back-link";
import { AppIcon } from "@/components/icons/registry";
import { DirectoryView, type DirPerson } from "./directory-view";

export async function generateMetadata({ params }: PageProps<"/[schoolCode]/staff">): Promise<Metadata> {
  const site = await getSite((await params).schoolCode);
  return site ? { title: label(site, "staff.title") } : {};
}

export default function StaffDirectoryPage(props: PageProps<"/[schoolCode]/staff">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/[schoolCode]/staff">) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.staff) notFound();
  const { people, units } = await getDirectory(site.school.id);
  const unitName = new Map(units.map((u) => [u.id, u.name]));

  const list: DirPerson[] = people.map((p) => {
    // leaders: their admin title (or position); the plain position moves to the second line
    const title = p.leadership !== "NONE" ? (p.leaderTitle ?? (p.position || LEADERSHIP[p.leadership])) : p.position;
    const sub = [p.leadership !== "NONE" && p.leaderTitle ? p.position : null, p.standing, p.major].filter(Boolean).join(" · ") || null;
    return {
      id: p.id,
      name: p.name,
      initial: p.initial,
      photo: p.photoKey ? mediaUrl(schoolCode, p.photoKey) : null,
      title,
      sub,
      phone: p.phone,
      email: p.email,
      leader: p.leadership !== "NONE",
      units: p.units.map((u) => ({ unitId: u.unitId, head: u.role === "HEAD", deputy: u.role === "DEPUTY" })),
      search: [p.name, title, sub, ...p.units.map((u) => unitName.get(u.unitId))].filter(Boolean).join(" ").toLowerCase(),
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <BackLink href={`/${schoolCode}`} tone="site">
        {label(site, "nav.home")}
      </BackLink>
      <LabelHeading
        site={site}
        labelKey="staff.title"
        as="h1"
        action={
          <Link href={`/${schoolCode}/staff/structure`} className="inline-flex items-center gap-1.5 font-medium text-[var(--brand-text,var(--brand))] hover:underline">
            <AppIcon name="directory" className="h-4 w-4" /> {label(site, "staff.structureLink")}
          </Link>
        }
      />
      {list.length === 0 ? (
        <p className="card p-6 text-center opacity-70">{label(site, "staff.empty")}</p>
      ) : (
        <DirectoryView
          people={list}
          sections={units.map((u) => ({ id: u.id, title: u.name, desc: u.description }))}
          texts={{
            all: label(site, "staff.all"),
            leaders: label(site, "staff.leaders"),
            search: label(site, "staff.search"),
            count: label(site, "staff.count", { count: "{count}" }),
            noResult: label(site, "staff.noResult"),
            head: label(site, "staff.head"),
            deputyHead: label(site, "staff.deputyHead"),
            unassigned: label(site, "staff.unassigned"),
          }}
        />
      )}
    </div>
  );
}
