/**
 * วิชากิจกรรมพัฒนาผู้เรียน (ลูกเสือ-เนตรนารี · ชุมนุม · แนะแนว · กิจกรรมเพื่อสังคมฯ) — ผ / มผ (client-safe).
 * OBEC: ผ = เวลาเข้าร่วม ≥ 80% (โรงเรียนกำหนดได้) AND ผ่านการปฏิบัติกิจกรรม/ผลงานตามเกณฑ์ทุกข้อ; otherwise มผ.
 * No numeric score. Criteria per offering live in CourseOffering.activityConfig; per-student ticks in
 * CourseEnrollment.activityChecks. School templates live in SchoolSettings.academicDocConfig.activityTemplates.
 */

export type ActivityCriterion = { id: string; name: string };

export type ActivityConfig = {
  minAttendancePct: number;
  templateId?: string;
  criteria: ActivityCriterion[];
};

export type ActivityTemplate = ActivityConfig & { id: string; name: string; builtIn?: boolean };

export type ActivityChecks = {
  c: Record<string, boolean>;
  /** attendance ticked by the teacher — only used when the subject has no check-in records */
  att?: boolean;
  /** teacher's final decision instead of the automatic result */
  override?: "ผ" | "มผ";
};

const crit = (id: string, name: string): ActivityCriterion => ({ id, name });

export const BUILTIN_ACTIVITY_TEMPLATES: ActivityTemplate[] = [
  {
    id: "scout",
    name: "ลูกเสือ-เนตรนารี / ยุวกาชาด / ผู้บำเพ็ญประโยชน์",
    builtIn: true,
    minAttendancePct: 80,
    criteria: [
      crit("c1", "เข้าร่วมกิจกรรมและพิธีการตามแผน"),
      crit("c2", "ผ่านการทดสอบตามหลักสูตร (เครื่องหมาย/วิชาพิเศษ)"),
      crit("c3", "ส่งผลงาน/ชิ้นงานตามที่กำหนด"),
    ],
  },
  {
    id: "club",
    name: "ชุมนุม",
    builtIn: true,
    minAttendancePct: 80,
    criteria: [crit("c1", "ร่วมกิจกรรมตามแผนของชุมนุม"), crit("c2", "มีผลงาน/การนำเสนอผลงาน")],
  },
  {
    id: "guidance",
    name: "แนะแนว",
    builtIn: true,
    minAttendancePct: 80,
    criteria: [crit("c1", "ร่วมกิจกรรมแนะแนวตามแผน"), crit("c2", "ส่งใบงาน/แฟ้มสะสมผลงาน")],
  },
  {
    id: "social",
    name: "กิจกรรมเพื่อสังคมและสาธารณประโยชน์",
    builtIn: true,
    minAttendancePct: 80,
    criteria: [crit("c1", "บำเพ็ญประโยชน์ครบตามที่โรงเรียนกำหนด"), crit("c2", "บันทึก/รายงานผลการปฏิบัติ")],
  },
  {
    id: "basic",
    name: "เกณฑ์พื้นฐาน (เวลาเข้าร่วมอย่างเดียว)",
    builtIn: true,
    minAttendancePct: 80,
    criteria: [],
  },
];

const ID = /^[a-z0-9_-]{1,24}$/i;

function normCriteria(raw: unknown): ActivityCriterion[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ActivityCriterion[] = [];
  for (const [i, r] of raw.entries()) {
    const o = r && typeof r === "object" ? (r as Record<string, unknown>) : {};
    const name = typeof o.name === "string" ? o.name.trim().slice(0, 80) : "";
    if (!name) continue;
    let id = typeof o.id === "string" && ID.test(o.id) ? o.id : `c${i + 1}`;
    while (seen.has(id)) id = `${id}x`;
    seen.add(id);
    out.push({ id, name });
    if (out.length >= 10) break;
  }
  return out;
}

function normPct(v: unknown, def = 80) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 1 && n <= 100 ? n : def;
}

