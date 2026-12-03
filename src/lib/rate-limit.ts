import "server-only";

/**
 * Small in-memory sliding-window limiter (one app process on one VPS, PLAN §12).
 * Good enough to slow down bots on public forms; resets when the server restarts.
 */
const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    hits.set(key, list);
    return { ok: false, retryAfterSec: Math.ceil((windowMs - (now - list[0])) / 1000) };
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) {
    // keep memory bounded: drop the oldest keys
    for (const k of [...hits.keys()].slice(0, 1000)) hits.delete(k);
  }
  return { ok: true, retryAfterSec: 0 };
}
