<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Rules & Multi-Model Handoff (Shared by Gemini & Claude)

Before planning or editing code, ALWAYS read:
1. `CLAUDE.md` — mandatory project rules (labels registry §7.6, dark mode, PostgreSQL RLS & `tenantDb`/`platformDb`, `submitWithoutReset`, `npm run check`).
2. `docs/PLAN.md` — master platform plan.
3. `docs/ARCHITECTURE-EXPANSION.md` — expansion architecture (Media Library, Admin Billing/Entitlements, Multi-Site types, LMS).
4. `docs/PROGRESS.md` — latest progress and next steps for seamless handoff when switching between Gemini and Claude.

