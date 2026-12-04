/** Academic year / term helpers — client-safe (PLAN §18.5, §19.3). Thai school year starts in May. */

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Typical OBEC calendar; the school edits the dates. year = Buddhist year (e.g. 2570). */
export function defaultTerms(year: number) {
  const ce = year - 543;
  return [
    { number: 1, start: iso(new Date(Date.UTC(ce, 4, 16))), end: iso(new Date(Date.UTC(ce, 9, 10))) },
    { number: 2, start: iso(new Date(Date.UTC(ce, 10, 1))), end: iso(new Date(Date.UTC(ce + 1, 2, 31))) },
  ];
}

export const TERM_NAME: Record<number, string> = { 1: "ภาคเรียนที่ 1", 2: "ภาคเรียนที่ 2", 3: "ภาคฤดูร้อน" };

/** Term that contains `today` (or null). */
export function currentTerm<T extends { startDate: Date; endDate: Date }>(terms: T[], today = new Date()) {
  return terms.find((t) => t.startDate <= today && today <= new Date(t.endDate.getTime() + 864e5 - 1)) ?? null;
}
