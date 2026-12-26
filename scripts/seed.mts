// Loads the sample data (IMPLEMENTATION_PLAN.md Phase 4, test plan section 4.3):
// six buildings and six demo accounts (one admin, two technicians, three students),
// created in Firebase Authentication and in `users`.
//
//   npm run seed              uses the service account in .env.local (a real Firebase project)
//   npm run seed:emulators    uses .env.emulators (the local Auth and Firestore emulators)
//
// Safe to run more than once: buildings are merged by fixed ID, existing accounts are
// found by email and keep their passwords and roles, and no duplicates are created.
//
// Settings (in .env.local or the shell):
//   SEED_DEMO_PASSWORD  the password for new demo accounts (at least 8 characters).
//                       REQUIRED for a real project: the emulator default below is
//                       published in the README, so it is refused there.
//   SEED_EMAIL_INBOX    optional: a real inbox, for example team@gmail.com. Demo accounts
//                       then use plus addressing (team+admin@gmail.com, ...) so every demo
//                       email (and password reset) arrives in that one inbox. Otherwise
//                       they use @campus-fault.test, which receives no mail.
//
// Options (after `--`, for example `npm run seed -- --reset-passwords`):
//   --reset-passwords   also set SEED_DEMO_PASSWORD on demo accounts that already exist.
//   --force-roles       set the demo role on an existing account even when it currently
//                       has a different role (see "Existing accounts" below).
//
// Existing accounts: an account that already exists with a different role (or with no
// profile) is left alone and reported, because someone could have signed up with a demo
// address before the seed ran; the seed must not make that account an admin.
//
// This file runs directly with Node's built-in TypeScript type stripping, so it uses only
// erasable TypeScript syntax and imports nothing from the app (no "@/" paths). The .mts
// extension makes Node load it as an ES module even though package.json has no "type".

import { cert, deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth, type UserRecord } from "firebase-admin/auth";
import { FieldValue, getFirestore, type Firestore } from "firebase-admin/firestore";

// ---------------------------------------------------------------------------------------
// Data (kept in step with src/lib/types.ts, which this script cannot import)
// ---------------------------------------------------------------------------------------

type Role = "student" | "technician" | "admin";
type Trade = "electrical" | "plumbing" | "carpentry" | "general";
type BuildingType = "hostel" | "lecture_block" | "other";

interface BuildingSeed {
  id: string;
  name: string;
  type: BuildingType;
}

interface AccountSeed {
  /** Used for the email address: admin@..., or inbox+admin@... with SEED_EMAIL_INBOX. */
  tag: string;
  name: string;
  role: Role;
  trade?: Trade;
}

const DEMO_PROJECT_ID = "demo-campus-fault";
const DEFAULT_EMAIL_DOMAIN = "campus-fault.test";
const DEFAULT_DEMO_PASSWORD = "CampusDemo2026!";
const MIN_PASSWORD_LENGTH = 8;

const BUILDINGS: readonly BuildingSeed[] = [
  { id: "volta-hall", name: "Volta Hall (Hostel)", type: "hostel" },
  { id: "unity-hall", name: "Unity Hall (Hostel)", type: "hostel" },
  { id: "science-lecture-block", name: "Science Lecture Block", type: "lecture_block" },
  { id: "engineering-lecture-block", name: "Engineering Lecture Block", type: "lecture_block" },
  { id: "main-library", name: "Main Library", type: "other" },
  { id: "student-centre", name: "Student Centre", type: "other" },
];

const ACCOUNTS: readonly AccountSeed[] = [
  { tag: "admin", name: "Facilities Admin", role: "admin" },
  { tag: "tech.electrical", name: "Kofi Electrician", role: "technician", trade: "electrical" },
  { tag: "tech.plumbing", name: "Ama Plumber", role: "technician", trade: "plumbing" },
  { tag: "student1", name: "Abena Mensah", role: "student" },
  { tag: "student2", name: "Kwame Owusu", role: "student" },
  { tag: "student3", name: "Efua Boateng", role: "student" },
];

// ---------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------

/** A problem with the settings: printed without a stack trace. */
class SetupError extends Error {}

interface Target {
  app: App;
  description: string;
  emulators: boolean;
}

