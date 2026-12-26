import { describe, expect, it } from "vitest";
import {
  TECHNICIAN_HELD_STATUSES,
  allowedActions,
  canChange,
  canSetPriority,
  needsAssignedTechnician,
  type Actor,
  type ReportState,
} from "./statusRules";
import { PRIORITIES, STATUSES, type Action, type Status } from "./types";

const reporter: Actor = { uid: "student-a", role: "student" };
const otherStudent: Actor = { uid: "student-b", role: "student" };
const admin: Actor = { uid: "admin-1", role: "admin" };
const technician: Actor = { uid: "tech-1", role: "technician" };
const otherTechnician: Actor = { uid: "tech-2", role: "technician" };

function report(status: Status, technicianId: string | null = "tech-1"): ReportState {
  return { status, reporterId: reporter.uid, technicianId };
}

function expectAllowed(decision: ReturnType<typeof canChange>) {
  expect(decision).toEqual({ allowed: true });
}

function expectRefused(decision: ReturnType<typeof canChange>) {
  expect(decision.allowed).toBe(false);
  if (!decision.allowed) {
    expect(decision.reason.length).toBeGreaterThan(0);
  }
}

describe("canChange: automated test cases AT-01 to AT-13", () => {
  it("AT-01 admin: submitted to assigned with a technician is allowed", () => {
    expectAllowed(canChange(report("submitted", null), admin, { to: "assigned", technicianId: "tech-1" }));
  });

  it("AT-02 admin: submitted to assigned with no technician is refused", () => {
    expectRefused(canChange(report("submitted", null), admin, { to: "assigned" }));
    expectRefused(canChange(report("submitted", null), admin, { to: "assigned", technicianId: "   " }));
  });

  it("AT-03 student: submitted to assigned is refused", () => {
    expectRefused(canChange(report("submitted", null), reporter, { to: "assigned", technicianId: "tech-1" }));
  });

  it("AT-04 assigned technician: assigned to in_progress is allowed", () => {
    expectAllowed(canChange(report("assigned"), technician, { to: "in_progress" }));
  });

  it("AT-05 different technician: assigned to in_progress is refused", () => {
    expectRefused(canChange(report("assigned"), otherTechnician, { to: "in_progress" }));
  });

  it("AT-06 assigned technician: in_progress to resolved with a note is allowed", () => {
    expectAllowed(canChange(report("in_progress"), technician, { to: "resolved", note: "Replaced the bulb." }));
  });

  it("AT-07 assigned technician: in_progress to resolved with an empty note is refused", () => {
    expectRefused(canChange(report("in_progress"), technician, { to: "resolved", note: "" }));
    expectRefused(canChange(report("in_progress"), technician, { to: "resolved", note: "   " }));
    expectRefused(canChange(report("in_progress"), technician, { to: "resolved" }));
  });

  it("AT-08 technician: assigned straight to resolved is refused", () => {
    expectRefused(canChange(report("assigned"), technician, { to: "resolved", note: "Done." }));
  });

  it("AT-09 reporter: resolved to closed is allowed", () => {
    expectAllowed(canChange(report("resolved"), reporter, { to: "closed" }));
  });

  it("AT-10 reporter: resolved to reopened with a reason is allowed", () => {
    expectAllowed(canChange(report("resolved"), reporter, { to: "reopened", note: "Still flickering." }));
  });

  it("AT-11 another student: resolved to closed is refused", () => {
    expectRefused(canChange(report("resolved"), otherStudent, { to: "closed" }));
  });

  it("AT-12 anyone: any change from closed or rejected is refused", () => {
    const everyone = [reporter, otherStudent, admin, technician, otherTechnician];
    for (const final of ["closed", "rejected"] as const) {
      for (const actor of everyone) {
        for (const to of STATUSES) {
          expectRefused(
            canChange(report(final), actor, { to, note: "A reason.", technicianId: "tech-2" }),
          );
        }
      }
    }
  });

  it("AT-13 admin: submitted to rejected with an empty reason is refused", () => {
    expectRefused(canChange(report("submitted", null), admin, { to: "rejected", note: "" }));
    expectRefused(canChange(report("submitted", null), admin, { to: "rejected", note: "  " }));
  });
});

