# Implementation plan: Campus Facility Fault Reporting System

This plan is written for Claude Code. It builds the system from an empty repository in 12 phases. Work through **one phase per session, in order**, and stop at the end of each phase for the team to review and commit.

## 0. Instructions for Claude Code

1. Read this whole file before writing code. If `docs/` contains the SRS and design document, read those too; where they disagree with this plan, ask before choosing.
2. Build only what the current phase lists. Do not start later phases, and do not add features that are not in this plan.
3. Before installing or configuring a library, check its current official documentation for the correct package name, version and set-up steps. Do not rely on remembered APIs for Next.js, Firebase or the email library.
4. Ask before adding any dependency that is not listed in section 2.
5. Never commit secrets. All keys go in `.env.local`, and `.env.example` lists the variable names with empty values.
6. All business rules for report status live in `src/lib/statusRules.ts` and nowhere else. Pages and routes call that module; they do not re-implement its logic.
7. The browser never writes to `reports`, `history`, `emailLog`, `counters`, or the `role` field. Those writes happen only in server route handlers using the Firebase Admin SDK.
8. At the end of each phase: run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`; fix failures; then list what was built, how to check it by hand, and anything left undone.
9. Keep commits small with clear messages. Do not commit on the team's behalf unless asked; each team member commits the phases they own (section 12).

## 1. What the system does

Students report facility faults (broken lights, leaking taps, dead sockets). A facilities admin sets the priority and assigns each report to a technician. The technician updates the job. The reporter can follow the status online and receives an email at each step.

**Three roles:** `student`, `admin`, `technician`.

**In scope:** accounts and roles, report submission, report tracking with history, admin dashboard and assignment, technician job list and updates, email notifications.

**Out of scope:** photo upload, spare-parts inventory, repair costs, staff scheduling, native mobile app, integration with university systems.

## 2. Technology

| Concern | Choice |
| --- | --- |
| Framework | Next.js (App Router) with TypeScript |
| Styling | Tailwind CSS, mobile-first |
| Accounts | Firebase Authentication, email and password |
| Database | Cloud Firestore |
| Browser SDK | `firebase` |
| Server SDK | `firebase-admin` (route handlers only, Node.js runtime, never Edge) |
| Email (external service) | `nodemailer` over SMTP; provider set by environment variables |
| Validation | `zod` for request bodies and forms |
| Tests | Vitest |
| CI | GitHub Actions: lint, typecheck, test, build on every push and pull request |
| Hosting | Any host that runs Next.js server routes on Node.js |

No other runtime dependencies without asking.

### Environment variables

```
# Browser (Firebase web config)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# Server (Firebase Admin service account)
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=

# Email
EMAIL_MODE=log            # "log" prints emails to the server console; "smtp" sends them
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=
APP_BASE_URL=http://localhost:3000
```

`EMAIL_MODE=log` is the default for local development and for tests, so nothing depends on a live email account.

## 3. Folder structure

```
docs/                         SRS, design document, test plan (added by the team)
scripts/seed.ts               Loads sample buildings and demo accounts
firestore.rules               Database access rules
firestore.indexes.json        Composite indexes
src/
  app/
    (auth)/login/page.tsx
    (auth)/register/page.tsx
    (auth)/reset-password/page.tsx
    reports/page.tsx                  Student: my reports
    reports/new/page.tsx              Student: report form
    reports/[id]/page.tsx             Report detail, history, allowed actions
    admin/page.tsx                    Admin: all reports with filters
    admin/reports/[id]/page.tsx       Admin: priority, assign, reject
    admin/users/page.tsx              Admin: change roles
    admin/summary/page.tsx            Stretch
    jobs/page.tsx                     Technician: my jobs
    api/users/register/route.ts
    api/users/[id]/role/route.ts
    api/reports/route.ts
    api/reports/[id]/assign/route.ts
    api/reports/[id]/reject/route.ts
    api/reports/[id]/start/route.ts
    api/reports/[id]/resolve/route.ts
    api/reports/[id]/close/route.ts
    api/reports/[id]/reopen/route.ts
    layout.tsx, page.tsx              Shell; home redirects by role
  components/                         Shared UI (nav, status badge, forms, guards)
  lib/
    types.ts                          Shared types and constants
    statusRules.ts                    Lifecycle rules (pure, no I/O)
    statusRules.test.ts
    validation.ts                     zod schemas
    validation.test.ts
    firebase/client.ts                Browser SDK initialisation
    firebase/admin.ts                 Admin SDK initialisation (server only)
    auth/AuthProvider.tsx             Current user and role for pages
    auth/requireUser.ts               Server: verify token, load user document
    api/client.ts                     Browser helper: fetch with the ID token
    reports/changeStatus.ts           Server: the one function that changes a status
    email/send.ts                     Server: send or log, write emailLog
    email/templates.ts                Subject and body for each template
