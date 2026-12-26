# Campus Facility Fault Reporting System

Students report facility faults on campus (broken lights, leaking taps, dead sockets). The facilities office sets a priority and assigns each report to a technician. The technician records the work, and the student follows the repair online and gets an email at each step.

- **Roles:** student, technician, admin.
- **Built with:** Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Firebase Authentication, Cloud Firestore, nodemailer (SMTP), zod, Vitest, GitHub Actions.
- **Project documents:** the SRS, design document and test plan are in `docs/`. The build plan is `IMPLEMENTATION_PLAN.md`.
- **Your remaining set-up steps** (Firebase project, keys, email, GitHub, hosting) are in **[docs/OWNER_CHECKLIST.md](docs/OWNER_CHECKLIST.md)**.

---

## Quick start (no Firebase account needed)

Requirements: **Node.js 24.12+**, **Java 21** (for the emulators), and the **Firebase CLI** (`npm install -g firebase-tools`).

```bash
npm install
npm run emulators         # terminal 1: local Auth + Firestore (Emulator UI at http://127.0.0.1:4000)
npm run seed:emulators    # terminal 2: six buildings and six demo accounts
npm run dev:emulators     # terminal 2: the app at http://localhost:3000
```

Sign in with a demo account. The emulator password is `CampusDemo2026!`; the seed refuses that password for a real project:

| Role | Email | Lands on |
| --- | --- | --- |
| Admin | `admin@campus-fault.test` | `/admin` |
| Technician (electrical) | `tech.electrical@campus-fault.test` | `/jobs` |
| Technician (plumbing) | `tech.plumbing@campus-fault.test` | `/jobs` |
| Student | `student1@campus-fault.test`, `student2@…`, `student3@…` | `/reports` |

In emulator mode, emails are printed in the terminal running the app, not sent. If you register a new account, the link to verify its email address is printed in the terminal running the **emulators** (the demo accounts are already verified). Emulator data is lost when the emulators stop; run the seed again after restarting them.

## Running with your Firebase project

1. Create the Firebase project and fill in `.env.local`. Follow [docs/OWNER_CHECKLIST.md](docs/OWNER_CHECKLIST.md), steps 1 and 2.
2. Deploy the access rules and indexes:
   ```bash
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules,firestore:indexes
   ```
3. Set `SEED_DEMO_PASSWORD` (your own password; required) and optionally `SEED_EMAIL_INBOX` in `.env.local`, then load the buildings and demo accounts: `npm run seed`. It is safe to run more than once. Existing accounts keep their passwords and roles; `npm run seed -- --reset-passwords` changes the passwords.
4. Start the app: `npm run dev`.

## Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local`.

| Variable | Used by | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` | Browser | Firebase web app config (public by design) |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Server | Service account for the Admin SDK. Keep the private key on one line in quotes, with `\n` for line breaks |
| `EMAIL_MODE` | Server | `log` (default) prints emails to the console; `smtp` sends them |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Server | SMTP account for `EMAIL_MODE=smtp`. Port 465 uses TLS; other ports use STARTTLS |
| `APP_BASE_URL` | Server | Base of the "View the report" link in emails |
| `SEED_DEMO_PASSWORD` | Seed script | Demo account password. Required for a real project (the emulator default is refused there) |
| `SEED_EMAIL_INBOX` | Seed script | Optional: one real inbox for every demo account, through plus addressing (`you+admin@…`) |
| `NEXT_PUBLIC_FIREBASE_USE_EMULATORS`, `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST` | Both | Emulator mode only. Already set in `.env.emulators`; never set them in production |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server using `.env.local` |
| `npm run dev:emulators` | Development server using `.env.emulators` (local emulators) |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run lint` | ESLint |
| `npm run typecheck` | `next typegen` + `tsc --noEmit` |
| `npm test` | Unit tests (Vitest): status rules AT-01 to AT-17, validation, email templates, helpers |
| `npm run test:rules` | Firestore access-rules tests in the emulator (needs Java and the Firebase CLI) |
| `npm run test:server` | API route, status change and email tests in the Auth and Firestore emulators (needs Java and the Firebase CLI). Uses its own ports, so it can run at the same time as `test:rules` |
| `npm run emulators` | Start the Auth and Firestore emulators |
| `npm run seed` / `npm run seed:emulators` | Load buildings and demo accounts into your project / the emulators. Options after `--`: `--reset-passwords`, `--force-roles` |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, build, access-rules tests and server tests on every push and pull request.

## How it works

```
Browser (React pages)                     Server (Next.js route handlers, Node.js)
  reads Firestore directly ──────────►      firestore.rules decide what each role may read
  changes data only via POST /api/... ─►    verify ID token → load users/{uid} → zod →
                                            changeStatus(): one transaction (report + history)
                                            → after commit: sendEmail() → emailLog
```