describe("canChange: the rest of the lifecycle table", () => {
  it("admin can reject a submitted report with a reason", () => {
    expectAllowed(canChange(report("submitted", null), admin, { to: "rejected", note: "Duplicate of FLT-0001." }));
  });

  it("admin can reassign an assigned report to a different technician", () => {
    expectAllowed(canChange(report("assigned"), admin, { to: "assigned", technicianId: "tech-2" }));
  });

  it("reassigning to the same technician is refused", () => {
    expectRefused(canChange(report("assigned"), admin, { to: "assigned", technicianId: "tech-1" }));
  });

  it("reassigning with no technician is refused", () => {
    expectRefused(canChange(report("assigned"), admin, { to: "assigned" }));
  });

  it("AT-15 admin: in_progress back to assigned with a different technician is allowed", () => {
    expectAllowed(canChange(report("in_progress"), admin, { to: "assigned", technicianId: "tech-2" }));
  });

  it("AT-16 in_progress to assigned with the same technician, or none, is refused", () => {
    expectRefused(canChange(report("in_progress"), admin, { to: "assigned", technicianId: "tech-1" }));
    expectRefused(canChange(report("in_progress"), admin, { to: "assigned" }));
  });

  it("only an admin can reassign a job in progress", () => {
    for (const actor of [technician, otherTechnician, reporter, otherStudent]) {
      expectRefused(canChange(report("in_progress"), actor, { to: "assigned", technicianId: "tech-2" }));
    }
  });

  it("only an admin can reassign", () => {
    expectRefused(canChange(report("assigned"), technician, { to: "assigned", technicianId: "tech-2" }));
    expectRefused(canChange(report("assigned"), reporter, { to: "assigned", technicianId: "tech-2" }));
  });

  it("admin can close a resolved report", () => {
    expectAllowed(canChange(report("resolved"), admin, { to: "closed" }));
  });

  it("the assigned technician cannot close a resolved report", () => {
    expectRefused(canChange(report("resolved"), technician, { to: "closed" }));
  });

  it("reopening needs a reason", () => {
    expectRefused(canChange(report("resolved"), reporter, { to: "reopened", note: " " }));
  });

  it("only the reporter can reopen, not an admin or another student", () => {
    expectRefused(canChange(report("resolved"), admin, { to: "reopened", note: "Not fixed." }));
    expectRefused(canChange(report("resolved"), otherStudent, { to: "reopened", note: "Not fixed." }));
  });

  it("admin can assign a reopened report, including to the same technician", () => {
    expectAllowed(canChange(report("reopened"), admin, { to: "assigned", technicianId: "tech-1" }));
    expectAllowed(canChange(report("reopened"), admin, { to: "assigned", technicianId: "tech-2" }));
  });

  it("assigning a reopened report needs a technician", () => {
    expectRefused(canChange(report("reopened"), admin, { to: "assigned" }));
  });

  it("an admin cannot start or resolve work", () => {
    expectRefused(canChange(report("assigned"), admin, { to: "in_progress" }));
    expectRefused(canChange(report("in_progress"), admin, { to: "resolved", note: "Done." }));
  });

  it("a user whose role is no longer technician cannot act on an old job", () => {
    const demoted: Actor = { uid: "tech-1", role: "student" };
    expectRefused(canChange(report("assigned"), demoted, { to: "in_progress" }));
  });

  it("nobody can move a report back to submitted", () => {
    for (const status of STATUSES) {
      expectRefused(canChange(report(status), admin, { to: "submitted" }));
    }
  });

  it("refusal reasons name the problem", () => {
    const decision = canChange(report("in_progress"), technician, { to: "resolved", note: "" });
    expect(decision).toEqual({
      allowed: false,
      reason: "Enter a resolution note describing the work done.",
    });
  });
});

