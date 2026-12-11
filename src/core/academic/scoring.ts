/**
 * Client-safe Per-Unit Scoring Structure for ปพ.5 (OBEC Thailand).
 * - Measurement/Registrar controls overall ratio: collectMax + midtermMax + finalMax = 100.
 * - Subject Teacher freely defines any number of formative units whose maxScore sum equals collectMax.
 */

export type ScoreUnit = {
  id: string;
  name: string;
  maxScore: number;
  indicator?: string;
};

export type ScoringConfig = {
  collectMax: number;
  midtermMax: number;
  finalMax: number;
  units: ScoreUnit[];
};

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  collectMax: 60,
  midtermMax: 20,
  finalMax: 20,
  units: [
    { id: "u1", name: "หน่วยที่ 1", maxScore: 20 },
    { id: "u2", name: "หน่วยที่ 2", maxScore: 20 },
    { id: "u3", name: "หน่วยที่ 3", maxScore: 20 },
  ],
};

export function normalizeScoringConfig(raw: unknown): ScoringConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_SCORING_CONFIG;
  const o = raw as Partial<ScoringConfig>;
  const clampInt = (v: unknown, def: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 0 && n <= 100 ? n : def;
  };
  let collectMax = clampInt(o.collectMax, DEFAULT_SCORING_CONFIG.collectMax);
  let midtermMax = clampInt(o.midtermMax, DEFAULT_SCORING_CONFIG.midtermMax);
  let finalMax = clampInt(o.finalMax, DEFAULT_SCORING_CONFIG.finalMax);
  if (collectMax + midtermMax + finalMax !== 100) {
    collectMax = DEFAULT_SCORING_CONFIG.collectMax;
    midtermMax = DEFAULT_SCORING_CONFIG.midtermMax;
    finalMax = DEFAULT_SCORING_CONFIG.finalMax;
  }

  const rawUnits = Array.isArray(o.units) ? o.units : [];
  const seen = new Set<string>();
  const units: ScoreUnit[] = [];
  for (let i = 0; i < rawUnits.length; i++) {
    const u = rawUnits[i] as Partial<ScoreUnit>;
    const id = typeof u.id === "string" && /^[a-z0-9_-]{1,24}$/i.test(u.id) && !seen.has(u.id) ? u.id : `u${i + 1}`;
    seen.add(id);
    const name = typeof u.name === "string" && u.name.trim() ? u.name.trim().slice(0, 60) : `หน่วยที่ ${i + 1}`;
    const maxScore = Number.isFinite(Number(u.maxScore)) && Number(u.maxScore) > 0 && Number(u.maxScore) <= 100 ? Math.round(Number(u.maxScore) * 100) / 100 : 10;
    const indicator = typeof u.indicator === "string" && u.indicator.trim() ? u.indicator.trim().slice(0, 80) : undefined;
    units.push({ id, name, maxScore, ...(indicator ? { indicator } : {}) });
  }

  if (units.length === 0 && collectMax > 0) {
    units.push({ id: "u1", name: "คะแนนเก็บระหว่างภาค", maxScore: collectMax });
  }

  return { collectMax, midtermMax, finalMax, units };
}

export function validateScoringConfig(cfg: ScoringConfig): { ok: true } | { ok: false; error: string } {
  const ratioSum = cfg.collectMax + cfg.midtermMax + cfg.finalMax;
  if (ratioSum !== 100) {
    return { ok: false, error: `สัดส่วนคะแนนรวมต้องเท่ากับ 100 (ขณะนี้ เก็บ ${cfg.collectMax} + กลางภาค ${cfg.midtermMax} + ปลายภาค ${cfg.finalMax} = ${ratioSum})` };
  }
  if (cfg.collectMax > 0 && cfg.units.length === 0) {
    return { ok: false, error: "กรุณากำหนดอย่างน้อย 1 หน่วยการเรียนรู้" };
  }
  for (const u of cfg.units) {
    if (!u.name.trim()) return { ok: false, error: "กรุณาระบุชื่อหน่วยให้ครบทุกหน่วย" };
    if (!Number.isFinite(u.maxScore) || u.maxScore <= 0) {
      return { ok: false, error: `คะแนนเต็มของ "${u.name}" ต้องมากกว่า 0` };
    }
  }
  const unitSum = Math.round(cfg.units.reduce((acc, u) => acc + u.maxScore, 0) * 100) / 100;
  if (Math.abs(unitSum - cfg.collectMax) > 0.001) {
    return {
      ok: false,
      error: `ผลรวมคะแนนเต็มทุกหน่วย (${unitSum}) ต้องเท่ากับคะแนนเก็บระหว่างภาค (${cfg.collectMax}) พอดี`,
    };
  }
  return { ok: true };
}

/** Deterministic fingerprint of the scoring structure for Excel Template verification. */
export function scoringStructureHash(offeringId: string, cfg: ScoringConfig): string {
  const raw = `${offeringId}|${cfg.collectMax}:${cfg.midtermMax}:${cfg.finalMax}|${cfg.units.map((u) => `${u.id}:${u.maxScore}`).join(",")}`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function normalizeUnitScores(raw: unknown): Record<string, number | null> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, number | null> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === null || v === "" || v === undefined) out[k] = null;
    else if (Number.isFinite(Number(v))) out[k] = Math.round(Number(v) * 100) / 100;
  }
  return out;
}

export function sumUnitScores(units: ScoreUnit[], unitScores: Record<string, number | null | string>): number | null {
  let hasAny = false;
  let total = 0;
  for (const u of units) {
    const raw = unitScores[u.id];
    if (raw !== null && raw !== undefined && String(raw).trim() !== "") {
      const n = Number(raw);
      if (Number.isFinite(n)) {
        hasAny = true;
        total += n;
      }
    }
  }
  return hasAny ? Math.round(total * 100) / 100 : null;
}
