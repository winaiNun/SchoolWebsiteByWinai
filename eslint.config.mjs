import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // PLAN §18.4 — school data only through tenantDb / tenantTx / platformDb / platformTx.
  // Importing the raw client or setting the RLS context by hand is an error outside the tenant core.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/core/tenant/**", "src/lib/db.ts", "src/lib/auth.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/db",
              message: "ใช้ tenantDb / tenantTx / platformDb / platformTx จาก @/core/tenant/db แทน (PLAN §18.4)",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "TemplateElement[value.raw=/app\.(bypass_rls|school_id)/], Literal[value=/app\.(bypass_rls|school_id)/]",
          message: "ห้ามตั้งค่า RLS เอง — ใช้ tenantTx / platformTx (PLAN §18.4)",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Project ignores:
    "src/generated/**",
    "docs/archive/**",
  ]),
]);

export default eslintConfig;
