import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { InfoRow, SectionHeading } from "@/components/section-heading";
import { FacebookIcon } from "@/components/icons/brand-icons";
import { AppIcon } from "@/components/icons/registry";

export const metadata: Metadata = { title: "ติดต่อ" };

export default function ContactPage({ params }: PageProps<"/[schoolCode]/contact">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Contact params={params} />
    </Suspense>
  );
}

async function Contact({ params }: { params: PageProps<"/[schoolCode]/contact">["params"] }) {
  const { schoolCode } = await params;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.contact) notFound();
  const { address, phone, email, facebookUrl, mapUrl } = site.settings;
  const empty = !address && !phone && !email && !facebookUrl && !mapUrl;

  return (
    <div className="mx-auto max-w-3xl">
      <SectionHeading as="h1" icon="phone" className="mb-4">ติดต่อ{site.school.name}</SectionHeading>
      {empty ? (
        <p className="card p-4 opacity-70">ยังไม่มีข้อมูลการติดต่อ</p>
      ) : (
        <div className="card flex flex-col gap-1 p-5">
          {address && <InfoRow icon="location" label="ที่อยู่">{address}</InfoRow>}
          {phone && <InfoRow icon="phone" label="โทรศัพท์"><a href={`tel:${phone}`} className="underline">{phone}</a></InfoRow>}
          {email && <InfoRow icon="mail" label="อีเมล"><a href={`mailto:${email}`} className="underline">{email}</a></InfoRow>}
          {facebookUrl && (
            <div className="flex items-start gap-3 py-1.5">
              <FacebookIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#1877f2]" />
              <div className="min-w-0">
                <div className="text-xs opacity-60">Facebook</div>
                <a href={facebookUrl} target="_blank" rel="noopener noreferrer" className="break-all underline">{facebookUrl}</a>
              </div>
            </div>
          )}
          {mapUrl && (
            <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn-brand mt-2 inline-flex items-center gap-2 self-start px-4 py-2 text-sm">
              <AppIcon name="map" className="h-4 w-4" /> เปิดใน Google Maps
            </a>
          )}
        </div>
      )}
    </div>
  );
}
