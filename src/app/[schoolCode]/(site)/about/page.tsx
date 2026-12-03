import { Suspense } from "react";
import { StudentStatsSection } from "@/components/student-stats";
import { PageSections } from "@/components/page-sections";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { paragraphs } from "@/core/site/posts";
import { LabelHeading } from "@/components/label-heading";
import { label } from "@/core/site/label";

export async function generateMetadata({ params }: PageProps<"/[schoolCode]/about">): Promise<Metadata> {
  const site = await getSite((await params).schoolCode);
  return site ? { title: label(site, "nav.about") } : {};
}

export default function AboutPage({ params }: PageProps<"/[schoolCode]/about">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <About params={params} />
    </Suspense>
  );
}

async function About({ params }: { params: PageProps<"/[schoolCode]/about">["params"] }) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.about) notFound();

  const main = (
    <article className="mx-auto max-w-3xl">
      <LabelHeading site={site} labelKey="about.title" as="h1" className="mb-4" />
      {site.settings.about ? (
        <div className="flex flex-col gap-4 leading-relaxed">
          {paragraphs(site.settings.about).map((p, i) => (
            <p key={i} className="whitespace-pre-line">{p}</p>
          ))}
        </div>
      ) : (
        <p className="card p-4 opacity-70">{label(site, "about.empty")}</p>
      )}
    </article>
  );
  return <PageSections site={site} page="about" render={(s) => (s.type === "main" ? main : s.type === "studentStats" ? <StudentStatsSection site={site} /> : null)} />;
}