```

## 4. Data model (Firestore)

All timestamps are server timestamps.

**`users/{uid}`** (document ID is the Firebase Authentication UID)

| Field | Type | Notes |
| --- | --- | --- |
| name | string | |
| email | string | |
| role | `'student' \| 'technician' \| 'admin'` | New accounts are `student` |
| trade | string, optional | Technicians: `electrical`, `plumbing`, `carpentry`, `general` |
| createdAt | timestamp | |

**`buildings/{id}`**: `name` string, `type` `'hostel' | 'lecture_block' | 'other'`, `active` boolean.

**`reports/{id}`**

| Field | Type | Notes |
| --- | --- | --- |
| reference | string | `FLT-0001`, from the counter |
| reporterId, reporterName, reporterEmail | string | Copied from the user |
| buildingId, buildingName | string | Copied from the building |
| location | string | Room or place, 1 to 100 characters |
| category | `'electrical' \| 'plumbing' \| 'carpentry' \| 'other'` | |
| description | string | 10 to 500 characters |
| status | Status | See section 5 |
| priority | `'low' \| 'medium' \| 'high' \| null` | Null until an admin sets it |
| technicianId, technicianName | string or null | Null until assigned |
| createdAt, updatedAt | timestamp | |
| resolvedAt | timestamp or null | Set when status becomes `resolved` |

**`reports/{id}/history/{entryId}`**: `fromStatus` (Status or null), `toStatus`, `changedBy`, `changedByName`, `note` (string, may be empty), `changedAt`. An entry for a priority change also has `change: 'priority'`, and its `fromStatus` equals its `toStatus`.

**`emailLog/{id}`**: `reportId`, `recipient`, `template`, `outcome` (`'sent' | 'failed' | 'logged'`), `error` (string or null), `sentAt`.

**`counters/reports`**: `last` number. Read and incremented inside the same transaction that creates a report.

## 5. Report lifecycle (implement exactly)

Statuses: `submitted`, `assigned`, `in_progress`, `resolved`, `closed`, `reopened`, `rejected`. `closed` and `rejected` are final.

| From | To | Who | Extra condition |
| --- | --- | --- | --- |
| (none) | submitted | student | Valid form |
| submitted | assigned | admin | `technicianId` given and that user has role `technician` |
| submitted | rejected | admin | Non-empty reason |
| assigned | assigned | admin | Reassign: a different `technicianId` |
| assigned | in_progress | the assigned technician | |
| in_progress | assigned | admin | Reassign: a different `technicianId` |
| in_progress | resolved | the assigned technician | Non-empty resolution note |
| resolved | closed | the reporter, or an admin | |
| resolved | reopened | the reporter | Non-empty reason |
| reopened | assigned | admin | `technicianId` given |

Every other change is refused.

An admin may also change only the priority while a report is `assigned` or `in_progress`. This is not a status change: the status and technician stay the same.

### `src/lib/statusRules.ts` contract

```ts
type Actor = { uid: string; role: Role };
type ReportState = { status: Status; reporterId: string; technicianId: string | null };
type ChangeInput = { to: Status; note?: string; technicianId?: string };
type Decision = { allowed: true } | { allowed: false; reason: string };

