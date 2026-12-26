// Tests for firestore.rules (IMPLEMENTATION_PLAN.md section 8, design document section 3.7).
// Run with `npm run test:rules`: it starts the Firestore emulator, loads the rules from
// firestore.rules and checks every rule for every role, including the exact queries the
// pages run (src/lib/data/live.ts).
//
// Fixtures are written with security rules disabled, the way the server's Admin SDK writes.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const PROJECT_ID = "demo-campus-fault";
const RULES_PATH = fileURLToPath(new URL("../../firestore.rules", import.meta.url));

// ---------------------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------------------

const ADMIN = "admin-1";
const TECH_ELECTRICAL = "tech-electrical";
const TECH_PLUMBING = "tech-plumbing";
const STUDENT_A = "student-a";
const STUDENT_B = "student-b";
/** Was a technician, and is now a student. An old report still names them as its technician. */
const FORMER_TECH = "former-tech";
/** Signed in, but has no `users` document (for example registration never finished). */
const NO_PROFILE = "no-profile";

type Uid = typeof ADMIN | typeof TECH_ELECTRICAL | typeof TECH_PLUMBING | typeof STUDENT_A | typeof STUDENT_B | typeof FORMER_TECH | typeof NO_PROFILE;
const SIGNED_IN: readonly Uid[] = [ADMIN, TECH_ELECTRICAL, TECH_PLUMBING, STUDENT_A, STUDENT_B, FORMER_TECH, NO_PROFILE];
/** One user of each role, for checks that must hold for everyone (including admins). */
const ONE_PER_ROLE: readonly Uid[] = [STUDENT_A, TECH_ELECTRICAL, ADMIN];

/** Student A's report, assigned to the electrician. */
const REPORT_A_ASSIGNED = "report-a-assigned";
/** Student A's report, not assigned yet. */
const REPORT_A_NEW = "report-a-new";
/** Student B's report, assigned to the plumber. */
const REPORT_B_ASSIGNED = "report-b-assigned";

/** Student B's closed report, fixed by someone who is no longer a technician. */
const REPORT_B_CLOSED = "report-b-closed";

type ReportId = typeof REPORT_A_ASSIGNED | typeof REPORT_A_NEW | typeof REPORT_B_ASSIGNED | typeof REPORT_B_CLOSED;
const REPORTS: readonly ReportId[] = [REPORT_A_ASSIGNED, REPORT_A_NEW, REPORT_B_ASSIGNED, REPORT_B_CLOSED];

/** Who may read each report (and therefore its history). */
const REPORT_READERS: Record<ReportId, readonly Uid[]> = {
  [REPORT_A_ASSIGNED]: [STUDENT_A, TECH_ELECTRICAL, ADMIN],
  [REPORT_A_NEW]: [STUDENT_A, ADMIN],
  [REPORT_B_ASSIGNED]: [STUDENT_B, TECH_PLUMBING, ADMIN],
  [REPORT_B_CLOSED]: [STUDENT_B, ADMIN],
};

const at = (iso: string) => new Date(iso);

function user(name: string, role: string, trade?: string) {
  return {
    name,
    email: `${name.toLowerCase().replace(/\s+/g, ".")}@campus-fault.test`,
    role,
    ...(trade ? { trade } : {}),
    createdAt: at("2026-01-05T08:00:00Z"),
  };
}

function report(
  reference: string,
  reporterId: Uid,
  technicianId: Uid | null,
  status: string,
  createdAt: string,
  updatedAt: string,
) {
  return {
    reference,
    reporterId,
    reporterName: reporterId,
    reporterEmail: `${reporterId}@campus-fault.test`,
    buildingId: "volta-hall",
    buildingName: "Volta Hall (Hostel)",
    location: "Room 12",
    category: "electrical",
    description: "The ceiling light does not switch on.",
    status,
    priority: technicianId ? "high" : null,
    technicianId,
    technicianName: technicianId,
    createdAt: at(createdAt),
    updatedAt: at(updatedAt),
    resolvedAt: null,
  };
}

