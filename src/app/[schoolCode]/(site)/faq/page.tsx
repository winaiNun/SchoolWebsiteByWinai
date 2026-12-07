import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { label } from "@/core/site/label";
import { getPublicFaqs } from "@/core/faq/data";
import { LabelHeading } from "@/components/label-heading";
import { FaqBoard } from "@/components/faq-board";

type Params = PageProps<"/[schoolCode]/faq">["params"];

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site) return {};
  return { title: label(site, "faq.title") };
}

export default function FaqPage({ params }: PageProps<"/[schoolCode]/faq">) {
  return (
    <Suspense fallback={<div className="py-10 text-sm text-zinc-500">กำลังโหลด…</div>}>
      <FaqContent params={params} />
    </Suspense>
  );
}

async function FaqContent({ params }: { params: Params }) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site) notFound();

  const items = await getPublicFaqs(site.school.id, site.school.parentSiteId);

  return (
    <div className="mx-auto max-w-4xl py-8">
      <LabelHeading site={site} labelKey="faq.title" as="h1" className="mb-6" />
      <FaqBoard
        schoolCode={site.school.code}
        items={items}
        texts={{
          searchPlaceholder: label(site, "faq.searchPlaceholder"),
          allCategories: label(site, "faq.allCategories"),
          empty: label(site, "faq.empty"),
          noResult: label(site, "faq.noResult"),
          districtBadge: label(site, "faq.districtBadge"),
          pinnedBadge: label(site, "faq.pinnedBadge"),
          askButton: label(site, "faq.askButton"),
          askTitle: label(site, "faq.askTitle"),
          askHint: label(site, "faq.askHint"),
          namePlaceholder: label(site, "faq.namePlaceholder"),
          questionPlaceholder: label(site, "faq.questionPlaceholder"),
          submitButton: label(site, "faq.submitButton"),
          submitting: label(site, "faq.submitting"),
          submittedOk: label(site, "faq.submittedOk"),
          seeAll: label(site, "faq.seeAll"),
        }}
      />
    </div>
  );
}
