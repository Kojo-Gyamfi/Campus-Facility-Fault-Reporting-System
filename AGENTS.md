<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project rules (Campus Facility Fault Reporting System)

Read `IMPLEMENTATION_PLAN.md` (section 0) and `README.md` before changing code. The essentials:

- **Status rules live only in `src/lib/statusRules.ts`.** Routes call `canChange()`; pages call `allowedActions()`. Never re-implement the lifecycle anywhere else, and keep `src/lib/statusRules.test.ts` passing.
- **Every status change goes through `changeStatus()`** in `src/lib/reports/changeStatus.ts` (one transaction for report + history, emails after commit).
- **The browser never writes** to `reports`, `history`, `emailLog`, `counters` or a user's `role`. Pages read with the hooks in `src/lib/data/live.ts` and change data only through `apiPost()` to the routes in `src/app/api/`. `firestore.rules` enforces this.
- **Server-only modules** (`src/lib/firebase/admin.ts`, `src/lib/auth/requireUser.ts`, `src/lib/email/send.ts`, `src/lib/reports/changeStatus.ts`) must never be imported by a client component. Route handlers run on the Node.js runtime.
- **Emails never block a status change.** `sendEmail()` never throws; failures are written to `emailLog`.
- **No secrets in git.** Keys go in `.env.local`; `.env.example` lists the names. Ask before adding any dependency not in the plan.
- Before finishing a change, run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` (and `npm run test:rules` when `firestore.rules` changes, `npm run test:server` when a route or server module changes).
