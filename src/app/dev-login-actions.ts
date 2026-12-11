"use server";

// TEMPORARY testing aid (see src/core/auth/dev.ts). Signs in with the local seed accounts.
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { devQuickLoginEnabled } from "@/core/auth/dev";
import { SCHOOL_CODE_PATTERN } from "@/core/tenant/school";

export type DevLoginTarget = { kind: "school"; schoolCode: string; user: "admin" | "teacher1" | "student1" } | { kind: "platform" };

export async function devQuickSignIn(target: DevLoginTarget): Promise<{ ok?: true; error?: string }> {
  if (!devQuickLoginEnabled()) return { error: "ปิดใช้งานอยู่" };
  try {
    if (target.kind === "platform") {
      const email = process.env.SEED_SUPERADMIN_EMAIL;
      const password = process.env.SEED_SUPERADMIN_PASSWORD;
      if (!email || !password) return { error: "ยังไม่ได้ตั้ง SEED_SUPERADMIN_* ใน .env" };
      await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
    } else {
      if (!SCHOOL_CODE_PATTERN.test(target.schoolCode) && !/^[A-Za-z0-9_-]{3,24}$/.test(target.schoolCode)) {
        return { error: "ข้อมูลไม่ถูกต้อง" };
      }
      if (!["admin", "teacher1", "student1"].includes(target.user)) return { error: "ข้อมูลไม่ถูกต้อง" };
      const username = `${target.schoolCode}_${target.user}`.toLowerCase();
      const candidates = [process.env.SEED_SCHOOL_ADMIN_PASSWORD, "Admin1234!"].filter((p): p is string => Boolean(p));
      if (candidates.length === 0) return { error: "ยังไม่ได้ตั้ง SEED_SCHOOL_ADMIN_PASSWORD ใน .env" };
      let signedIn = false;
      for (const password of candidates) {
        try {
          await auth.api.signInUsername({ body: { username, password }, headers: await headers() });
          signedIn = true;
          break;
        } catch {
          // try next dev seed password
        }
      }
      if (!signedIn) throw new Error("invalid");
    }
    return { ok: true };
  } catch {
    return { error: "เข้าไม่ได้ — ใช้ได้กับบัญชีทดสอบที่ตั้งรหัสผ่านตาม SEED_* เท่านั้น" };
  }
}