function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/** Turns FIREBASE_PRIVATE_KEY from .env into the PEM text the SDK expects. */
function readPrivateKey(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let key = raw.trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, "\n");
}

function initialise(): Target {
  const firestoreHost = env("FIRESTORE_EMULATOR_HOST");
  const authHost = env("FIREBASE_AUTH_EMULATOR_HOST");
  const projectId = env("FIREBASE_PROJECT_ID");

  if (firestoreHost || authHost) {
    if (!firestoreHost || !authHost) {
      throw new SetupError(
        "Only one emulator is configured. Set both FIRESTORE_EMULATOR_HOST and " +
          "FIREBASE_AUTH_EMULATOR_HOST (see .env.emulators), or neither to seed a real project.",
      );
    }
    const id = projectId ?? DEMO_PROJECT_ID;
    // The emulators accept any credentials; only the project ID matters.
    return {
      app: initializeApp({ projectId: id }),
      description: `Seeding the local emulators (project ${id}; Auth ${authHost}, Firestore ${firestoreHost})`,
      emulators: true,
    };
  }

  const clientEmail = env("FIREBASE_CLIENT_EMAIL");
  const privateKey = readPrivateKey(env("FIREBASE_PRIVATE_KEY"));
  const missing = [
    !projectId && "FIREBASE_PROJECT_ID",
    !clientEmail && "FIREBASE_CLIENT_EMAIL",
    !privateKey && "FIREBASE_PRIVATE_KEY",
  ].filter((name): name is string => typeof name === "string");

  if (missing.length > 0 || !projectId || !clientEmail || !privateKey) {
    throw new SetupError(
      `Missing ${missing.join(", ")}.\n` +
        "Add the Firebase service-account settings to .env.local (see .env.example and the README),\n" +
        "or run `npm run seed:emulators` to seed the local emulators instead.",
    );
  }

  return {
    app: initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId }),
    description: `Seeding Firebase project ${projectId}`,
    emulators: false,
  };
}

function demoPassword(emulators: boolean): string {
  const password = process.env.SEED_DEMO_PASSWORD ?? "";
  if (password === "" && emulators) return DEFAULT_DEMO_PASSWORD;
  if (password === "" || (!emulators && password === DEFAULT_DEMO_PASSWORD)) {
    throw new SetupError(
      "Set SEED_DEMO_PASSWORD in .env.local to a password of your own (at least " +
        `${MIN_PASSWORD_LENGTH} characters).\n` +
        "The default demo password is published in the README, so it is only used with the emulators.",
    );
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new SetupError(`SEED_DEMO_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }
  return password;
}

interface Options {
  resetPasswords: boolean;
  forceRoles: boolean;
}

function readOptions(args: readonly string[]): Options {
  const known = new Set(["--reset-passwords", "--force-roles"]);
  const unknown = args.filter((arg) => !known.has(arg));
  if (unknown.length > 0) {
    throw new SetupError(`Unknown option ${unknown.join(", ")}. Use --reset-passwords or --force-roles.`);
  }
  return { resetPasswords: args.includes("--reset-passwords"), forceRoles: args.includes("--force-roles") };
}

/** Builds the address for one account, with plus addressing when SEED_EMAIL_INBOX is set. */
function emailBuilder(): (tag: string) => string {
  const inbox = env("SEED_EMAIL_INBOX");
  if (!inbox) return (tag) => `${tag}@${DEFAULT_EMAIL_DOMAIN}`;

  const match = /^([^\s@]+)@([^\s@]+\.[^\s@]+)$/.exec(inbox);
  if (!match) {
    throw new SetupError(`SEED_EMAIL_INBOX is not a valid email address: "${inbox}".`);
  }
  const [, local, domain] = match;
  return (tag) => `${local}+${tag}@${domain}`.toLowerCase();
}

/** Fails fast with a clear message when the emulators are not running. */
async function checkEmulatorsRunning(): Promise<void> {
  const hosts = [
    { name: "Firestore", host: env("FIRESTORE_EMULATOR_HOST") },
    { name: "Auth", host: env("FIREBASE_AUTH_EMULATOR_HOST") },
  ];
  for (const { name, host } of hosts) {
    try {
      await fetch(`http://${host}/`, { signal: AbortSignal.timeout(5000) });
    } catch {
      throw new SetupError(
        `The ${name} emulator is not reachable at ${host}.\n` +
          "Start the emulators first with `npm run emulators`, then run this again in another terminal.",
      );
    }
  }
}

