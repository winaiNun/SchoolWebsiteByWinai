import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { paragraphs } from "@/core/site/posts";
import { SectionHeading } from "@/components/section-heading";

export const metadata: Metadata = { title: "เกี่ยวกับเรา" };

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
      <SectionHeading as="h1" icon="school" className="mb-4">เกี่ยวกับ{site.school.name}</SectionHeading>
      {site.settings.about ? (
        <div className="flex flex-col gap-4 leading-relaxed">
          {paragraphs(site.settings.about).map((p, i) => (
            <p key={i} className="whitespace-pre-line">{p}</p>
          ))}
        </div>
      ) : (
        <p className="card p-4 opacity-70">ยังไม่มีข้อมูล</p>
      )}
    </article>
  );
}
