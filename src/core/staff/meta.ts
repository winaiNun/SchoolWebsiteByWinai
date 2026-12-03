/** Staff / org structure constants — client-safe (PLAN §18.5, §20). */

export const LEADERSHIP = {
  NONE: "—",
  DIRECTOR: "ผู้อำนวยการ",
  DEPUTY: "รองผู้อำนวยการ",
  ASSISTANT: "ผู้ช่วยผู้อำนวยการ",
} as const;
export type LeadershipKey = keyof typeof LEADERSHIP;

export const UNIT_KIND = {
  ADMIN: "กลุ่มบริหาร / ฝ่าย",
  SUBJECT: "กลุ่มสาระการเรียนรู้",
  SUPPORT: "งานสนับสนุน",
  OTHER: "อื่น ๆ",
} as const;
export type UnitKindKey = keyof typeof UNIT_KIND;

export const UNIT_ROLE = { HEAD: "หัวหน้า", DEPUTY: "รองหัวหน้า", MEMBER: "สมาชิก" } as const;
export type UnitRoleKey = keyof typeof UNIT_ROLE;

export const STAFF_STATUS = {
  PENDING: { text: "รออนุมัติ", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300" },
  ACTIVE: { text: "ปฏิบัติงาน", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300" },
  INACTIVE: { text: "ไม่ได้ปฏิบัติงานแล้ว", cls: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
} as const;

/** Suggestions for the position / standing boxes (free text is still allowed). */
export const POSITION_SUGGESTIONS = [
  "ผู้อำนวยการโรงเรียน",
  "รองผู้อำนวยการโรงเรียน",
  "ครู",
  "ครูผู้ช่วย",
  "พนักงานราชการ (ครู)",
  "ครูอัตราจ้าง",
  "เจ้าหน้าที่ธุรการ",
  "เจ้าหน้าที่การเงิน",
  "นักการภารโรง",
  "ลูกจ้างประจำ",
] as const;
export const STANDING_SUGGESTIONS = ["ชำนาญการ", "ชำนาญการพิเศษ", "เชี่ยวชาญ", "เชี่ยวชาญพิเศษ"] as const;
export const PREFIX_SUGGESTIONS = ["นาย", "นาง", "นางสาว", "ว่าที่ร้อยตรี", "ดร."] as const;

/* ---------- Org chart rows (โครงสร้างการบริหาร) ---------- */

export const CHART_TIERS = {
  director: { admin: "ผู้อำนวยการ" },
  deputy: { admin: "รองผู้อำนวยการ" },
  assistant: { admin: "ผู้ช่วยผู้อำนวยการ" },
  adminHeads: { admin: "หัวหน้ากลุ่มบริหาร / ฝ่าย" },
  subjectHeads: { admin: "หัวหน้ากลุ่มสาระการเรียนรู้" },
  supportHeads: { admin: "หัวหน้างานสนับสนุน" },
} as const;
export type ChartTier = keyof typeof CHART_TIERS;
export const isChartTier = (v: unknown): v is ChartTier => typeof v === "string" && v in CHART_TIERS;

export type ChartRow = { tier: ChartTier; columns: number; enabled: boolean };
export const MAX_COLUMNS = 6;

export const DEFAULT_CHART: ChartRow[] = [
  { tier: "director", columns: 1, enabled: true },
  { tier: "deputy", columns: 4, enabled: true },
  { tier: "assistant", columns: 4, enabled: true },
  { tier: "adminHeads", columns: 4, enabled: true },
  { tier: "subjectHeads", columns: 4, enabled: true },
  { tier: "supportHeads", columns: 4, enabled: false },
];

/** Every tier exactly once, known keys only, columns 1–6 (bad/missing → default). */
export function normalizeChart(value: unknown): ChartRow[] {
  const rows: ChartRow[] = [];
  if (Array.isArray(value)) {
    for (const r of value) {
      if (!r || typeof r !== "object" || !isChartTier((r as ChartRow).tier) || rows.some((x) => x.tier === (r as ChartRow).tier)) continue;
      const c = Math.round(Number((r as ChartRow).columns));
      rows.push({ tier: (r as ChartRow).tier, columns: Number.isFinite(c) ? Math.min(MAX_COLUMNS, Math.max(1, c)) : 4, enabled: (r as ChartRow).enabled !== false });
    }
  }
  for (const d of DEFAULT_CHART) if (!rows.some((r) => r.tier === d.tier)) rows.push({ ...d });
  return rows;
}

/** Join code shared by the school: 8 characters, no look-alikes (0/O, 1/I/l). */
export function newJoinCode() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

/* ---------- display helpers ---------- */

type NameParts = { prefix: string | null; firstName: string; lastName: string };
export const fullName = (p: NameParts) => `${p.prefix ?? ""}${p.firstName} ${p.lastName}`.trim();
/** First letter for an avatar placeholder (skips Thai leading vowels เ แ โ ใ ไ). */
export const initialOfName = (p: NameParts) => p.firstName.replace(/^[เแโใไ]/, "").charAt(0) || p.firstName.charAt(0);
export const LEADER_RANK: Record<LeadershipKey, number> = { DIRECTOR: 0, DEPUTY: 1, ASSISTANT: 2, NONE: 3 };
