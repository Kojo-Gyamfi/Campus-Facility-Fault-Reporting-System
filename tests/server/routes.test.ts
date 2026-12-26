// Tests for the server side: every API route, changeStatus(), sign-in checks and email
// sending, against the Auth and Firestore emulators. Run with `npm run test:server`.
//
// The route handlers are called directly with real ID tokens from the Auth emulator. The
// status rules have their own unit tests; these check that the routes apply them, and that
// what ends up in the database is right.

import { createServer, type AddressInfo } from "node:net";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as assignRoute } from "@/app/api/reports/[id]/assign/route";
import { POST as closeRoute } from "@/app/api/reports/[id]/close/route";
import { POST as priorityRoute } from "@/app/api/reports/[id]/priority/route";
import { POST as rejectRoute } from "@/app/api/reports/[id]/reject/route";
import { POST as reopenRoute } from "@/app/api/reports/[id]/reopen/route";
import { POST as resolveRoute } from "@/app/api/reports/[id]/resolve/route";
import { POST as startRoute } from "@/app/api/reports/[id]/start/route";
import { POST as createRoute } from "@/app/api/reports/route";
import { POST as roleRoute } from "@/app/api/users/[id]/role/route";
import { POST as registerRoute } from "@/app/api/users/register/route";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { LIMITS } from "@/lib/validation";

const PASSWORD = "server-tests-only";

/** Everyone with an Auth account. `role: null` means signed up, but no profile yet. */
const PEOPLE = {
  admin: { role: "admin", verified: true },
  admin2: { role: "admin", verified: true },
  tech: { role: "technician", verified: true },
  tech2: { role: "technician", verified: true },
  student: { role: "student", verified: true },
  student2: { role: "student", verified: true },
  unverified: { role: "student", verified: false },
  newcomer: { role: null, verified: false },
} as const;
type Person = keyof typeof PEOPLE;

const emailOf = (person: Person) => `${person}@campus-fault.test`;
const tokens = new Map<Person, string>();

// ---------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------

type IdRoute = (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>;
interface Reply {
  status: number;
  body: Record<string, unknown> & { error?: string; fieldErrors?: Record<string, string[]> };
}

function makeRequest(token: string | null | undefined, body: unknown): Request {
  return new Request("http://localhost/api/test", {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(body),
  });
}

async function reply(response: Response): Promise<Reply> {
  return { status: response.status, body: (await response.json()) as Reply["body"] };
}

async function call(route: IdRoute, person: Person, id: string, body: unknown = {}): Promise<Reply> {
  return reply(await route(makeRequest(tokens.get(person), body), { params: Promise.resolve({ id }) }));
}

const VALID_REPORT = {
  buildingId: "volta-hall",
  location: "Room 12",
  category: "electrical",
  description: "The ceiling light does not switch on.",
};

async function create(person: Person, changes: object = {}): Promise<Reply> {
  return reply(await createRoute(makeRequest(tokens.get(person), { ...VALID_REPORT, ...changes }), undefined));
}

async function newReport(): Promise<string> {
  const { status, body } = await create("student");
  expect(status).toBe(201);
  return body.id as string;
}

/** A new report, assigned to `tech` with low priority. */
async function assignedReport(): Promise<string> {
  const id = await newReport();
  expect((await call(assignRoute, "admin", id, { technicianId: "tech", priority: "low" })).status).toBe(200);
  return id;
}

async function inProgressReport(): Promise<string> {
  const id = await assignedReport();
  expect((await call(startRoute, "tech", id)).status).toBe(200);
  return id;
}

async function resolvedReport(): Promise<string> {
  const id = await inProgressReport();
  expect((await call(resolveRoute, "tech", id, { note: "Replaced the bulb." })).status).toBe(200);
  return id;
}

async function getReport(id: string) {
  return (await adminDb().collection("reports").doc(id).get()).data() ?? {};
}

async function getHistory(id: string) {
  const entries = await adminDb().collection("reports").doc(id).collection("history").orderBy("changedAt").get();
  return entries.docs.map((entry) => entry.data());
}

async function getEmails(reportId: string) {
  const entries = await adminDb().collection("emailLog").where("reportId", "==", reportId).get();
  return entries.docs.map((entry) => entry.data());
}

/** Checks that a request was refused with `status` and left the report and history alone. */
async function expectRefused(id: string, status: number, attempt: () => Promise<Reply>): Promise<Reply> {
  const before = [await getReport(id), await getHistory(id)];
  const result = await attempt();
  expect(result.status).toBe(status);
  expect(result.body.ok).toBe(false);
  expect(result.body.error).toBeTruthy();
  expect([await getReport(id), await getHistory(id)]).toEqual(before);
  return result;
}

// ---------------------------------------------------------------------------------------
// Set-up
// ---------------------------------------------------------------------------------------

beforeAll(async () => {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (!authHost || !process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("These tests delete data, so they only run in the emulators: use `npm run test:server`.");
  }
  await Promise.all(
    (Object.keys(PEOPLE) as Person[]).map(async (person) => {
      const email = emailOf(person);
      await adminAuth().createUser({
        uid: person,
        email,
        password: PASSWORD,
        emailVerified: PEOPLE[person].verified,
      });
      const response = await fetch(
        `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=test`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
        },
      );
      const { idToken } = (await response.json()) as { idToken: string };
      tokens.set(person, idToken);
    }),
  );
});

