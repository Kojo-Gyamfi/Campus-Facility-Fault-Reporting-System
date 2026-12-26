# Your part: from code to a working app

The code for all 12 phases is written and tested against the local Firebase emulators. What is left needs **your** accounts and decisions: a Firebase project, keys, an email account, GitHub and hosting. Work through the steps in order. Each one says how to check that it worked.

Time needed: about 1 to 2 hours the first time.

---

## Step 0. Try it locally first (no accounts needed, 5 minutes)

This proves the app works on your machine before you create anything.

1. Install **Node.js 24 LTS** (version 24.12 or newer) from <https://nodejs.org>. Check with `node --version`.
2. Install **Java 21** (needed by the Firebase emulators). Check with `java -version`.
3. Install the **Firebase CLI**: `npm install -g firebase-tools`. Check with `firebase --version`.
4. In the project folder:
   ```bash
   npm install
   npm run emulators          # terminal 1: leave it running
   npm run seed:emulators     # terminal 2: creates buildings and demo accounts, prints the sign-in table
   npm run dev:emulators      # terminal 2: starts the app
   ```
5. Open <http://localhost:3000> and sign in with the demo accounts the seed printed (admin, technician, student). In emulator mode the password is `CampusDemo2026!`.
   - Emails are not sent in this mode. They are printed in terminal 2.
   - The Emulator UI at <http://127.0.0.1:4000> shows the data.

**Check:** you can submit a report as a student, assign it as the admin, and start and resolve it as a technician.

---

## Step 1. Create the Firebase project (15 minutes)

1. Go to <https://console.firebase.google.com> and click **Create a project**.
   - Name it, for example, `campus-fault-reporting`. Google Analytics is not needed.
   - Stay on the free **Spark** plan.
2. **Authentication**: in the left menu, **Build > Authentication > Get started**. Under **Sign-in method**, enable **Email/Password**. Leave "Email link" off.
3. **Firestore**: **Build > Firestore Database > Create database**.
   - Choose a location close to campus, for example `europe-west` or `africa-south1` if offered. This cannot be changed later.
   - Start in **production mode**. Our rules replace the defaults in Step 3.
4. **Web app config**: **Project settings** (gear icon) **> General > Your apps > Web (</>)**.
   - Register an app (no Firebase Hosting needed).
   - Copy `apiKey`, `authDomain`, `projectId` and `appId`.
5. **Service account key**: **Project settings > Service accounts > Generate new private key**. This downloads a JSON file.
   - **Never commit or share this file.** `.gitignore` already ignores the usual file names.
   - Store it outside the project folder.

> Tip from the test plan (docs §4.3): create **a second project** for testing (for example `campus-fault-reporting-test`), so test data never mixes with the demo.

---

## Step 2. Fill in `.env.local` (10 minutes)

1. Copy the template: `cp .env.example .env.local`. On Windows PowerShell: `Copy-Item .env.example .env.local`.
2. Fill in the values:

| Variable | Where it comes from |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Web app config `apiKey` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Web app config `authDomain` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Web app config `projectId` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Web app config `appId` |
| `FIREBASE_PROJECT_ID` | `project_id` in the service-account JSON |
| `FIREBASE_CLIENT_EMAIL` | `client_email` in the service-account JSON |
| `FIREBASE_PRIVATE_KEY` | `private_key` in the service-account JSON (see below) |
| `EMAIL_MODE` | `log` for now; `smtp` after Step 5 |
| `APP_BASE_URL` | `http://localhost:3000` locally; your live URL after Step 7 |

**The private key** must be on **one line, inside double quotes, with `\n` where the line breaks are**. Copy it exactly as it appears in the JSON file, which is already in that form:

```
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEv...lots of characters...\n-----END PRIVATE KEY-----\n"
```

**Check:** `npm run dev` starts, and <http://localhost:3000> shows the sign-in page without a "Firebase is not configured" message.

---

## Step 3. Deploy the database rules and indexes (5 minutes)

This is a deployment to your real project. Claude did not do it for you, on purpose.

```bash
firebase login
firebase use --add            # pick your project, give it the alias "default"
firebase deploy --only firestore:rules,firestore:indexes
```

