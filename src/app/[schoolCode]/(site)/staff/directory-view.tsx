"use client";

import { useMemo, useState } from "react";
import { AppIcon } from "@/components/icons/registry";
import { StaffCard, type StaffCardData } from "@/components/staff-card";

export type DirPerson = StaffCardData & { id: string; leader: boolean; search: string; units: { unitId: string; head: boolean; deputy: boolean }[] };
export type DirSection = { id: string; title: string; desc: string | null };
export type DirectoryTexts = { all: string; leaders: string; search: string; count: string; noResult: string; head: string; deputyHead: string; unassigned: string };

/** Group picker + search (instant, in the browser) over the public staff directory. */
export function DirectoryView({ people, sections, texts }: { people: DirPerson[]; sections: DirSection[]; texts: DirectoryTexts }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("all");
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const match = (p: DirPerson) => words.every((w) => p.search.includes(w));

  const groups = useMemo(() => {
    const leaders = people.filter((p) => p.leader);
    const out: { id: string; title: string; desc: string | null; list: (DirPerson & { badge: string | null })[] }[] = [];
    if (leaders.length) out.push({ id: "leaders", title: texts.leaders, desc: null, list: leaders.map((p) => ({ ...p, badge: null })) });
    for (const s of sections) {
      const list = people
        .filter((p) => p.units.some((u) => u.unitId === s.id))
        .map((p) => {
          const u = p.units.find((x) => x.unitId === s.id)!;
          return { ...p, badge: u.head ? texts.head : u.deputy ? texts.deputyHead : null, rank: u.head ? 0 : u.deputy ? 1 : 2 };
        })
        .sort((a, b) => a.rank - b.rank);
      if (list.length) out.push({ id: s.id, title: s.title, desc: s.desc, list });
    }
    const rest = people.filter((p) => !p.leader && p.units.length === 0);
    if (rest.length) out.push({ id: "rest", title: texts.unassigned, desc: null, list: rest.map((p) => ({ ...p, badge: null })) });
    return out;
  }, [people, sections, texts]);

  const shown = groups.filter((g) => tab === "all" || g.id === tab).map((g) => ({ ...g, list: g.list.filter(match) })).filter((g) => g.list.length);
  const total = new Set(shown.flatMap((g) => g.list.map((p) => p.id))).size;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_minmax(12rem,20rem)]">
          <label className="relative">
            <span className="sr-only">{texts.search}</span>
            <AppIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 opacity-50" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={texts.search}
              className="card w-full py-3 pl-11 pr-4 text-base outline-none focus:border-[var(--brand)]"
            />
          </label>
          <label className="relative">
            <span className="sr-only">{texts.all}</span>
            <AppIcon name="grid" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 opacity-50" />
            <select value={tab} onChange={(e) => setTab(e.target.value)} className="card w-full appearance-none py-3 pl-11 pr-9 text-base outline-none focus:border-[var(--brand)]">
              <option value="all">{texts.all}</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
            <AppIcon name="chevron" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 opacity-50" />
          </label>
        </div>
        <p className="text-sm opacity-70" aria-live="polite">
          {texts.count.replace("{count}", String(total))}
        </p>
      </div>

      {shown.length === 0 ? (
        <p className="card p-6 text-center opacity-70">{texts.noResult}</p>
      ) : (
        shown.map((g) => (
          <section key={g.id} className="flex flex-col gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold sm:text-xl">
                <span aria-hidden className="h-6 w-1.5 rounded-full bg-[var(--brand)]" />
                {g.title}
              </h2>
              {g.desc && <p className="mt-1 text-sm opacity-70">{g.desc}</p>}
            </div>
            <ul className={`grid gap-3 ${g.id === "leaders" ? "grid-cols-2 md:grid-cols-3 lg:grid-cols-4" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"}`}>
              {g.list.map((p) => (
                <li key={p.id}>
                  <StaffCard p={p} size={g.id === "leaders" ? "lg" : "md"} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
