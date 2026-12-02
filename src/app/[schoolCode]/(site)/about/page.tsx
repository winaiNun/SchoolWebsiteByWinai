import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { paragraphs } from "@/core/site/posts";
import { SectionHeading } from "@/components/section-heading";
import { label, labelIcon } from "@/core/site/label";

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

  return (
    <article className="mx-auto max-w-3xl">
      <SectionHeading as="h1" icon={labelIcon(site, "about.title")} className="mb-4">{label(site, "about.title")}</SectionHeading>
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
}