function historyEntry(fromStatus: string | null, toStatus: string, changedBy: Uid, changedAt: string) {
  return { fromStatus, toStatus, changedBy, changedByName: changedBy, note: "", changedAt: at(changedAt) };
}

const FIXTURES: Record<string, Record<string, unknown>> = {
  [`users/${ADMIN}`]: user("Facilities Admin", "admin"),
  [`users/${TECH_ELECTRICAL}`]: user("Kofi Electrician", "technician", "electrical"),
  [`users/${TECH_PLUMBING}`]: user("Ama Plumber", "technician", "plumbing"),
  [`users/${STUDENT_A}`]: user("Abena Mensah", "student"),
  [`users/${STUDENT_B}`]: user("Kwame Owusu", "student"),
  [`users/${FORMER_TECH}`]: user("Yaw Former", "student"),

  "buildings/volta-hall": { name: "Volta Hall (Hostel)", type: "hostel", active: true },
  "buildings/science-lecture-block": { name: "Science Lecture Block", type: "lecture_block", active: true },
  "buildings/old-annex": { name: "Old Annex", type: "other", active: false },

  [`reports/${REPORT_A_ASSIGNED}`]: report(
    "FLT-0001", STUDENT_A, TECH_ELECTRICAL, "assigned", "2026-02-01T09:00:00Z", "2026-02-01T10:00:00Z",
  ),
  [`reports/${REPORT_A_NEW}`]: report(
    "FLT-0002", STUDENT_A, null, "submitted", "2026-02-02T09:00:00Z", "2026-02-02T09:00:00Z",
  ),
  [`reports/${REPORT_B_ASSIGNED}`]: report(
    "FLT-0003", STUDENT_B, TECH_PLUMBING, "in_progress", "2026-02-03T09:00:00Z", "2026-02-03T11:00:00Z",
  ),

  [`reports/${REPORT_B_CLOSED}`]: report(
    "FLT-0004", STUDENT_B, FORMER_TECH, "closed", "2026-01-20T09:00:00Z", "2026-01-21T09:00:00Z",
  ),

  [`reports/${REPORT_B_CLOSED}/history/h1`]: historyEntry(null, "submitted", STUDENT_B, "2026-01-20T09:00:00Z"),
  [`reports/${REPORT_A_ASSIGNED}/history/h1`]: historyEntry(null, "submitted", STUDENT_A, "2026-02-01T09:00:00Z"),
  [`reports/${REPORT_A_ASSIGNED}/history/h2`]: historyEntry("submitted", "assigned", ADMIN, "2026-02-01T10:00:00Z"),
  [`reports/${REPORT_A_NEW}/history/h1`]: historyEntry(null, "submitted", STUDENT_A, "2026-02-02T09:00:00Z"),
  [`reports/${REPORT_B_ASSIGNED}/history/h1`]: historyEntry(null, "submitted", STUDENT_B, "2026-02-03T09:00:00Z"),
  [`reports/${REPORT_B_ASSIGNED}/history/h2`]: historyEntry("submitted", "assigned", ADMIN, "2026-02-03T10:00:00Z"),
  [`reports/${REPORT_B_ASSIGNED}/history/h3`]: historyEntry("assigned", "in_progress", TECH_PLUMBING, "2026-02-03T11:00:00Z"),

  "emailLog/email-1": {
    reportId: REPORT_A_ASSIGNED,
    recipient: "abena.mensah@campus-fault.test",
    template: "submitted",
    outcome: "logged",
    error: null,
    sentAt: at("2026-02-01T09:00:01Z"),
  },

  "counters/reports": { last: 3 },
};

// ---------------------------------------------------------------------------------------
// Test environment
// ---------------------------------------------------------------------------------------

type Db = ReturnType<RulesTestContext["firestore"]>;