- **Status rules:** the lifecycle in `src/lib/statusRules.ts` is the only place the rules live. Routes call `canChange()`; pages call `allowedActions()` to decide which buttons to show. It is pure TypeScript and fully unit-tested.
- **Email verification:** a student must open the link sent when they register before they can submit a report. The server asks Firebase Authentication each time, so it applies at once. Reports store that verified address.
- **Report limit:** a student can submit 10 reports in 24 hours (`LIMITS.reportsPerDay` in `src/lib/validation.ts`).
- **Priority:** set when a report is assigned. While it is assigned or in progress, an admin can also change it alone (`POST /api/reports/[id]/priority`).
- **Status changes:** every status change goes through `src/lib/reports/changeStatus.ts`. One Firestore transaction reads the report, checks the rules, updates the report and adds the history entry. Emails are sent after the commit.
- **Report references:** `FLT-0001`, `FLT-0002` and so on come from `counters/reports`, incremented in the same transaction that creates the report, so two reports never share a number.
- **Emails:** `src/lib/email/send.ts` never throws. Every attempt is written to `emailLog` with outcome `sent`, `failed` or `logged`. A failed email never blocks or undoes a status change (NFR-05).
- **Roles:** an admin changes roles on the Users page (`POST /api/users/[id]/role`). An admin cannot remove their own admin role. A technician's role cannot change while they hold an assigned or in-progress job (409, naming the jobs), because only they could move those jobs on.
- **IDs:** every document ID taken from a URL or request body is checked by `isDocId()` in `src/lib/validation.ts` before use, so an ID like `abc%2F` cannot point at a different document.
- **Access:** `firestore.rules`. Students read only their own reports, technicians only reports assigned to them (and only while they are technicians), admins everything. The browser can write nothing except the `name` field on its own profile. Roles are read from `users/{uid}` on every request, so a role change applies at once.

### Report lifecycle

| From | To | Who | Condition |
| --- | --- | --- | --- |
| (new) | Submitted | Student | Valid form |
| Submitted | Assigned | Admin | A user with the technician role is chosen; a priority is set |
| Submitted | Rejected | Admin | Reason |
| Assigned | Assigned | Admin | Reassign to a different technician |
| In progress | Assigned | Admin | Reassign to a different technician, who must start the job |
| Assigned | In progress | Assigned technician | |
| In progress | Resolved | Assigned technician | Resolution note |
| Resolved | Closed | Reporter or admin | |
| Resolved | Reopened | Reporter | Reason |
| Reopened | Assigned | Admin | A technician is chosen |

Closed and Rejected are final.

### Folder layout

```
src/app/                 Pages and API routes (App Router)
  (auth)/                /login, /register, /reset-password
  reports/               Student: list, new report form, report detail (shared by all roles)
  jobs/                  Technician job list
  admin/                 Dashboard, manage report, users, summary
  api/                   reports (create, priority + 6 status routes), users (register, role)
src/components/          UI: nav, role guard, badges, page states, forms; admin/, auth/, jobs/, report/
src/lib/                 types, statusRules, validation, navigation, format
  firebase/              client.ts (browser), admin.ts (server only)
  auth/                  AuthProvider (browser), requireUser (server)
  api/                   client.ts (apiPost with the ID token), server.ts (errors, parseBody, handle)
  data/live.ts           Live Firestore queries for pages (match the rules)
  reports/changeStatus.ts, email/send.ts, email/templates.ts
scripts/seed.mts         Buildings + demo accounts (safe to rerun)
scripts/dev-emulators.mjs  Starts `next dev` with .env.emulators
firestore.rules, firestore.indexes.json, firebase.json
tests/rules/             Access-rules tests (emulator)
tests/server/            API route tests (emulators; firebase.server-tests.json)
```

## Testing

- **Unit tests** (`npm test`): AT-01 to AT-17 from the test plan, plus `allowedActions()` for every role and status, the validation limits, email templates and page helpers.
- **Access rules** (`npm run test:rules`): every rule in `firestore.rules` for each role, including the exact queries the pages run.
- **Server** (`npm run test:server`): every API route with real sign-in tokens, `changeStatus()`, the email log, and SMTP success and failure.
- **Manual tests**: MT-01 to MT-28 in `docs/` §4.5. Run them on a phone-sized screen (360 px).

### What was verified while building

Everything below ran against the local emulators:
- All API routes, through the full lifecycle: submit, assign, reassign, start, resolve, reopen, assign, start, resolve, close. Also the reject flow and role changes.
- Every refusal (401, 400, 403, 404), unique references for parallel submissions, history entries and `emailLog` rows.
- With SMTP pointed at a dead server, assigning still succeeds and `emailLog` records `failed`.
- The same lifecycle driven through the UI in a 360 px browser window:
  - no page scrolls sideways
  - signed-out visitors are sent to sign-in
  - students cannot open other students' reports, `/admin` or `/jobs`
  - an empty resolution note is refused
  - a closed report offers no actions
  - a role change applies at once
- After an independent code review, the fixes were also checked end to end:
  - the seed refuses the published password on a real project and never raises the role of an account it did not create
  - IDs with an encoded `/` are refused (404 or 400, not 500, and no self-demotion)
  - a technician holding jobs cannot be demoted
  - two admins demoting each other at once still leaves one admin
  - a malformed report address shows "not found"

## Deployment

The app needs a host that runs Next.js server routes on Node.js; Vercel's free plan is the simplest. See [docs/OWNER_CHECKLIST.md](docs/OWNER_CHECKLIST.md), step 7:
- Add every variable from `.env.local` in the host's settings, with `APP_BASE_URL` set to the live URL.
- Add the live domain under Firebase **Authentication > Settings > Authorized domains**.

## Changing the code

Read `AGENTS.md` (project rules) and `IMPLEMENTATION_PLAN.md` first. Before opening a pull request, run:

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

Next.js collects anonymous telemetry; opt out with `npx next telemetry disable`.
