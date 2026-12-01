import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";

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
      <h1 className="mb-4 text-2xl font-bold">ติดต่อ{site.school.name}</h1>
      {empty ? (
        <p className="card p-4 opacity-70">ยังไม่มีข้อมูลการติดต่อ</p>
      ) : (
        <dl className="card grid gap-3 p-5 sm:grid-cols-[7rem_1fr]">
          {address && (<><dt className="opacity-60">ที่อยู่</dt><dd>{address}</dd></>)}
          {phone && (<><dt className="opacity-60">โทรศัพท์</dt><dd><a href={`tel:${phone}`} className="underline">{phone}</a></dd></>)}
          {email && (<><dt className="opacity-60">อีเมล</dt><dd><a href={`mailto:${email}`} className="underline">{email}</a></dd></>)}
          {facebookUrl && (<><dt className="opacity-60">Facebook</dt><dd><a href={facebookUrl} target="_blank" rel="noopener noreferrer" className="underline break-all">{facebookUrl}</a></dd></>)}
          {mapUrl && (<><dt className="opacity-60">แผนที่</dt><dd><a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn-brand inline-block px-4 py-2 text-sm">เปิดใน Google Maps</a></dd></>)}
        </dl>
      )}
    </div>
  );
}
