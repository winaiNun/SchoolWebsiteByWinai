/**
 * Client-safe Thai 13-digit National ID & OBEC G-Code validator and formatter.
 * Used across School (students, parents/guardians, staff), District, Organization, and Personal profiles.
 */

export type NationalIdCheckResult =
  | { ok: true; normalized: string; kind: "THAI_ID" | "G_CODE" }
  | { ok: false; error: string };

/** Remove spaces and hyphens, uppercase leading G. */
export function normalizeNationalId(raw: string): string {
  return raw.replace(/[\s-]+/g, "").trim().toUpperCase();
}

/** Official DOPA Thai 13-digit National ID checksum (Mod 11). */
export function validThaiId(raw: string): boolean {
  const id = normalizeNationalId(raw);
  if (!/^\d{13}$/.test(id)) return false;
  if (/^(\d)\1{12}$/.test(id)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(id[i]) * (13 - i);
  const checkDigit = (11 - (sum % 11)) % 10;
  return checkDigit === Number(id[12]);
}

/** OBEC student code for non-Thai nationality students: "G" + 12 digits. */
export function validGCode(raw: string): boolean {
  return /^G\d{12}$/i.test(normalizeNationalId(raw));
}

/** Validate a Thai 13-digit ID (and optionally OBEC G-code) with clear Thai error messages. */
export function validateNationalId(
  raw: string,
  opts: { allowGCode?: boolean; required?: boolean } = {},
): NationalIdCheckResult {
  const normalized = normalizeNationalId(raw);
  if (!normalized) {
    return opts.required
      ? { ok: false, error: "กรุณากรอกเลขประจำตัวประชาชน 13 หลัก" }
      : { ok: true, normalized: "", kind: "THAI_ID" };
  }
  if (opts.allowGCode && normalized.startsWith("G")) {
    if (validGCode(normalized)) return { ok: true, normalized, kind: "G_CODE" };
    return { ok: false, error: "รหัส G ต้องขึ้นต้นด้วย G ตามด้วยตัวเลข 12 หลัก (รวม 13 ตัว)" };
  }
  if (!/^\d+$/.test(normalized)) {
    return {
      ok: false,
      error: opts.allowGCode
        ? "กรุณากรอกเฉพาะตัวเลข 13 หลัก (หรือรหัส G ตามด้วยตัวเลข 12 หลัก)"
        : "เลขประจำตัวประชาชนต้องเป็นตัวเลข 13 หลักเท่านั้น",
    };
  }
  if (normalized.length !== 13) {
    return { ok: false, error: `กรุณากรอกให้ครบ 13 หลัก (ขณะนี้ ${normalized.length} หลัก)` };
  }
  if (!validThaiId(normalized)) {
    return { ok: false, error: "เลขประจำตัวประชาชนไม่ถูกต้องตามสูตรคำนวณหลักที่ 13 (Checksum) กรุณาตรวจสอบอีกครั้ง" };
  }
  return { ok: true, normalized, kind: "THAI_ID" };
}

/** Format "1234567890123" → "1-2345-67890-12-3". */
export function formatThaiId(raw: string): string {
  const id = normalizeNationalId(raw);
  if (id.length !== 13) return raw;
  return `${id.slice(0, 1)}-${id.slice(1, 5)}-${id.slice(5, 10)}-${id.slice(10, 12)}-${id.slice(12)}`;
}

/** Mask from last 4 chars only: "1234" → "x-xxxx-xxxxx-12-34". */
export function maskNationalId(last4: string | null | undefined): string {
  return last4 && last4.length >= 4 ? `x-xxxx-xxxxx-${last4.slice(-4, -2)}-${last4.slice(-2)}` : "—";
}
