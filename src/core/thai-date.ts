/**
 * Thai calendar helpers (Buddhist Era, Thai month names) — client-safe.
 * All wall-clock values are Asia/Bangkok (UTC+7, no DST) regardless of the viewer's device.
 */

export const TH_MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
export const TH_MONTHS_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
export const TH_WEEKDAYS_SHORT = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

const BKK_OFFSET_MS = 7 * 60 * 60 * 1000;
export const toBE = (ceYear: number) => ceYear + 543;

/** Bangkok wall-clock parts of an instant. */
export function bangkokParts(d: Date) {
  const t = new Date(d.getTime() + BKK_OFFSET_MS);
  return { year: t.getUTCFullYear(), month: t.getUTCMonth(), day: t.getUTCDate(), hour: t.getUTCHours(), minute: t.getUTCMinutes() };
}

/** "YYYY-MM-DDTHH:mm" (Bangkok wall clock) — the value our pickers submit. */
export function toBangkokLocal(d: Date) {
  return new Date(d.getTime() + BKK_OFFSET_MS).toISOString().slice(0, 16);
}

/** Parse "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" as Bangkok time. Returns null when invalid. */
export function parseBangkokLocal(v: string | null | undefined): Date | null {
  if (!v) return null;
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/);
  if (!m) return null;
  const [, y, mo, d, h = "00", mi = "00"] = m;
  const date = new Date(`${y}-${mo}-${d}T${h}:${mi}:00+07:00`);
  if (Number.isNaN(date.getTime())) return null;
  const p = bangkokParts(date); // reject 2026-02-31 style rollovers
  return p.year === Number(y) && p.month === Number(mo) - 1 && p.day === Number(d) ? date : null;
}

/** "1 ธันวาคม 2569" / "1 ธ.ค. 2569 เวลา 09:00 น." */
export function formatThaiDate(d: Date, opts: { short?: boolean; time?: boolean } = {}) {
  const p = bangkokParts(d);
  const month = (opts.short ? TH_MONTHS_SHORT : TH_MONTHS)[p.month];
  const date = `${p.day} ${month} ${toBE(p.year)}`;
  return opts.time ? `${date} เวลา ${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")} น.` : date;
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/** Weekday (0 = Sunday) of the 1st of a month. */
export function firstWeekday(year: number, month: number) {
  return new Date(Date.UTC(year, month, 1)).getUTCDay();
}
