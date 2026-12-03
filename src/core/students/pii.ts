import "server-only";
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";

/**
 * National ID protection (PLAN §19.7).
 * - stored only as AES-256-GCM ciphertext ("v1:<iv>:<tag>:<data>", base64url) → key version allows rotation
 * - matched through an HMAC blind index (same ID → same hash, the hash reveals nothing)
 * Keys come from APP_ENCRYPTION_KEY (32 bytes, base64) via HKDF, one sub-key per purpose.
 */
function masterKey() {
  const raw = process.env.APP_ENCRYPTION_KEY;
  const key = raw ? Buffer.from(raw, "base64") : null;
  if (!key || key.length !== 32) throw new Error("APP_ENCRYPTION_KEY must be 32 bytes (base64)");
  return key;
}
const subKey = (purpose: string) => Buffer.from(hkdfSync("sha256", masterKey(), Buffer.alloc(0), purpose, 32));

let encKey: Buffer | null = null;
let idxKey: Buffer | null = null;

export function encryptId(plain: string): string {
  encKey ??= subKey("pii-encryption-v1");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", encKey, iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), data.toString("base64url")].join(":");
}

export function decryptId(stored: string): string {
  const [v, iv, tag, data] = stored.split(":");
  if (v !== "v1") throw new Error("unknown key version");
  encKey ??= subKey("pii-encryption-v1");
  const d = createDecipheriv("aes-256-gcm", encKey, Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
}

/** Blind index for lookups: same ID → same value, per deployment key. */
export function idHash(plain: string): string {
  idxKey ??= subKey("pii-blind-index-v1");
  return createHmac("sha256", idxKey).update(plain.toUpperCase()).digest("hex");
}

/** "1-2345-xxxxx-xx-1"-style mask from the last 4 characters only. */
export function maskId(last4: string | null) {
  return last4 ? `x-xxxx-xxxxx-${last4.slice(0, 2)}-${last4.slice(2)}` : "—";
}

/** Thai 13-digit ID checksum (mod 11). */
export function validThaiId(id: string) {
  if (!/^\d{13}$/.test(id)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(id[i]) * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(id[12]);
}

/** ID for students without Thai nationality: "G" + 12 digits. */
export const validGCode = (id: string) => /^G\d{12}$/i.test(id);