beforeEach(async () => {
  vi.spyOn(console, "info").mockImplementation(() => {}); // the emails printed by EMAIL_MODE=log
  await fetch(
    `http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${process.env.FIREBASE_PROJECT_ID}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  const db = adminDb();
  const batch = db.batch();
  for (const person of Object.keys(PEOPLE) as Person[]) {
    const { role } = PEOPLE[person];
    if (!role) continue;
    batch.set(db.collection("users").doc(person), {
      name: `Name of ${person}`,
      email: emailOf(person),
      role,
      ...(role === "technician" ? { trade: "electrical" } : {}),
    });
  }
  batch.set(db.collection("buildings").doc("volta-hall"), { name: "Volta Hall", type: "hostel", active: true });
  batch.set(db.collection("buildings").doc("old-annex"), { name: "Old Annex", type: "other", active: false });
  await batch.commit();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

// ---------------------------------------------------------------------------------------
// Signing in
// ---------------------------------------------------------------------------------------

describe("sign-in checks", () => {
  it("refuses a missing or invalid token with 401", async () => {
    for (const token of [null, "not-a-token"]) {
      const { status } = await reply(await createRoute(makeRequest(token, VALID_REPORT), undefined));
      expect(status).toBe(401);
    }
  });

  it("refuses a signed-in user without a profile with 403", async () => {
    expect((await create("newcomer")).status).toBe(403);
  });
});

describe("POST /api/users/register", () => {
  const register = async (person: Person, body: unknown) =>
    reply(await registerRoute(makeRequest(tokens.get(person), body), undefined));
  const profile = async (person: Person) => (await adminDb().collection("users").doc(person).get()).data();

  it("creates a student profile, whatever role is asked for", async () => {
    const { status, body } = await register("newcomer", { name: "New Comer", role: "admin" });
    expect(status).toBe(201);
    expect(body).toMatchObject({ created: true, role: "student" });
    expect(await profile("newcomer")).toMatchObject({
      name: "New Comer",
      email: emailOf("newcomer"),
      role: "student",
    });
  });

  it("leaves an existing profile alone", async () => {
    const before = await profile("tech");
    const { status, body } = await register("tech", { name: "Someone Else" });
    expect(status).toBe(200);
    expect(body).toMatchObject({ created: false, role: "technician" });
    expect(await profile("tech")).toEqual(before);
  });

  it("needs a name", async () => {
    const { status, body } = await register("newcomer", { name: "  " });
    expect(status).toBe(400);
    expect(body.fieldErrors?.name).toBeTruthy();
    expect(await profile("newcomer")).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------------------
// Submitting a report
// ---------------------------------------------------------------------------------------

describe("POST /api/reports", () => {
  const countReports = async () => (await adminDb().collection("reports").get()).size;

  it("creates the report, its first history entry and the confirmation email", async () => {
    const { status, body } = await create("student");
    expect(status).toBe(201);
    expect(body.reference).toBe("FLT-0001");

    const id = body.id as string;
    expect(await getReport(id)).toMatchObject({
      reference: "FLT-0001",
      reporterId: "student",
      reporterEmail: emailOf("student"),
      buildingName: "Volta Hall",
      status: "submitted",
      priority: null,
      technicianId: null,
    });
    expect(await getHistory(id)).toMatchObject([{ fromStatus: null, toStatus: "submitted", changedBy: "student" }]);
    expect(await getEmails(id)).toMatchObject([
      { template: "submitted", recipient: emailOf("student"), outcome: "logged" },
    ]);
  });

  it("gives reports submitted at the same time different references", async () => {
    const replies = await Promise.all([create("student"), create("student2"), create("student"), create("student2")]);
    expect(replies.map((r) => r.body.reference).sort()).toEqual(["FLT-0001", "FLT-0002", "FLT-0003", "FLT-0004"]);
  });

  it("refuses technicians and admins", async () => {
    expect((await create("tech")).status).toBe(403);
    expect((await create("admin")).status).toBe(403);
    expect(await countReports()).toBe(0);
  });

  it("refuses an invalid form, an unknown building and an inactive one", async () => {
    const invalid = await create("student", { description: "" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.fieldErrors?.description).toBeTruthy();
    for (const buildingId of ["nowhere", "old-annex", "volta-hall/"]) {
      const { status, body } = await create("student", { buildingId });
      expect(status).toBe(400);
      expect(body.fieldErrors?.buildingId).toBeTruthy();
    }
    expect(await countReports()).toBe(0);
  });

  it("refuses a student who has not verified their email, and sends nothing", async () => {
    const { status, body } = await create("unverified");
    expect(status).toBe(403);
    expect(body.error).toMatch(/verify your email/i);
    expect(await countReports()).toBe(0);
    expect((await adminDb().collection("emailLog").get()).size).toBe(0);
  });

  it("accepts the student as soon as they verify, without signing in again", async () => {
    await adminAuth().updateUser("unverified", { emailVerified: true });
    try {
      expect((await create("unverified")).status).toBe(201);
    } finally {
      await adminAuth().updateUser("unverified", { emailVerified: false });
    }
  });

  it("emails the verified address, not an older one kept in the profile", async () => {
    await adminDb().collection("users").doc("student").update({ email: "someone-else@campus-fault.test" });
    const id = await newReport();
    expect((await getReport(id)).reporterEmail).toBe(emailOf("student"));
    expect(await getEmails(id)).toMatchObject([{ recipient: emailOf("student") }]);
  });

  describe("daily limit", () => {
    async function addReports(count: number, hoursAgo: number) {
      const batch = adminDb().batch();
      for (let i = 0; i < count; i += 1) {
        batch.set(adminDb().collection("reports").doc(), {
          reporterId: "student",
          createdAt: new Date(Date.now() - hoursAgo * 3_600_000),
        });
      }
      await batch.commit();
    }

    it("refuses a report over the limit with 429, for that student only", async () => {
      await addReports(LIMITS.reportsPerDay - 1, 1);
      expect((await create("student")).status).toBe(201);
      const { status, body } = await create("student");
      expect(status).toBe(429);
      expect(body.error).toContain(String(LIMITS.reportsPerDay));
      expect((await create("student2")).status).toBe(201);
    });

    it("does not count reports older than 24 hours", async () => {
      await addReports(LIMITS.reportsPerDay, 25);
      expect((await create("student")).status).toBe(201);
    });

    it("holds when reports are submitted at the same time", async () => {
      await addReports(LIMITS.reportsPerDay - 1, 1);
      const replies = await Promise.all([create("student"), create("student"), create("student")]);
      expect(replies.map((r) => r.status).sort()).toEqual([201, 429, 429]);
    });
  });
});

// ---------------------------------------------------------------------------------------
// Status changes
// ---------------------------------------------------------------------------------------

describe("status routes", () => {
  it("run the whole lifecycle, including a reopen, and record every step", async () => {
    const id = await resolvedReport();
    expect((await getReport(id)).resolvedAt).not.toBeNull();

    expect((await call(reopenRoute, "student", id, { reason: "Still flickering." })).status).toBe(200);
    expect((await getReport(id)).resolvedAt).toBeNull();

    expect((await call(assignRoute, "admin", id, { technicianId: "tech", priority: "high" })).status).toBe(200);
    expect((await call(startRoute, "tech", id)).status).toBe(200);
    expect((await call(resolveRoute, "tech", id, { note: "Replaced the fitting." })).status).toBe(200);
    expect((await call(closeRoute, "student", id)).status).toBe(200);

    expect(await getReport(id)).toMatchObject({ status: "closed", technicianId: "tech", priority: "high" });
    const history = await getHistory(id);
    expect(history.map((entry) => entry.toStatus)).toEqual([
      "submitted",
      "assigned",
      "in_progress",
      "resolved",
      "reopened",
      "assigned",
      "in_progress",
      "resolved",
      "closed",
    ]);
    expect(history[4]).toMatchObject({ fromStatus: "resolved", changedBy: "student", note: "Still flickering." });

    const templates = (await getEmails(id)).map((entry) => entry.template).sort();
    expect(templates).toEqual([
      "assigned",
      "assigned",
      "jobAssigned",
      "jobAssigned",
      "resolved",
      "resolved",
      "submitted",
    ]);
  });

  it("reject a report with a reason and email the reporter", async () => {
    const id = await newReport();
    await expectRefused(id, 400, () => call(rejectRoute, "admin", id, { reason: " " }));
    await expectRefused(id, 403, () => call(rejectRoute, "student", id, { reason: "Changed my mind." }));
    expect((await call(rejectRoute, "admin", id, { reason: "Duplicate." })).status).toBe(200);
    expect((await getReport(id)).status).toBe("rejected");
    expect((await getEmails(id)).map((entry) => entry.template).sort()).toEqual(["rejected", "submitted"]);
  });

  it("let an admin close a resolved report, but not another student", async () => {
    const id = await resolvedReport();
    await expectRefused(id, 403, () => call(closeRoute, "student2", id));
    expect((await call(closeRoute, "admin", id)).status).toBe(200);
  });

  it("refuse assigning by a student, to a non-technician, or without a priority", async () => {
    const id = await newReport();
    await expectRefused(id, 403, () => call(assignRoute, "student", id, { technicianId: "tech", priority: "low" }));
    await expectRefused(id, 400, () => call(assignRoute, "admin", id, { technicianId: "student2", priority: "low" }));
    await expectRefused(id, 400, () => call(assignRoute, "admin", id, { technicianId: "tech" }));
  });

  it("refuse a technician who does not hold the job, and an empty resolution note", async () => {
    const id = await assignedReport();
    await expectRefused(id, 403, () => call(startRoute, "tech2", id));
    expect((await call(startRoute, "tech", id)).status).toBe(200);
    await expectRefused(id, 403, () => call(resolveRoute, "tech2", id, { note: "Done." }));
    await expectRefused(id, 400, () => call(resolveRoute, "tech", id, { note: "" }));
  });

  it("answer 404 for a missing report and for an ID that names another path", async () => {
    const id = await assignedReport();
    for (const bad of ["missing", `${id}/`, `${id}/history/x`]) {
      expect((await call(startRoute, "tech", bad)).status).toBe(404);
      expect((await call(priorityRoute, "admin", bad, { priority: "high" })).status).toBe(404);
    }
    expect((await getReport(id)).status).toBe("assigned");
  });
});

describe("reassigning a job in progress", () => {
  it("hands it to another technician, who must start it; the first can no longer act", async () => {
    const id = await inProgressReport();
    const { status } = await call(assignRoute, "admin", id, {
      technicianId: "tech2",
      priority: "high",
      note: "Off sick.",
    });
    expect(status).toBe(200);
    expect(await getReport(id)).toMatchObject({ status: "assigned", technicianId: "tech2", priority: "high" });
    expect((await getHistory(id)).at(-1)).toMatchObject({
      fromStatus: "in_progress",
      toStatus: "assigned",
      changedBy: "admin",
      note: "Assigned to Name of tech2 (High priority). Off sick.",
    });
    expect((await getEmails(id)).map((entry) => entry.recipient)).toContain(emailOf("tech2"));

    await expectRefused(id, 403, () => call(resolveRoute, "tech", id, { note: "Done." }));
    await expectRefused(id, 403, () => call(startRoute, "tech", id));
    expect((await call(startRoute, "tech2", id)).status).toBe(200);
    expect((await call(resolveRoute, "tech2", id, { note: "Rewired." })).status).toBe(200);
  });

  it("needs a different technician and an admin", async () => {
    const id = await inProgressReport();
    await expectRefused(id, 403, () => call(assignRoute, "admin", id, { technicianId: "tech", priority: "high" }));
    await expectRefused(id, 403, () => call(assignRoute, "tech", id, { technicianId: "tech2", priority: "high" }));
  });
});

// ---------------------------------------------------------------------------------------
// Priority
// ---------------------------------------------------------------------------------------

describe("POST /api/reports/[id]/priority", () => {
  it("changes only the priority, records it, and sends no email", async () => {
    const id = await inProgressReport();
    const emailsBefore = (await getEmails(id)).length;
    const { status, body } = await call(priorityRoute, "admin", id, { priority: "high" });
    expect(status).toBe(200);
    expect(body).toMatchObject({ id, reference: "FLT-0001", priority: "high" });
    expect(await getReport(id)).toMatchObject({ status: "in_progress", technicianId: "tech", priority: "high" });
    expect((await getHistory(id)).at(-1)).toMatchObject({
      fromStatus: "in_progress",
      toStatus: "in_progress",
      change: "priority",
      changedBy: "admin",
      note: "Priority changed from Low to High.",
    });
    expect((await getEmails(id)).length).toBe(emailsBefore);
  });

  it("refuses anyone but an admin, the current priority, and an unknown one", async () => {
    const id = await assignedReport();
    for (const person of ["student", "tech"] as const) {
      await expectRefused(id, 403, () => call(priorityRoute, person, id, { priority: "high" }));
    }
    await expectRefused(id, 403, () => call(priorityRoute, "admin", id, { priority: "low" }));
    await expectRefused(id, 400, () => call(priorityRoute, "admin", id, { priority: "urgent" }));
  });

  it("refuses a report that is not assigned", async () => {
    const id = await newReport();
    await expectRefused(id, 403, () => call(priorityRoute, "admin", id, { priority: "high" }));
  });
});

// ---------------------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------------------

describe("POST /api/users/[id]/role", () => {
  const roleOf = async (person: Person) => (await adminDb().collection("users").doc(person).get()).get("role");

  it("makes a student a technician with a trade, and removes the trade afterwards", async () => {
    expect((await call(roleRoute, "admin", "student2", { role: "technician", trade: "plumbing" })).status).toBe(200);
    const user = adminDb().collection("users").doc("student2");
    expect((await user.get()).data()).toMatchObject({ role: "technician", trade: "plumbing" });
    expect((await call(roleRoute, "admin", "student2", { role: "student" })).status).toBe(200);
    expect((await user.get()).get("trade")).toBeUndefined();
  });

  it("refuses non-admins, unknown users and removing your own admin role", async () => {
    expect((await call(roleRoute, "student", "student", { role: "admin" })).status).toBe(403);
    expect((await call(roleRoute, "tech", "tech", { role: "admin" })).status).toBe(403);
    expect((await call(roleRoute, "admin", "missing", { role: "admin" })).status).toBe(404);
    expect((await call(roleRoute, "admin", "admin", { role: "student" })).status).toBe(403);
    expect((await call(roleRoute, "admin", "admin/", { role: "student" })).status).toBe(404);
    expect(await roleOf("admin")).toBe("admin");
  });

  it("keeps a technician's role while they hold a job, until it is reassigned", async () => {
    const id = await inProgressReport();
    const refused = await call(roleRoute, "admin", "tech", { role: "student" });
    expect(refused.status).toBe(409);
    expect(refused.body.error).toContain("FLT-0001");
    expect(await roleOf("tech")).toBe("technician");

    expect((await call(assignRoute, "admin", id, { technicianId: "tech2", priority: "low" })).status).toBe(200);
    expect((await call(roleRoute, "admin", "tech", { role: "student" })).status).toBe(200);
  });

  it("leaves one admin when two demote each other at the same time", async () => {
    const replies = await Promise.all([
      call(roleRoute, "admin", "admin2", { role: "student" }),
      call(roleRoute, "admin2", "admin", { role: "student" }),
    ]);
    expect(replies.map((r) => r.status).sort()).toEqual([200, 403]);
    expect([await roleOf("admin"), await roleOf("admin2")].sort()).toEqual(["admin", "student"]);
  });
});

// ---------------------------------------------------------------------------------------
// Email sending
// ---------------------------------------------------------------------------------------

describe("EMAIL_MODE=smtp", () => {
  function useSmtp(port: number) {
    vi.stubEnv("EMAIL_MODE", "smtp");
    vi.stubEnv("EMAIL_FROM", "Campus Faults <faults@campus-fault.test>");
    vi.stubEnv("SMTP_HOST", "127.0.0.1");
    vi.stubEnv("SMTP_PORT", String(port));
    vi.stubEnv("SMTP_USER", "");
  }

  it("sends through the SMTP server and logs the email as sent", async () => {
    let received = "";
    const server = createServer((socket) => {
      let inData = false;
      socket.write("220 test\r\n");
      socket.on("data", (chunk) => {
        const text = chunk.toString();
        received += text;
        if (inData) {
          if (!received.endsWith("\r\n.\r\n")) return;
          inData = false;
          socket.write("250 queued\r\n");
        } else if (text.startsWith("DATA")) {
          inData = true;
          socket.write("354 go ahead\r\n");
        } else if (text.startsWith("QUIT")) {
          socket.end("221 bye\r\n");
        } else {
          socket.write("250 ok\r\n");
        }
      });
      socket.on("error", () => {});
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    try {
      useSmtp((server.address() as AddressInfo).port);
      const id = await newReport();
      expect(await getEmails(id)).toMatchObject([{ outcome: "sent", error: null }]);
      expect(received).toContain(`RCPT TO:<${emailOf("student")}>`);
      expect(received).toContain("Subject: We received your report FLT-0001");
    } finally {
      server.close();
    }
  });

  it("still changes the status when the mail server is down, and logs the failure", async () => {
    const id = await newReport();
    vi.spyOn(console, "error").mockImplementation(() => {});
    useSmtp(1); // nothing listens on port 1
    expect((await call(assignRoute, "admin", id, { technicianId: "tech", priority: "low" })).status).toBe(200);
    expect((await getReport(id)).status).toBe("assigned");
    const failed = (await getEmails(id)).filter((entry) => entry.outcome === "failed");
    expect(failed.map((entry) => entry.template).sort()).toEqual(["assigned", "jobAssigned"]);
    expect(failed[0].error).toBeTruthy();
  });
});
