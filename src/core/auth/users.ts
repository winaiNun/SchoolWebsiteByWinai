import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import type { PrismaClient } from "@/generated/prisma/client";

/** Username stored in Better Auth: "{schoolCode}_{localId}", lower-case. */
export function schoolUsername(schoolCode: string, localId: string) {
  return `${schoolCode}_${localId.trim()}`.toLowerCase();
}

export const LOCAL_ID_PATTERN = /^[a-zA-Z0-9._-]{1,40}$/;

/**
 * Creates a user with an email/password credential account directly in the DB.
 * Used by seed and admin actions instead of the public sign-up endpoint
 * (which is disabled), so creating users never touches the caller's session.
 * `tx` must be able to bypass RLS if it also writes memberships.
 */
export async function createCredentialUser(
  tx: Pick<PrismaClient, "user" | "account">,
  input: {
    name: string;
    /** plain password, or `passwordHash` already made with hashPassword (bulk creation hashes outside the transaction) */
    password?: string;
    passwordHash?: string;
    email?: string;
    username?: string;
    platformRole?: string;
    mustChangePassword?: boolean;
  },
) {
  if (!input.passwordHash && !input.password) throw new Error("password required");
  const id = randomUUID();
  const email = (input.email ?? `${input.username}@users.school.invalid`).toLowerCase();
  const user = await tx.user.create({
    data: {
      id,
      name: input.name,
      email,
      username: input.username ?? null,
      displayUsername: input.username ?? null,
      platformRole: input.platformRole ?? null,
      mustChangePassword: input.mustChangePassword ?? false,
    },
  });
  await tx.account.create({
    data: {
      id: randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: input.passwordHash ?? (await hashPassword(input.password ?? "")),
    },
  });
  return user;
}