- `firebase use --add` writes a small `.firebaserc` file holding the project ID. Commit it so teammates deploy to the same project.
- Indexes take a few minutes to build. Until they are ready, the student's and technician's lists show a message about a missing index.

**Check:** in the console, **Firestore > Rules** shows our rules, and **Firestore > Indexes** shows two composite indexes on `reports` with status "Enabled".

---

## Step 4. Load the buildings and demo accounts (2 minutes)

First add these to `.env.local`:
- `SEED_DEMO_PASSWORD=...` (**required**): a password of your own, at least 8 characters. The script refuses the emulator password `CampusDemo2026!`, because it is published in the README and anyone could use it to sign in as your admin.
- `SEED_EMAIL_INBOX=yourteam@gmail.com` (recommended): demo accounts get addresses like `yourteam+admin@gmail.com`, so every demo email lands in **one real inbox**. This suits the email tests (MT-08, MT-13), the live demo and password resets. Without it the accounts use `@campus-fault.test`, which receives no mail.

Then run **soon after Step 3**, before you share the app's address:

```bash
npm run seed
```

The script creates six buildings and six demo accounts (one admin, two technicians, three students) and prints a table of emails and passwords. It is safe to run again: existing accounts keep their passwords and roles.

- **To change the demo password later:** set a new `SEED_DEMO_PASSWORD`, then run `npm run seed -- --reset-passwords`. With `SEED_EMAIL_INBOX` set, "Forgot password" on the sign-in page also works.
- **If the seed prints a WARNING** that an account "already exists with role …": someone (perhaps you, while testing) signed up with a demo address first. The seed does not give that account the admin or technician role. If the account is yours, run `npm run seed -- --force-roles`. If it is not, delete it in **Authentication > Users** and run the seed again.

Afterwards:
1. Change the building names to your campus's real buildings in **Firestore > buildings**. Each document has `name`, `type` (`hostel`, `lecture_block` or `other`) and `active` (`true` or `false`). Set `active` to `false` to hide a building from the form. Keep document IDs to letters, numbers, `-` and `_`.
2. To make a real person an admin, have them register in the app, then change their role on the admin's **Users** page.
3. A technician's role cannot change while they hold a job that is assigned or in progress. The Users page names those jobs; reassign them first.

**Check:** each demo account signs in and lands on the right page: admin on `/admin`, technician on `/jobs`, student on `/reports` (Phase 4 done-when).

---

## Step 5. Set up email (15 minutes)

Pick one free SMTP provider. Each needs only the `SMTP_*` settings, with no code change.

| Provider | Good for | Settings |
| --- | --- | --- |
| **Gmail with an App Password** | Real delivery; the simplest option | Turn on 2-Step Verification on the Google account, create an **App password**, then `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=you@gmail.com`, `SMTP_PASS=<16-character app password>`, `EMAIL_FROM="Campus Fault Reporting <you@gmail.com>"` |
| **Brevo** (free plan) | Real delivery from a team address | Create an account, verify the sender address, use the SMTP key from **SMTP & API**. Host `smtp-relay.brevo.com`, port `587` |
| **Mailtrap** (Email Testing) | Testing without sending real email | Copy the sandbox SMTP host, port, user and password. Mail is caught in Mailtrap's web inbox |

Then set `EMAIL_MODE=smtp` in `.env.local` and restart `npm run dev`.

**Check:**
- Submit a report. The reporter's inbox gets "We received your report FLT-…" (MT-08).
- In Firestore, `emailLog` has an entry with `outcome: "sent"`.
- Optional failure test (MT-23): set a wrong `SMTP_PASS`, restart, and assign a report. The assignment still works, and `emailLog` shows `outcome: "failed"` with the error. Put the right password back afterwards.

---

## Step 6. Put the code on GitHub (10 minutes)

Claude did **not** run any git commands. In the project folder:

```bash
git init -b main
git add .
git status                 # make sure .env.local and the service-account JSON are NOT listed
git commit -m "Campus Facility Fault Reporting System: initial version"
git remote add origin https://github.com/<your-org>/<your-repo>.git
git push -u origin main
```

**Check:** on GitHub, **Actions > CI** runs lint, typecheck, unit tests and build, and turns green.

### About the commit history and plan §12