let testEnv: RulesTestEnvironment;
const clients = new Map<Uid | "signed-out", Db>();

/** A Firestore client signed in as `uid`, or signed out for null. */
function as(uid: Uid | null): Db {
  const db = clients.get(uid ?? "signed-out");
  if (!db) throw new Error(`No client for ${uid}`);
  return db;
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(RULES_PATH, "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });
  clients.set("signed-out", testEnv.unauthenticatedContext().firestore());
  for (const uid of SIGNED_IN) {
    clients.set(uid, testEnv.authenticatedContext(uid).firestore());
  }
});

beforeEach(async () => {
  // Every test starts from the same data, so a write that succeeds cannot leak into others.
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = db.batch();
    for (const [path, data] of Object.entries(FIXTURES)) {
      batch.set(db.doc(path), data);
    }
    await batch.commit();
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

// ---------------------------------------------------------------------------------------
// Signed out
// ---------------------------------------------------------------------------------------

describe("signed out", () => {
  it.each([
    `users/${STUDENT_A}`,
    "buildings/volta-hall",
    `reports/${REPORT_A_ASSIGNED}`,
    `reports/${REPORT_A_ASSIGNED}/history/h1`,
    "emailLog/email-1",
    "counters/reports",
  ])("cannot read %s", async (path) => {
    await assertFails(as(null).doc(path).get());
  });

  it("cannot list any collection", async () => {
    const db = as(null);
    await assertFails(db.collection("users").get());
    await assertFails(db.collection("buildings").where("active", "==", true).get());
    await assertFails(db.collection("reports").get());
    await assertFails(db.collection("emailLog").get());
  });

  it("cannot write anything", async () => {
    const db = as(null);
    await assertFails(db.doc("users/someone").set({ name: "Someone", email: "x@y.z", role: "student" }));
    await assertFails(db.doc("buildings/new").set({ name: "New", type: "other", active: true }));
    await assertFails(db.collection("reports").add(report("FLT-9999", STUDENT_A, null, "submitted", "2026-03-01T00:00:00Z", "2026-03-01T00:00:00Z")));
  });
});

// ---------------------------------------------------------------------------------------
// users
// ---------------------------------------------------------------------------------------

describe("users", () => {
  it("a user can read their own document", async () => {
    await assertSucceeds(as(STUDENT_A).doc(`users/${STUDENT_A}`).get());
    await assertSucceeds(as(TECH_ELECTRICAL).doc(`users/${TECH_ELECTRICAL}`).get());
    await assertSucceeds(as(ADMIN).doc(`users/${ADMIN}`).get());
  });

  it("a student or technician cannot read another user's document", async () => {
    await assertFails(as(STUDENT_A).doc(`users/${STUDENT_B}`).get());
    await assertFails(as(STUDENT_A).doc(`users/${ADMIN}`).get());
    await assertFails(as(TECH_ELECTRICAL).doc(`users/${STUDENT_A}`).get());
    await assertFails(as(TECH_ELECTRICAL).doc(`users/${TECH_PLUMBING}`).get());
  });

  it("an admin can read every user document", async () => {
    for (const uid of [TECH_ELECTRICAL, TECH_PLUMBING, STUDENT_A, STUDENT_B]) {
      await assertSucceeds(as(ADMIN).doc(`users/${uid}`).get());
    }
  });

  it("an admin can list all users and query technicians", async () => {
    const all = await assertSucceeds(as(ADMIN).collection("users").get());
    expect(all.size).toBe(6);

    const technicians = await assertSucceeds(
      as(ADMIN).collection("users").where("role", "==", "technician").get(),
    );
    expect(technicians.docs.map((d) => d.id).sort()).toEqual([TECH_ELECTRICAL, TECH_PLUMBING]);
  });

  it("a student or technician cannot list users", async () => {
    await assertFails(as(STUDENT_A).collection("users").get());
    await assertFails(as(STUDENT_A).collection("users").where("role", "==", "technician").get());
    await assertFails(as(TECH_ELECTRICAL).collection("users").where("role", "==", "technician").get());
  });

  it("a user can change their own name", async () => {
    await assertSucceeds(as(STUDENT_A).doc(`users/${STUDENT_A}`).update({ name: "Abena K. Mensah" }));
    await assertSucceeds(as(TECH_PLUMBING).doc(`users/${TECH_PLUMBING}`).update({ name: "Ama Plumber Snr" }));
  });

  it("a name must be a non-empty string of at most 80 characters", async () => {
    const own = as(STUDENT_A).doc(`users/${STUDENT_A}`);
    await assertSucceeds(own.update({ name: "A".repeat(80) }));
    await assertFails(own.update({ name: "" }));
    await assertFails(own.update({ name: "   " }));
    await assertFails(own.update({ name: "A".repeat(81) }));
    await assertFails(own.update({ name: 42 }));
    await assertFails(own.update({ name: null }));
  });

  it("a user cannot change their own role, trade, email or createdAt", async () => {
    await assertFails(as(STUDENT_A).doc(`users/${STUDENT_A}`).update({ role: "admin" }));
    await assertFails(as(STUDENT_A).doc(`users/${STUDENT_A}`).update({ name: "Abena", role: "admin" }));
    await assertFails(as(STUDENT_A).doc(`users/${STUDENT_A}`).update({ trade: "electrical" }));
    await assertFails(as(STUDENT_A).doc(`users/${STUDENT_A}`).update({ email: "other@campus-fault.test" }));
    await assertFails(as(STUDENT_A).doc(`users/${STUDENT_A}`).update({ createdAt: new Date() }));
    await assertFails(as(TECH_ELECTRICAL).doc(`users/${TECH_ELECTRICAL}`).update({ role: "admin" }));
    await assertFails(as(TECH_ELECTRICAL).doc(`users/${TECH_ELECTRICAL}`).update({ trade: "plumbing" }));
  });

  it("not even an admin can change a role from the browser", async () => {
    await assertFails(as(ADMIN).doc(`users/${STUDENT_A}`).update({ role: "technician" }));
    await assertFails(as(ADMIN).doc(`users/${ADMIN}`).update({ role: "student" }));
  });

  it("nobody can update another user's document, including an admin", async () => {
    await assertFails(as(STUDENT_A).doc(`users/${STUDENT_B}`).update({ name: "Hacked" }));
    await assertFails(as(TECH_ELECTRICAL).doc(`users/${STUDENT_A}`).update({ name: "Hacked" }));
    await assertFails(as(ADMIN).doc(`users/${STUDENT_A}`).update({ name: "Renamed by admin" }));
  });

  it("nobody can create a user document from the browser", async () => {
    const profile = { name: "New Person", email: "new@campus-fault.test", role: "student" };
    await assertFails(as(NO_PROFILE).doc(`users/${NO_PROFILE}`).set(profile));
    await assertFails(as(NO_PROFILE).doc(`users/${NO_PROFILE}`).set({ ...profile, role: "admin" }));
    await assertFails(as(ADMIN).doc("users/brand-new").set(profile));
  });

  it("nobody can delete a user document from the browser", async () => {
    await assertFails(as(STUDENT_A).doc(`users/${STUDENT_A}`).delete());
    await assertFails(as(ADMIN).doc(`users/${STUDENT_A}`).delete());
  });

  it("a signed-in user without a profile can check for their own profile but read no one else's data", async () => {
    // The app reads users/{own uid} to find out whether registration finished.
    const own = await assertSucceeds(as(NO_PROFILE).doc(`users/${NO_PROFILE}`).get());
    expect(own.exists).toBe(false);

    await assertFails(as(NO_PROFILE).doc(`users/${STUDENT_A}`).get());
    await assertFails(as(NO_PROFILE).collection("users").get());
    await assertFails(as(NO_PROFILE).collection("reports").get());
    await assertFails(as(NO_PROFILE).collection("emailLog").get());
    await assertSucceeds(as(NO_PROFILE).collection("buildings").where("active", "==", true).get());
  });
});

// ---------------------------------------------------------------------------------------
// buildings
// ---------------------------------------------------------------------------------------

describe("buildings", () => {
  it("any signed-in user can read a building", async () => {
    for (const uid of ONE_PER_ROLE) {
      await assertSucceeds(as(uid).doc("buildings/volta-hall").get());
    }
  });

  it("any signed-in user can list the active buildings (report form)", async () => {
    for (const uid of ONE_PER_ROLE) {
      const active = await assertSucceeds(as(uid).collection("buildings").where("active", "==", true).get());
      expect(active.docs.map((d) => d.id).sort()).toEqual(["science-lecture-block", "volta-hall"]);
    }
  });

  it("an admin can list every building (dashboard filters)", async () => {
    const all = await assertSucceeds(as(ADMIN).collection("buildings").get());
    expect(all.size).toBe(3);
  });

  it.each(ONE_PER_ROLE)("%s cannot create, change or delete buildings", async (uid) => {
    const db = as(uid);
    await assertFails(db.doc("buildings/new-hall").set({ name: "New Hall", type: "hostel", active: true }));
    await assertFails(db.collection("buildings").add({ name: "Another Hall", type: "hostel", active: true }));
    await assertFails(db.doc("buildings/volta-hall").update({ name: "Renamed" }));
    await assertFails(db.doc("buildings/old-annex").update({ active: true }));
    await assertFails(db.doc("buildings/volta-hall").delete());
  });
});

// ---------------------------------------------------------------------------------------
// reports
// ---------------------------------------------------------------------------------------

describe("reports: single documents", () => {
  it("the reporter can read their own report", async () => {
    await assertSucceeds(as(STUDENT_A).doc(`reports/${REPORT_A_ASSIGNED}`).get());
    await assertSucceeds(as(STUDENT_A).doc(`reports/${REPORT_A_NEW}`).get());
  });

  it("the assigned technician can read the report", async () => {
    await assertSucceeds(as(TECH_ELECTRICAL).doc(`reports/${REPORT_A_ASSIGNED}`).get());
    await assertSucceeds(as(TECH_PLUMBING).doc(`reports/${REPORT_B_ASSIGNED}`).get());
  });

  it("an admin can read any report", async () => {
    for (const id of REPORTS) {
      await assertSucceeds(as(ADMIN).doc(`reports/${id}`).get());
    }
  });

  it("another student cannot read the report", async () => {
    await assertFails(as(STUDENT_B).doc(`reports/${REPORT_A_ASSIGNED}`).get());
    await assertFails(as(STUDENT_A).doc(`reports/${REPORT_B_ASSIGNED}`).get());
  });

  it("another technician cannot read the report, nor any unassigned report", async () => {
    await assertFails(as(TECH_PLUMBING).doc(`reports/${REPORT_A_ASSIGNED}`).get());
    await assertFails(as(TECH_ELECTRICAL).doc(`reports/${REPORT_B_ASSIGNED}`).get());
    await assertFails(as(TECH_ELECTRICAL).doc(`reports/${REPORT_A_NEW}`).get());
  });

  it("a user without a profile cannot read any report", async () => {
    for (const id of REPORTS) {
      await assertFails(as(NO_PROFILE).doc(`reports/${id}`).get());
    }
  });
});

describe("reports: page queries", () => {
  it("a student can list their own reports, newest first", async () => {
    const mine = await assertSucceeds(
      as(STUDENT_A).collection("reports").where("reporterId", "==", STUDENT_A).orderBy("createdAt", "desc").get(),
    );
    expect(mine.docs.map((d) => d.id)).toEqual([REPORT_A_NEW, REPORT_A_ASSIGNED]);
  });

  it("a student cannot query another student's reports", async () => {
    await assertFails(
      as(STUDENT_A).collection("reports").where("reporterId", "==", STUDENT_B).orderBy("createdAt", "desc").get(),
    );
  });

  it("a student cannot query all reports", async () => {
    await assertFails(as(STUDENT_A).collection("reports").orderBy("createdAt", "desc").get());
    await assertFails(as(STUDENT_A).collection("reports").get());
    await assertFails(as(STUDENT_A).collection("reports").where("status", "==", "submitted").get());
  });

  it("a technician can list their own jobs, most recently updated first", async () => {
    const jobs = await assertSucceeds(
      as(TECH_ELECTRICAL)
        .collection("reports")
        .where("technicianId", "==", TECH_ELECTRICAL)
        .orderBy("updatedAt", "desc")
        .get(),
    );
    expect(jobs.docs.map((d) => d.id)).toEqual([REPORT_A_ASSIGNED]);
  });

  it("a technician cannot query another technician's jobs or all reports", async () => {
    await assertFails(
      as(TECH_ELECTRICAL)
        .collection("reports")
        .where("technicianId", "==", TECH_PLUMBING)
        .orderBy("updatedAt", "desc")
        .get(),
    );
    await assertFails(as(TECH_ELECTRICAL).collection("reports").orderBy("createdAt", "desc").get());
  });

  it("a former technician cannot query the jobs they used to hold", async () => {
    await assertFails(
      as(FORMER_TECH)
        .collection("reports")
        .where("technicianId", "==", FORMER_TECH)
        .orderBy("updatedAt", "desc")
        .get(),
    );
  });

  it("an admin can list all reports, newest first", async () => {
    const all = await assertSucceeds(as(ADMIN).collection("reports").orderBy("createdAt", "desc").get());
    expect(all.docs.map((d) => d.id)).toEqual([REPORT_B_ASSIGNED, REPORT_A_NEW, REPORT_A_ASSIGNED, REPORT_B_CLOSED]);
  });
});

describe("reports: no browser writes", () => {
  const newReport = () =>
    report("FLT-0100", STUDENT_A, null, "submitted", "2026-03-01T09:00:00Z", "2026-03-01T09:00:00Z");

  it.each(ONE_PER_ROLE)("%s cannot create a report", async (uid) => {
    await assertFails(as(uid).collection("reports").add({ ...newReport(), reporterId: uid }));
    await assertFails(as(uid).doc("reports/made-up").set({ ...newReport(), reporterId: uid }));
  });

  it("the reporter cannot change or delete their own report", async () => {
    const own = as(STUDENT_A).doc(`reports/${REPORT_A_ASSIGNED}`);
    await assertFails(own.update({ status: "closed" }));
    await assertFails(own.update({ description: "Changed after submission." }));
    await assertFails(own.delete());
  });

  it("the assigned technician cannot change or delete the report", async () => {
    const job = as(TECH_ELECTRICAL).doc(`reports/${REPORT_A_ASSIGNED}`);
    await assertFails(job.update({ status: "resolved" }));
    await assertFails(job.update({ technicianId: TECH_PLUMBING }));
    await assertFails(job.delete());
  });

  it("an admin cannot change or delete a report", async () => {
    const any = as(ADMIN).doc(`reports/${REPORT_A_NEW}`);
    await assertFails(any.update({ status: "assigned", technicianId: TECH_ELECTRICAL, priority: "high" }));
    await assertFails(any.update({ status: "rejected" }));
    await assertFails(any.delete());
  });
});

// ---------------------------------------------------------------------------------------
// reports/{id}/history
// ---------------------------------------------------------------------------------------

describe("report history", () => {
  // For every report and every caller, history is readable exactly when the report is.
  const callers: readonly (Uid | null)[] = [...SIGNED_IN, null];
  const cases = REPORTS.flatMap((reportId) =>
    callers.map((uid) => ({
      reportId,
      caller: uid ?? "signed-out",
      uid,
      allowed: uid !== null && REPORT_READERS[reportId].includes(uid),
    })),
  );

  it.each(cases)("$caller on $reportId: report and history allowed = $allowed", async ({ reportId, uid, allowed }) => {
    const db = as(uid);
    // Functions, so each request starts only when it is awaited.
    const reads: (() => Promise<unknown>)[] = [
      () => db.doc(`reports/${reportId}`).get(),
      () => db.doc(`reports/${reportId}/history/h1`).get(),
      () => db.collection(`reports/${reportId}/history`).orderBy("changedAt", "asc").get(),
    ];
    for (const read of reads) {
      if (allowed) await assertSucceeds(read());
      else await assertFails(read());
    }
  });

  it("history is returned oldest first", async () => {
    const entries = await assertSucceeds(
      as(TECH_PLUMBING).collection(`reports/${REPORT_B_ASSIGNED}/history`).orderBy("changedAt", "asc").get(),
    );
    expect(entries.docs.map((d) => d.id)).toEqual(["h1", "h2", "h3"]);
  });

  it.each(ONE_PER_ROLE)("%s cannot write history", async (uid) => {
    const history = as(uid).collection(`reports/${REPORT_A_ASSIGNED}/history`);
    await assertFails(history.add(historyEntry("assigned", "closed", uid, "2026-03-01T09:00:00Z")));
    await assertFails(history.doc("h1").update({ note: "Edited" }));
    await assertFails(history.doc("h2").delete());
  });
});

// ---------------------------------------------------------------------------------------
// emailLog and counters
// ---------------------------------------------------------------------------------------

describe("emailLog", () => {
  it("an admin can read the email log", async () => {
    await assertSucceeds(as(ADMIN).doc("emailLog/email-1").get());
    const all = await assertSucceeds(as(ADMIN).collection("emailLog").get());
    expect(all.size).toBe(1);
  });

  it.each([STUDENT_A, TECH_ELECTRICAL, NO_PROFILE] as const)("%s cannot read the email log", async (uid) => {
    await assertFails(as(uid).doc("emailLog/email-1").get());
    await assertFails(as(uid).collection("emailLog").get());
    await assertFails(as(uid).collection("emailLog").where("reportId", "==", REPORT_A_ASSIGNED).get());
  });

  it("nobody can write the email log, including an admin", async () => {
    const entry = {
      reportId: REPORT_A_ASSIGNED,
      recipient: "x@campus-fault.test",
      template: "submitted",
      outcome: "sent",
      error: null,
      sentAt: new Date(),
    };
    await assertFails(as(ADMIN).collection("emailLog").add(entry));
    await assertFails(as(ADMIN).doc("emailLog/email-1").update({ outcome: "sent" }));
    await assertFails(as(ADMIN).doc("emailLog/email-1").delete());
    await assertFails(as(STUDENT_A).collection("emailLog").add(entry));
  });
});

describe("counters", () => {
  it.each(ONE_PER_ROLE)("%s cannot read or write counters", async (uid) => {
    const counter = as(uid).doc("counters/reports");
    await assertFails(counter.get());
    await assertFails(as(uid).collection("counters").get());
    await assertFails(counter.set({ last: 0 }));
    await assertFails(counter.update({ last: 100 }));
    await assertFails(counter.delete());
  });
});

// ---------------------------------------------------------------------------------------
// Everything else
// ---------------------------------------------------------------------------------------

describe("other paths", () => {
  it("collections not named in the rules are denied, even for an admin", async () => {
    await assertFails(as(ADMIN).doc("settings/app").get());
    await assertFails(as(ADMIN).doc("settings/app").set({ maintenance: true }));
    await assertFails(as(ADMIN).doc(`users/${STUDENT_A}/private/notes`).get());
  });
});