canChange(report: ReportState, actor: Actor, input: ChangeInput): Decision
allowedActions(report: ReportState, actor: Actor): Action[]
canSetPriority(report: { status; priority }, actor: Actor, priority?: Priority): Decision
// Action = 'assign' | 'reject' | 'start' | 'resolve' | 'close' | 'reopen'
```

The module is pure: no Firebase imports, no network, no dates. (Checking that the chosen `technicianId` belongs to a technician happens in the route, because it needs the database.)

## 6. Server routes

Every route:

1. Reads `Authorization: Bearer <Firebase ID token>`, verifies it with the Admin SDK and loads `users/{uid}`. Missing or invalid token returns 401.
2. Validates the body with a zod schema. Invalid body returns 400 with field messages.
3. For status changes, calls `changeStatus()` (below). A refused change returns 403 with the reason. A missing report returns 404.
4. Returns JSON `{ ok: true, ... }` or `{ ok: false, error: string }`.

| Route | Role | Body | Effect |
| --- | --- | --- | --- |
| `POST /api/users/register` | any signed-in user | `{ name }` | Creates `users/{uid}` with role `student` if it does not exist |
| `POST /api/users/[id]/role` | admin | `{ role, trade? }` | Updates role. An admin cannot remove their own admin role |
| `POST /api/reports` | student | `{ buildingId, location, category, description }` | Transaction: increment counter, create report (`submitted`), create first history entry. Then email `submitted` to the reporter. Returns `{ id, reference }`. Refused with 403 until the student has verified their email address, and with 429 after 10 reports in 24 hours |
| `POST /api/reports/[id]/assign` | admin | `{ technicianId, priority, note? }` | Status to `assigned`; sets priority and technician. Emails `assigned` to reporter and `jobAssigned` to technician |
| `POST /api/reports/[id]/priority` | admin | `{ priority }` | Changes only the priority of an `assigned` or `in_progress` report and adds a history entry. No email |
| `POST /api/reports/[id]/reject` | admin | `{ reason }` | Status to `rejected`. Emails `rejected` to reporter |
| `POST /api/reports/[id]/start` | assigned technician | `{}` | Status to `in_progress` |
| `POST /api/reports/[id]/resolve` | assigned technician | `{ note }` | Status to `resolved`; sets `resolvedAt`. Emails `resolved` to reporter |
| `POST /api/reports/[id]/close` | reporter or admin | `{}` | Status to `closed` |
| `POST /api/reports/[id]/reopen` | reporter | `{ reason }` | Status to `reopened`; clears `resolvedAt` |

### `changeStatus()` in `src/lib/reports/changeStatus.ts`

One function used by every status route:

1. In a Firestore transaction: read the report, call `canChange`, and if allowed update the report fields and add the history entry together.
2. After the transaction commits, send the emails for that change.
3. An email failure is caught, written to `emailLog` with outcome `failed`, and never undoes or blocks the status change.

## 7. Email

`sendEmail(template, report, recipient)` in `src/lib/email/send.ts`:

- `EMAIL_MODE=log`: print the email to the server console, write `emailLog` with outcome `logged`.
- `EMAIL_MODE=smtp`: send with nodemailer, write `emailLog` with `sent` or `failed`.

| Template | Recipient | Subject |
| --- | --- | --- |
| `submitted` | Reporter | We received your report {reference} |
| `assigned` | Reporter | Your report {reference} has been assigned |
| `jobAssigned` | Technician | New job assigned: {reference} |
| `resolved` | Reporter | Your report {reference} has been resolved |
| `rejected` | Reporter | Update on your report {reference} |

Each body is plain text plus simple HTML: greeting, reference, building and location, new status, the note or reason if any, and a link to `{APP_BASE_URL}/reports/{id}`.

## 8. Access rules (`firestore.rules`)

- `users/{uid}`: a user can read their own document; an admin can read all. A user can update only the `name` field of their own document. No other browser writes.
- `buildings`: any signed-in user can read. No browser writes.
- `reports/{id}`: readable by the reporter, the assigned technician (while they still have the `technician` role), or an admin. No browser writes.
- `reports/{id}/history`: readable by anyone who can read the parent report. No browser writes.
- `emailLog`: admin read only. `counters`: no browser access.

Role checks in rules read the caller's `users` document. Queries must match the rules: a student's list queries `reporterId == uid`; a technician's list queries `technicianId == uid`. Add the composite indexes those ordered queries need to `firestore.indexes.json`. The admin dashboard loads all reports ordered by `createdAt` and filters in the browser, which is acceptable at this project's size.

## 9. Pages

| Page | Role | Behaviour |
| --- | --- | --- |
| `/` | any | Redirects: signed out to `/login`; student to `/reports`; admin to `/admin`; technician to `/jobs` |
| `/register`, `/login`, `/reset-password` | signed out | Firebase Auth forms with clear error messages. Register calls `POST /api/users/register` after account creation |
| `/reports` | student | Own reports, newest first: reference, building, category, status badge, date. Button to `/reports/new`. Empty state |
| `/reports/new` | student | Building (select from active buildings), location, category, description. Inline validation. On success go to the new report's page |
| `/reports/[id]` | reporter, assigned technician, admin | Details, status badge, history timeline. Shows only the buttons from `allowedActions()` for the viewer. Reason or note fields where required |
| `/admin` | admin | All reports with filters: status, category, building, priority. Counts by status at the top |
| `/admin/reports/[id]` | admin | Details plus priority select, technician select (shows trade), assign or reassign, reject with reason, close |
| `/admin/users` | admin | List users; change role and trade |
| `/jobs` | technician | Assigned jobs with status `assigned` or `in_progress`, high priority first; a second section for recently resolved |

Shared: a navigation bar that shows only the links for the user's role, a sign-out button, a `RoleGuard` component that redirects users away from pages they may not open, loading and error states on every data page. Every page must be usable at 360 px wide without sideways scrolling.

## 10. Phases

Each phase ends with the checks in section 0, step 8.

### Phase 1: Project set-up
- Create the Next.js app with TypeScript, Tailwind and ESLint. Add scripts: `lint`, `typecheck`, `test`, `build`.
- Add Vitest with one passing placeholder test.
- Add `.env.example`, `.gitignore` (including `.env.local`), and a README with set-up steps.
- Add the GitHub Actions workflow.
- Add the app shell: layout, navigation placeholder, home page.
- **Done when:** `npm run dev` shows the shell and CI passes.

### Phase 2: Types, status rules and tests
- `src/lib/types.ts`: roles, statuses, categories, priorities, document types.
- `src/lib/statusRules.ts` per section 5.
- `src/lib/validation.ts`: zod schemas for every route body in section 6.
- Tests (section 11): AT-01 to AT-14 at minimum.
- **Done when:** all tests pass. No Firebase code yet.

### Phase 3: Firebase and accounts (FR-01, FR-02, FR-04)
- `firebase/client.ts`, `firebase/admin.ts`, `auth/requireUser.ts`, `api/client.ts`, `AuthProvider`, `RoleGuard`.
- Register, login and reset-password pages; `POST /api/users/register`.
- Home redirect by role; navigation by role; sign out.
- **Done when:** a new user can register, lands on `/reports`, has a `users` document with role `student`, and cannot open `/admin`.

### Phase 4: Access rules and sample data (NFR-03)
- `firestore.rules` and `firestore.indexes.json` per section 8.
- `scripts/seed.ts`: six buildings; one admin, two technicians (different trades) and three students, created in Firebase Authentication and `users`. Print the demo sign-in details. The script must be safe to run twice.
- Document in the README how to deploy the rules and run the seed.
- **Done when:** the seed runs and the demo accounts can sign in and land on the right home page.

### Phase 5: Submit a report (FR-05, FR-06)
- `/reports/new` and `POST /api/reports` with the counter transaction and first history entry.
- Call `sendEmail('submitted', ...)` through a stub that only logs for now.
- **Done when:** a student submits a report and it exists with a unique `FLT-` reference and status `submitted`. Two quick submissions get different references.

### Phase 6: Track reports (FR-08, FR-09, FR-22)
- `/reports` list and `/reports/[id]` detail with the history timeline and status badge.
- **Done when:** a student sees only their own reports, and a second student cannot open the first student's report by its address.

### Phase 7: Admin dashboard and assignment (FR-11 to FR-14)
- `changeStatus()` per section 6.
- `/admin` with filters; `/admin/reports/[id]`; assign and reject routes.
- **Done when:** an admin can filter, set priority, assign, reassign and reject, and each change adds a history entry. A student calling the assign route gets 403.

### Phase 8: Technician work (FR-16 to FR-18)
- `/jobs`; start and resolve routes; action buttons on the report page.
- **Done when:** a technician sees only their own jobs, can start and resolve with a note, cannot resolve with an empty note, and cannot act on another technician's job.

### Phase 9: Email notifications (FR-19 to FR-21, NFR-05)
- `email/templates.ts` and the full `email/send.ts` with `log` and `smtp` modes and `emailLog` writes.
- Wire all five templates into `changeStatus()` and the create route.
- **Done when:** in `log` mode each trigger prints the right email and writes `emailLog`; in `smtp` mode a real email arrives; with wrong SMTP details the status change still succeeds and `emailLog` shows `failed`.

### Phase 10: Confirm, reopen and role management (FR-10, FR-03)
- Close and reopen routes and buttons; reassigning a reopened report.
- `/admin/users` and `POST /api/users/[id]/role`.
- **Done when:** the full lifecycle works from `submitted` to `closed`, including one reopen cycle, and an admin can turn a student into a technician who then appears in the assign list.

### Phase 11: Hardening
- Check every page at 360 px wide; fix overflow and small tap targets.
- Loading, empty and error states everywhere; friendly messages for 401, 403 and 404.
- Re-read `firestore.rules` against section 8 and list any gap.
- Update the README: purpose, set-up, environment variables, seed, tests, deployment, demo accounts.
- **Done when:** the manual checks in section 11 pass on a phone-sized screen.

### Phase 12 (stretch, only if asked): Summary page (FR-15)
- `/admin/summary`: counts by status and by category; average hours from `createdAt` to `resolvedAt`.

## 11. Tests

### Automated (Vitest, `statusRules.test.ts` and `validation.test.ts`)

| ID | Case | Expected |
| --- | --- | --- |
| AT-01 | Admin: submitted to assigned, technician given | Allowed |
| AT-02 | Admin: submitted to assigned, no technician | Refused |
| AT-03 | Student: submitted to assigned | Refused |
| AT-04 | Assigned technician: assigned to in_progress | Allowed |
| AT-05 | Different technician: assigned to in_progress | Refused |
| AT-06 | Assigned technician: in_progress to resolved, with note | Allowed |
| AT-07 | Assigned technician: in_progress to resolved, empty note | Refused |
| AT-08 | Technician: assigned to resolved | Refused |
| AT-09 | Reporter: resolved to closed | Allowed |
| AT-10 | Reporter: resolved to reopened, with reason | Allowed |
| AT-11 | Another student: resolved to closed | Refused |
| AT-12 | Anyone: any change from closed or rejected | Refused |
| AT-13 | Admin: submitted to rejected, empty reason | Refused |
| AT-14 | Report form schema with empty description | Validation error |
| AT-15 | Admin: in_progress to assigned, different technician | Allowed |
| AT-16 | Admin: in_progress to assigned, same or no technician | Refused |
| AT-17 | Admin: change only the priority | Allowed for assigned and in_progress; refused otherwise |

Also test `allowedActions()` for each role on each status.

### Manual checks to report at the end of the relevant phase

1. Signed out, opening `/reports/<id>` shows the sign-in page.
2. Student A cannot see student B's reports in the list or by address.
3. A student cannot open `/admin` or `/jobs`.
4. A technician calling the resolve route for someone else's job gets 403 and the status is unchanged.
5. With SMTP misconfigured, assigning still succeeds and `emailLog` records the failure.
6. The whole flow works on a 360 px wide screen.

## 12. Phase ownership

Each member runs their phases with Claude Code on their own branch, reads and understands the result, and opens a pull request for another member to review. Replace the placeholders with names.

| Phase | Owner |
| --- | --- |
| 1 Project set-up | [Member 2] |
| 2 Types, status rules and tests | [Member 3] with [Member 4] (tests) |
| 3 Firebase and accounts | [Member 1] and [Member 2] |
| 4 Access rules and sample data | [Member 5] |
| 5 Submit a report | [Member 3] (form) and [Member 4] (route) |
| 6 Track reports | [Member 1] (list) and [Member 2] (detail) |
| 7 Admin dashboard and assignment | [Member 1] (dashboard), [Member 2] (assign), [Member 3] (reject) |
| 8 Technician work | [Member 1] (job list), [Member 2] (routes) |
| 9 Email notifications | [Member 2] |
| 10 Confirm, reopen and role management | [Member 3] (confirm, reopen), [Member 4] (roles) |
| 11 Hardening | [Member 5], all for fixes |
| 12 Summary page | [Member 4] |

## 13. How to use this plan with Claude Code

1. Put this file at the root of the repository as `IMPLEMENTATION_PLAN.md`, and the project documents in `docs/`.
2. Start each session with: "Read IMPLEMENTATION_PLAN.md. Implement Phase N only. Stop when the phase's Done-when checks pass and report what you built and how to check it."
3. Before starting, a team member must create the Firebase project (enable email/password sign-in and Firestore), download a service account key, and fill `.env.local`. Claude Code cannot do this step.
4. After each phase, check the Done-when points by hand, commit, push, and open a pull request.