// ---------------------------------------------------------------------------------------
// Seeding
// ---------------------------------------------------------------------------------------

interface SeededAccount {
  /** The account's role after seeding (not always the demo role; see `warning`). */
  role: string;
  name: string;
  email: string;
  /** The password when this run set it, or null when it was left unchanged. */
  password: string | null;
  created: boolean;
  /** Set when an existing account was left alone because its role differs. */
  warning: string | null;
}

async function seedBuildings(db: Firestore): Promise<void> {
  const batch = db.batch();
  for (const building of BUILDINGS) {
    batch.set(
      db.collection("buildings").doc(building.id),
      { name: building.name, type: building.type, active: true },
      { merge: true },
    );
  }
  await batch.commit();
  console.log(`Buildings: ${BUILDINGS.length} written (${BUILDINGS.map((b) => b.name).join(", ")}).`);
}

function errorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" || typeof code === "number" ? String(code) : undefined;
}

async function findUser(auth: Auth, email: string): Promise<UserRecord | null> {
  try {
    return await auth.getUserByEmail(email);
  } catch (error) {
    if (errorCode(error) === "auth/user-not-found") return null;
    throw error;
  }
}

function profileData(account: AccountSeed, email: string, isNew: boolean): Record<string, unknown> {
  const data: Record<string, unknown> = {
    name: account.name,
    email,
    role: account.role,
    // Only technicians have a trade; remove any left over from an earlier role.
    trade: account.role === "technician" && account.trade ? account.trade : FieldValue.delete(),
  };
  if (isNew) data.createdAt = FieldValue.serverTimestamp();
  return data;
}

async function seedAccount(
  auth: Auth,
  db: Firestore,
  account: AccountSeed,
  email: string,
  password: string,
  options: Options,
): Promise<SeededAccount> {
  const log = (accountAction: string, profileAction: string, role: string) =>
    console.log(`  ${accountAction.padEnd(16)}  ${profileAction.padEnd(16)}  ${role.padEnd(10)}  ${email}`);

  const existing = await findUser(auth, email);
  if (!existing) {
    // Verified from the start: students need a verified address to submit reports, and
    // @campus-fault.test addresses cannot receive the verification email.
    const user = await auth.createUser({ email, password, displayName: account.name, emailVerified: true });
    await db.collection("users").doc(user.uid).set(profileData(account, email, true), { merge: true });
    log("new account", "profile created", account.role);
    return { role: account.role, name: account.name, email, password, created: true, warning: null };
  }

  const profileRef = db.collection("users").doc(existing.uid);
  const profile = await profileRef.get();
  const currentRole: unknown = profile.exists ? profile.get("role") : undefined;

  // The seed manages an existing account only when it already has the demo role, or when
  // giving it that role is safe: for students, or when the owner says so (--force-roles).
  // Otherwise the account may belong to someone who signed up with this address, and the
  // seed must not hand them the admin or technician role, or touch its password.
  const sameRole = currentRole === account.role;
  const takeOver = !sameRole && (options.forceRoles || (!profile.exists && account.role === "student"));

  if (sameRole || takeOver) {
    let passwordSet: string | null = null;
    if (options.resetPasswords) {
      await auth.updateUser(existing.uid, { password });
      passwordSet = password;
    }
    if (takeOver) await profileRef.set(profileData(account, email, !profile.exists), { merge: true });
    const profileAction = sameRole ? "profile kept" : profile.exists ? "role restored" : "profile created";
    log(passwordSet ? "password reset" : "existing account", profileAction, account.role);
    return { role: account.role, name: account.name, email, password: passwordSet, created: false, warning: null };
  }

  const shownRole = typeof currentRole === "string" ? currentRole : "(no profile)";
  log("existing account", "NOT CHANGED", shownRole);
  return {
    role: shownRole,
    name: account.name,
    email,
    password: null,
    created: false,
    warning:
      `${email} already exists ` +
      (typeof currentRole === "string" ? `with role ${currentRole}` : "without a profile") +
      `, so it was not made ${account.role}. It was not created by this ` +
      "script, or its role was changed in the app. If the account is yours, run the " +
      "seed again with --force-roles; otherwise delete it in the Firebase console (Authentication) and " +
      "run the seed again.",
  };
}

