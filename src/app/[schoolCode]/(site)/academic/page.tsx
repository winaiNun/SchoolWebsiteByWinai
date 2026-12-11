import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { label } from "@/core/site/label";
import { getAcademicAccess } from "@/core/academic/access";
import { getPublicAcademicData } from "@/core/academic/data";
import { LabelHeading } from "@/components/label-heading";
import { PublicAcademicBoard } from "@/components/public-academic-board";

type Params = PageProps<"/[schoolCode]/academic">["params"];

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site) return {};
  return { title: label(site, "academic.title") };
}

export default function PublicAcademicPage({ params }: PageProps<"/[schoolCode]/academic">) {
  return (
    <Suspense fallback={<div className="py-10 text-sm text-zinc-500">กำลังโหลด…</div>}>
      <AcademicContent params={params} />
    </Suspense>
  );
}

async function AcademicContent({ params }: { params: Params }) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site) notFound();

  const access = await getAcademicAccess(site.school.id);
  if (!access.any) notFound();

  const data = await getPublicAcademicData(site.school.id);

  return (
    <div className="mx-auto max-w-5xl py-8">
      <LabelHeading site={site} labelKey="academic.title" as="h1" className="mb-6" />
      <PublicAcademicBoard
        data={data}
        texts={{
          programsTitle: label(site, "academic.programsTitle"),
          subjectsTitle: label(site, "academic.subjectsTitle"),
          timetableTitle: label(site, "academic.timetableTitle"),
          pickYear: label(site, "academic.pickYear"),
          pickTerm: label(site, "academic.pickTerm"),
          pickClassroom: label(site, "academic.pickClassroom"),
          allGrades: label(site, "academic.allGrades"),
          empty: label(site, "academic.empty"),
          timetableEmpty: label(site, "academic.timetableEmpty"),
        }}
      />
    </div>
  );
}