describe("allowedActions for each role on each status", () => {
  const viewers: Record<string, Actor> = {
    reporter,
    otherStudent,
    admin,
    technician,
    otherTechnician,
  };

  // Expected actions per status for each viewer. Reports after "submitted" are
  // assigned to `technician` (tech-1).
  const expected: Record<Status, Record<keyof typeof viewers, Action[]>> = {
    submitted: {
      reporter: [],
      otherStudent: [],
      admin: ["assign", "reject"],
      technician: [],
      otherTechnician: [],
    },
    assigned: {
      reporter: [],
      otherStudent: [],
      admin: ["assign"],
      technician: ["start"],
      otherTechnician: [],
    },
    in_progress: {
      reporter: [],
      otherStudent: [],
      admin: ["assign"],
      technician: ["resolve"],
      otherTechnician: [],
    },
    resolved: {
      reporter: ["close", "reopen"],
      otherStudent: [],
      admin: ["close"],
      technician: [],
      otherTechnician: [],
    },
    reopened: {
      reporter: [],
      otherStudent: [],
      admin: ["assign"],
      technician: [],
      otherTechnician: [],
    },
    closed: {
      reporter: [],
      otherStudent: [],
      admin: [],
      technician: [],
      otherTechnician: [],
    },
    rejected: {
      reporter: [],
      otherStudent: [],
      admin: [],
      technician: [],
      otherTechnician: [],
    },
  };

  for (const status of STATUSES) {
    for (const [name, actor] of Object.entries(viewers)) {
      it(`${status}: ${name} sees [${expected[status][name].join(", ")}]`, () => {
        const technicianId = status === "submitted" ? null : "tech-1";
        expect(allowedActions(report(status, technicianId), actor)).toEqual(expected[status][name]);
      });
    }
  }

  it("every action offered is one canChange accepts with valid input", () => {
    const targets: Record<Action, Status> = {
      assign: "assigned",
      reject: "rejected",
      start: "in_progress",
      resolve: "resolved",
      close: "closed",
      reopen: "reopened",
    };
    for (const status of STATUSES) {
      for (const actor of Object.values(viewers)) {
        const state = report(status, status === "submitted" ? null : "tech-1");
        for (const action of allowedActions(state, actor)) {
          const decision = canChange(state, actor, {
            to: targets[action],
            note: "A note.",
            technicianId: "tech-2",
          });
          expect(decision, `${actor.uid} ${action} on ${status}`).toEqual({ allowed: true });
        }
      }
    }
  });
});

describe("canSetPriority", () => {
  it("AT-17 an admin may change the priority only while a job is assigned or in progress", () => {
    for (const status of STATUSES) {
      const decision = canSetPriority({ status, priority: "low" }, admin, "high");
      expect(decision.allowed, status).toBe(status === "assigned" || status === "in_progress");
    }
  });

  it("nobody else may change it", () => {
    for (const actor of [reporter, otherStudent, technician, otherTechnician]) {
      expectRefused(canSetPriority({ status: "assigned", priority: "low" }, actor, "high"));
    }
  });

  it("refuses the current priority, and ignores it when only asking whether a change is possible", () => {
    for (const priority of PRIORITIES) {
      expectRefused(canSetPriority({ status: "assigned", priority }, admin, priority));
      expectAllowed(canSetPriority({ status: "assigned", priority }, admin));
    }
  });
});

describe("statuses that need the assigned technician", () => {
  it("are exactly assigned and in progress", () => {
    expect([...TECHNICIAN_HELD_STATUSES].sort()).toEqual(["assigned", "in_progress"]);
  });

  it("needsAssignedTechnician matches the list and ignores other values", () => {
    for (const status of STATUSES) {
      expect(needsAssignedTechnician(status)).toBe(status === "assigned" || status === "in_progress");
    }
    expect(needsAssignedTechnician(undefined)).toBe(false);
    expect(needsAssignedTechnician("ASSIGNED")).toBe(false);
  });
});