function printTable(accounts: SeededAccount[]): void {
  const rows = [
    ["Role", "Name", "Email", "Password"],
    ...accounts.map((a) => [a.role, a.name, a.email, a.password ?? "(unchanged)"]),
  ];
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => row[column].length)));
  const line = (row: string[]) => row.map((cell, column) => cell.padEnd(widths[column])).join("  ").trimEnd();
  const rule = widths.map((width) => "-".repeat(width)).join("  ");

  console.log("");
  console.log("Demo sign-in details");
  console.log(rule);
  console.log(line(rows[0]));
  console.log(rule);
  for (const row of rows.slice(1)) console.log(line(row));
  console.log(rule);
}

async function main(): Promise<void> {
  const target = initialise();
  console.log(`${target.description}.`);

  try {
    const options = readOptions(process.argv.slice(2));
    const password = demoPassword(target.emulators);
    const emailFor = emailBuilder();
    if (target.emulators) await checkEmulatorsRunning();

    const auth = getAuth(target.app);
    const db = getFirestore(target.app);

    await seedBuildings(db);

    console.log(`Accounts: ${ACCOUNTS.length}`);
    const seeded: SeededAccount[] = [];
    for (const account of ACCOUNTS) {
      seeded.push(await seedAccount(auth, db, account, emailFor(account.tag), password, options));
    }

    const created = seeded.filter((a) => a.created).length;
    printTable(seeded);
    console.log(
      `${created} account(s) created, ${seeded.length - created} already existed` +
        (options.resetPasswords ? " and had their passwords reset." : " and kept their passwords."),
    );
    if (!target.emulators) {
      console.log(
        "Reminder: this is a real Firebase project. Keep SEED_DEMO_PASSWORD out of git and out of chat,\n" +
          "and do not share it outside the team. To change it, set a new SEED_DEMO_PASSWORD and run\n" +
          "`npm run seed -- --reset-passwords`.",
      );
    }

    const warnings = seeded.flatMap((a) => (a.warning ? [a.warning] : []));
    if (warnings.length > 0) {
      console.warn(`\nWARNING: ${warnings.length} account(s) need your attention:`);
      for (const warning of warnings) console.warn(`  - ${warning}`);
      process.exitCode = 1;
      return;
    }
    console.log("Done.");
  } finally {
    await deleteApp(target.app);
  }
}

/** Adds a hint for the set-up mistakes people make most often. */
function hintFor(error: unknown): string | null {
  const code = errorCode(error) ?? "";
  const message = error instanceof Error ? error.message : String(error);
  if (code === "auth/configuration-not-found" || /CONFIGURATION_NOT_FOUND/.test(message)) {
    return "Firebase Authentication is not set up for this project. In the Firebase console open Authentication, click Get started and enable Email/Password.";
  }
  if (code === "app/invalid-credential" || /invalid_grant|private key|PEM|DECODER/i.test(message)) {
    return "The service-account settings look wrong. Check FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in .env.local (keep the key in double quotes with \\n for line breaks).";
  }
  if (code === "5" || /NOT_FOUND/.test(message)) {
    return "Cloud Firestore may not be created yet. In the Firebase console open Firestore Database and click Create database.";
  }
  if (code === "7" || /PERMISSION_DENIED/.test(message)) {
    return "The service account is not allowed to do this. Generate a new private key under Project settings > Service accounts.";
  }
  return null;
}

main().then(
  () => undefined,
  (error: unknown) => {
    if (error instanceof SetupError) {
      console.error(`\nSeed failed: ${error.message}`);
    } else {
      const code = errorCode(error);
      const message = error instanceof Error ? error.message : String(error);
      console.error(`\nSeed failed${code ? ` (${code})` : ""}: ${message}`);
      const hint = hintFor(error);
      if (hint) console.error(hint);
    }
    process.exitCode = 1;
  },
);
