import Link from "next/link";
import type { Site } from "@/core/site/data";
import { label } from "@/core/site/label";
import { getPublicFaqs } from "@/core/faq/data";
import { LabelHeading } from "@/components/label-heading";
import { AppIcon } from "@/components/icons/registry";
import { FaqBoard } from "@/components/faq-board";

export async function FaqHomeSection({ site }: { site: Site }) {
  const items = await getPublicFaqs(site.school.id, site.school.parentSiteId);
  if (items.length === 0) return null;

  return (
    <section>
      <LabelHeading
        site={site}
        labelKey="faq.title"
        className="mb-3"
        action={
          <Link href={`/${site.school.code}/faq`} className="inline-flex items-center gap-1 text-sm underline">
            {label(site, "faq.seeAll")} <AppIcon name="next" className="h-4 w-4" />
          </Link>
        }
      />
      <FaqBoard
        schoolCode={site.school.code}
        items={items}
        compact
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
    </section>
  );
}
