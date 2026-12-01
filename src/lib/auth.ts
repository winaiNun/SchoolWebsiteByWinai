import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins/username";
import { db } from "@/lib/db";

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    // Accounts are created by admins only (src/core/auth/users.ts)
    disableSignUp: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      platformRole: { type: "string", required: false, input: false },
    },
  },
  plugins: [
    username({
      // "{10-digit school code}_{local id}"
      maxUsernameLength: 51,
      usernameValidator: (u) => /^\d{10}_[a-zA-Z0-9._-]{1,40}$/.test(u),
    }),
    nextCookies(), // must stay last
  ],
});

export type Session = typeof auth.$Infer.Session;