The plan expected each member to build and review their own phases through pull requests, and the course grades the commit history (risk R-01). This code was built in one session, so as a team:
- Every member should read and understand the parts they will present, especially `src/lib/statusRules.ts`, `src/lib/reports/changeStatus.ts`, `firestore.rules` and the pages for their role.
- Agree how to divide further work (fixes, document updates, test runs) into branches and pull requests, so each member has real, reviewed commits.
- **Check your course's rules on AI-assisted work** and state honestly in your report how Claude Code was used.

---

## Step 7. Deploy the app (20 minutes)

The app needs a host that runs Next.js server routes on Node.js. **Vercel's free Hobby plan** is the simplest option:

1. On <https://vercel.com>, **Add New > Project** and import the GitHub repository. The framework is detected as Next.js.
2. Under **Environment Variables**, add every variable from your `.env.local`.
   - Set `APP_BASE_URL` to your Vercel URL, for example `https://campus-fault-reporting.vercel.app`.
   - Do **not** add `NEXT_PUBLIC_FIREBASE_USE_EMULATORS`, `FIRESTORE_EMULATOR_HOST` or `FIREBASE_AUTH_EMULATOR_HOST` here.
   - Paste `FIREBASE_PRIVATE_KEY` with the `\n` sequences, the same as in `.env.local`.
3. Deploy.
4. In the Firebase console: **Authentication > Settings > Authorized domains > Add domain**, and add your Vercel domain. Without this, password reset links and sign-in from that domain fail.

Other free options also work, for example Render or Railway web services (`npm run build`, then `npm start`). Firebase App Hosting needs the paid Blaze plan.

**Check:** open the live URL on a phone, register a new account, open the link in the verification email, and submit a report.

---

## Step 8. Test, then update the documents (week 8)

1. Run the manual test cases **MT-01 to MT-28** (docs §4.5) on one Android phone, one iPhone and a laptop, and record the results.
   - `README.md` lists what was already checked automatically.
   - The 360 px checks (MT-24) need a real phone or browser dev tools.
2. Record the automated results: `npm test` (unit tests including AT-01 to AT-17), `npm run test:rules` (access rules) and `npm run test:server` (API routes).
3. Run the usability trial (docs §4.6).
4. **Update the SRS and design document** where the build differs or the placeholders are now decided:
   - §1.11 and §3.7: buildings are created by the seed script and edited in the Firebase console. There is no admin buildings page and no browser writes to buildings.
   - §3.3 `emailLog.outcome`: add `logged`, used when `EMAIL_MODE=log`.
   - FR-07 (photo upload, "Could"): not built.
   - §3.2: fill in hosting (for example Vercel), the email provider (from Step 5) and the test runner (**Vitest**, plus `@firebase/rules-unit-testing` for the access rules).
   - §4.4: AT-01 to AT-17 are in `src/lib/statusRules.test.ts` and `src/lib/validation.test.ts`.
   - Fill in course, group, member names and the interview findings.
5. **Review two limits on submitting reports**, added after a code review so the app cannot be used to send unwanted email. Both are in the SRS (FR-05).
   - A student must verify their email address first. Firebase sends that email itself, so it works before Step 5. Check that it reaches your campus inboxes and not the spam folder, because a student cannot report a fault without it. Allow for this step in the usability trial (NFR-01).
   - A student can submit 10 reports in 24 hours. To change the number, edit `LIMITS.reportsPerDay` in `src/lib/validation.ts`.

---

## Quick reference

| Task | Command |
| --- | --- |
| Run locally with your Firebase project | `npm run dev` |
| Run locally with emulators only | `npm run emulators`, then `npm run seed:emulators`, then `npm run dev:emulators` |
| Unit tests | `npm test` |
| Access-rules tests (needs Java) | `npm run test:rules` |
| API route tests (needs Java) | `npm run test:server` |
| All CI checks | `npm run lint && npm run typecheck && npm test && npm run build` |
| Load demo data into your project | `npm run seed` (needs `SEED_DEMO_PASSWORD`) |
| Change the demo accounts' password | new `SEED_DEMO_PASSWORD`, then `npm run seed -- --reset-passwords` |
| Deploy rules and indexes | `firebase deploy --only firestore:rules,firestore:indexes` |