/** School templates = built-ins (possibly edited by the school) + the school's own. */
export function normalizeActivityTemplates(raw: unknown): ActivityTemplate[] {
  const list = Array.isArray(raw) ? raw : null;
  if (!list) return BUILTIN_ACTIVITY_TEMPLATES.map((t) => ({ ...t, criteria: [...t.criteria] }));
  const out: ActivityTemplate[] = [];
  const seen = new Set<string>();
  for (const r of list) {
    const o = r && typeof r === "object" ? (r as Record<string, unknown>) : {};
    const id = typeof o.id === "string" && ID.test(o.id) ? o.id : "";
    const name = typeof o.name === "string" ? o.name.trim().slice(0, 80) : "";
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      name,
      builtIn: BUILTIN_ACTIVITY_TEMPLATES.some((b) => b.id === id),
      minAttendancePct: normPct(o.minAttendancePct),
      criteria: normCriteria(o.criteria),
    });
    if (out.length >= 30) break;
  }
  return out.length ? out : BUILTIN_ACTIVITY_TEMPLATES.map((t) => ({ ...t, criteria: [...t.criteria] }));
}

/** Pick a template from the subject name (ลูกเสือ / ชุมนุม / แนะแนว / สาธารณประโยชน์). */
export function guessActivityTemplate(subjectName: string, templates: ActivityTemplate[]): ActivityTemplate {
  const n = subjectName;
  const id = /ลูกเสือ|เนตรนารี|ยุวกาชาด|ผู้บำเพ็ญ|นักศึกษาวิชาทหาร/.test(n)
    ? "scout"
    : /ชุมนุม|ชมรม/.test(n)
      ? "club"
      : /แนะแนว/.test(n)
        ? "guidance"
        : /สาธารณประโยชน์|เพื่อสังคม/.test(n)
          ? "social"
          : "basic";
  return templates.find((t) => t.id === id) ?? templates.find((t) => t.id === "basic") ?? templates[0] ?? BUILTIN_ACTIVITY_TEMPLATES[4];
}

/** Offering config; when the teacher has not set one yet, start from the matching school template. */
export function normalizeActivityConfig(raw: unknown, fallback: ActivityTemplate): ActivityConfig & { isDefault: boolean } {
  if (!raw || typeof raw !== "object") {
    return { minAttendancePct: fallback.minAttendancePct, templateId: fallback.id, criteria: [...fallback.criteria], isDefault: true };
  }
  const o = raw as Record<string, unknown>;
  return {
    minAttendancePct: normPct(o.minAttendancePct),
    templateId: typeof o.templateId === "string" && ID.test(o.templateId) ? o.templateId : undefined,
    criteria: normCriteria(o.criteria),
    isDefault: false,
  };
}

export function normalizeActivityChecks(raw: unknown): ActivityChecks {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const c: Record<string, boolean> = {};
  if (o.c && typeof o.c === "object") {
    for (const [k, v] of Object.entries(o.c as Record<string, unknown>)) if (ID.test(k) && typeof v === "boolean") c[k] = v;
  }
  return {
    c,
    ...(typeof o.att === "boolean" ? { att: o.att } : {}),
    ...(o.override === "ผ" || o.override === "มผ" ? { override: o.override } : {}),
  };
}

export type ActivityResult = { grade: "ผ" | "มผ" | null; auto: "ผ" | "มผ" | null; reasons: string[]; attPct: number | null };

/** ผ only when attendance passes AND every criterion is ticked "ผ่าน"; any fail → มผ; anything unset → ยังไม่ครบ (null). */
export function evaluateActivity(cfg: ActivityConfig, checks: ActivityChecks, att: { total: number; present: number }): ActivityResult {
  const attPct = att.total > 0 ? Math.round((att.present / att.total) * 1000) / 10 : null;
  const reasons: string[] = [];
  let pending = false;
  let failed = false;

  const attOk = attPct !== null ? attPct >= cfg.minAttendancePct : (checks.att ?? null);
  if (attOk === false) {
    failed = true;
    reasons.push(attPct !== null ? `เวลาเข้าร่วม ${attPct}% (ต้อง ≥ ${cfg.minAttendancePct}%)` : `เวลาเข้าร่วมไม่ถึง ${cfg.minAttendancePct}%`);
  } else if (attOk === null) {
    pending = true;
    reasons.push("ยังไม่ระบุเวลาเข้าร่วม");
  }
  for (const k of cfg.criteria) {
    const v = checks.c[k.id];
    if (v === false) {
      failed = true;
      reasons.push(`ไม่ผ่าน: ${k.name}`);
    } else if (v === undefined) {
      pending = true;
    }
  }
  if (pending && !failed && cfg.criteria.some((k) => checks.c[k.id] === undefined)) reasons.push("ยังประเมินเกณฑ์ไม่ครบ");

  const auto: ActivityResult["auto"] = failed ? "มผ" : pending ? null : "ผ";
  return { grade: checks.override ?? auto, auto, reasons, attPct };
}
