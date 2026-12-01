/**
 * TEMPORARY testing aid — "quick login" buttons on the login pages.
 * Only on when BOTH: running `next dev` (NODE_ENV=development) AND DEV_QUICK_LOGIN=1.
 * A production build always has NODE_ENV=production, so this can never switch on there.
 * To remove: delete this file, src/app/dev-login-actions.ts, src/components/dev-quick-login.tsx
 * and the <DevQuickLogin> usages on the two login pages.
 */
export function devQuickLoginEnabled() {
  return process.env.NODE_ENV === "development" && process.env.DEV_QUICK_LOGIN === "1";
}
