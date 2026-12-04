import type { Tone } from "@/components/backoffice/styles";

/** Back-office status of a content page (working copy vs published snapshot). */
export function pageStatus(p: { publishedAt: Date | null; dirty: boolean }): { text: string; tone: Tone } {
  if (!p.publishedAt) return { text: "ยังไม่เผยแพร่", tone: "gray" };
  return p.dirty ? { text: "มีแก้ไขที่ยังไม่เผยแพร่", tone: "amber" } : { text: "เผยแพร่แล้ว", tone: "green" };
}
