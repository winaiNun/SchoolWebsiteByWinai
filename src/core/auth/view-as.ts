import "server-only";
import { cookies, headers } from "next/headers";

/**
 * Super admin "view as school" (PLAN §18.6, §14): a short-lived cookie that lets a signed-in
 * super admin open one school's back office READ-ONLY. It grants nothing on its own — it is
 * only honoured together with a super admin session of the same user id.
 * Writes are refused server-side (every server action goes through requireSchoolMember),
 * and start/stop are written to that school's audit log.
 */
export const VIEW_AS_COOKIE = "sa_view_as";
export const VIEW_AS_MINUTES = 60;

export class ReadOnlyError extends Error {
  constructor() {
    super("โหมดดูในฐานะโรงเรียนเป็นแบบอ่านอย่างเดียว — บันทึกหรือแก้ไขไม่ได้");
  }
}

export async function viewAsMatches(schoolCode: string, userId: string) {
  const v = (await cookies()).get(VIEW_AS_COOKIE)?.value;
  return v === `${schoolCode}.${userId}`;
}

export async function viewAsSchoolCode(userId: string) {
  const v = (await cookies()).get(VIEW_AS_COOKIE)?.value ?? "";
  const [code, uid] = v.split(".");
  return uid === userId && /^\d{10}$/.test(code ?? "") ? code : null;
}

/**
 * True while handling a (possible) server action — same rule Next uses
 * (server/lib/server-action-request-meta): the Next-Action header (JS submit) OR a form-encoded
 * body (no-JS / scripted form POST, which carries the action id in the body, not the header).
 * Page and GET renders never carry these, so erring on "true" only blocks, never allows.
 */
export async function isServerAction() {
  const h = await headers();
  const type = h.get("content-type") ?? "";
  return Boolean(h.get("next-action")) || type.startsWith("multipart/form-data") || type.startsWith("application/x-www-form-urlencoded");
}
