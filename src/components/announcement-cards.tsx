"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons/registry";
import type { DashboardAnnouncement } from "@/core/announcements/service";

type Kind = "VIEW" | "CLICK" | "DISMISS";

function track(schoolCode: string, id: string, kind: Kind) {
  // keepalive: still sent when the click navigates away
  fetch(`/${schoolCode}/manage/announcements/track`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, kind }),
    keepalive: true,
  }).catch(() => {});
}

/** Super admin announcements on the school dashboard (PLAN §18.6). Without schoolCode = preview (no tracking). */
export function AnnouncementCards({ items, schoolCode }: { items: DashboardAnnouncement[]; schoolCode?: string }) {
  const [hidden, setHidden] = useState<string[]>([]);
  const ids = items.map((a) => a.id).join(",");

  useEffect(() => {
    if (!schoolCode || !ids) return;
    for (const id of ids.split(",")) track(schoolCode, id, "VIEW"); // the server keeps only the first view per user
  }, [schoolCode, ids]);

  const shown = items.filter((a) => !hidden.includes(a.id));
  if (shown.length === 0) return null;

  return (
    <section aria-label="ประกาศจากผู้ดูแลระบบ" className="flex flex-col gap-3">
      {shown.map((a) => (
        <article
          key={a.id}
          className="relative flex flex-col overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white shadow-sm sm:flex-row dark:border-blue-900 dark:from-blue-950/60 dark:to-zinc-900"
        >
          {a.image && (
            // eslint-disable-next-line @next/next/no-img-element -- our own platform media
            <img src={a.image} alt="" className="aspect-video w-full object-cover sm:w-56 sm:shrink-0" />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 sm:pr-12">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400">
              <AppIcon name="announcement" className="h-4 w-4" /> ประกาศจากผู้ดูแลระบบ
            </p>
            <h2 className="text-base font-bold leading-snug sm:text-lg">{a.title}</h2>
            <p className="whitespace-pre-line text-sm text-zinc-700 dark:text-zinc-300">{a.body}</p>
            {a.href && a.buttonText && (
              <div className="mt-1">
                {a.external ? (
                  <a
                    href={a.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => schoolCode && track(schoolCode, a.id, "CLICK")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    {a.buttonText} <AppIcon name="external" className="h-4 w-4" />
                  </a>
                ) : (
                  <Link
                    href={a.href}
                    onClick={() => schoolCode && track(schoolCode, a.id, "CLICK")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    {a.buttonText} <AppIcon name="next" className="h-4 w-4" />
                  </Link>
                )}
              </div>
            )}
          </div>
          {a.dismissible && (
            <button
              type="button"
              aria-label="ปิดประกาศนี้"
              title="ปิดประกาศนี้"
              onClick={() => {
                setHidden((h) => [...h, a.id]);
                if (schoolCode) track(schoolCode, a.id, "DISMISS");
              }}
              className="absolute right-2 top-2 rounded-full bg-white/80 p-1.5 text-zinc-600 hover:bg-white hover:text-zinc-900 dark:bg-zinc-900/80 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <AppIcon name="close" className="h-4 w-4" />
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
