import { describe, expect, it } from "vitest";
import type { ZodError } from "zod";
import {
  assignSchema,
  emptySchema,
  DOC_ID_MAX,
  fieldErrors,
  firstError,
  isDocId,
  prioritySchema,
  registerSchema,
  rejectSchema,
  reopenSchema,
  reportCreateSchema,
  resolveSchema,
  roleChangeSchema,
} from "./validation";

const validReport = {
  buildingId: "hostel-a",
  location: "Room 214",
  category: "electrical",
  description: "The ceiling light flickers and then goes off.",
};

type ParseResult = { success: true } | { success: false; error: ZodError };

function errorsOf(result: ParseResult) {
  if (result.success) throw new Error("Expected validation to fail, but it passed.");
  return fieldErrors(result.error);
}

describe("prioritySchema", () => {
  it("accepts the three priorities and nothing else", () => {
    for (const priority of ["low", "medium", "high"]) {
      expect(prioritySchema.safeParse({ priority }).success).toBe(true);
    }
    for (const priority of ["", "urgent", null, undefined]) {
      expect(errorsOf(prioritySchema.safeParse({ priority })).priority?.[0]).toBe("Choose a priority.");
    }
  });
});

describe("reportCreateSchema", () => {
  it("AT-14: an empty description is a validation error", () => {
    const errors = errorsOf(reportCreateSchema.safeParse({ ...validReport, description: "" }));
    expect(errors.description?.[0]).toMatch(/at least 10 characters/);
  });

  it("accepts a complete report and trims the text", () => {
    const result = reportCreateSchema.safeParse({
      ...validReport,
      location: "  Room 214  ",
      description: "  The ceiling light flickers.  ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.location).toBe("Room 214");
      expect(result.data.description).toBe("The ceiling light flickers.");
    }
  });

  it("checks the description length after trimming (10 to 500)", () => {
    expect(reportCreateSchema.safeParse({ ...validReport, description: "   short   " }).success).toBe(false);
    expect(reportCreateSchema.safeParse({ ...validReport, description: "x".repeat(10) }).success).toBe(true);
    expect(reportCreateSchema.safeParse({ ...validReport, description: "x".repeat(500) }).success).toBe(true);
    expect(reportCreateSchema.safeParse({ ...validReport, description: "x".repeat(501) }).success).toBe(false);
  });

  it("checks the location length (1 to 100)", () => {
    expect(reportCreateSchema.safeParse({ ...validReport, location: "   " }).success).toBe(false);
    expect(reportCreateSchema.safeParse({ ...validReport, location: "x".repeat(100) }).success).toBe(true);
    expect(reportCreateSchema.safeParse({ ...validReport, location: "x".repeat(101) }).success).toBe(false);
  });

  it("requires a known category and a building", () => {
    const errors = errorsOf(
      reportCreateSchema.safeParse({ ...validReport, category: "roofing", buildingId: "" }),
    );
    expect(errors.category?.[0]).toBe("Choose a category.");
    expect(errors.buildingId?.[0]).toBe("Choose a building.");
  });

  it("gives a message for every missing field", () => {
    const errors = errorsOf(reportCreateSchema.safeParse({}));
    expect(Object.keys(errors).sort()).toEqual(["buildingId", "category", "description", "location"]);
  });
});

describe("assignSchema", () => {
  it("needs a technician and a priority", () => {
    const errors = errorsOf(assignSchema.safeParse({}));
    expect(errors.technicianId?.[0]).toBe("Choose a technician.");
    expect(errors.priority?.[0]).toBe("Choose a priority.");
  });

  it("accepts an optional note", () => {
    expect(assignSchema.safeParse({ technicianId: "t1", priority: "high" }).success).toBe(true);
    expect(assignSchema.safeParse({ technicianId: "t1", priority: "low", note: "Urgent" }).success).toBe(true);
  });

  it("refuses an unknown priority", () => {
    expect(assignSchema.safeParse({ technicianId: "t1", priority: "urgent" }).success).toBe(false);
  });
});

describe("reason and note schemas", () => {
  it("reject needs a non-blank reason", () => {
    expect(rejectSchema.safeParse({ reason: "   " }).success).toBe(false);
    expect(rejectSchema.safeParse({ reason: "Duplicate report." }).success).toBe(true);
  });

  it("resolve needs a non-blank note", () => {
    expect(resolveSchema.safeParse({ note: "" }).success).toBe(false);
    expect(resolveSchema.safeParse({}).success).toBe(false);
    expect(resolveSchema.safeParse({ note: "Replaced the tap washer." }).success).toBe(true);
  });

  it("reopen needs a non-blank reason", () => {
    expect(reopenSchema.safeParse({ reason: "" }).success).toBe(false);
    expect(reopenSchema.safeParse({ reason: "Still leaking." }).success).toBe(true);
  });

  it("notes are limited to 500 characters", () => {
    expect(resolveSchema.safeParse({ note: "x".repeat(500) }).success).toBe(true);
    expect(resolveSchema.safeParse({ note: "x".repeat(501) }).success).toBe(false);
  });
});

describe("account schemas", () => {
  it("register needs a name", () => {
    expect(registerSchema.safeParse({ name: "  " }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "Ama Mensah" }).success).toBe(true);
  });

  it("role change accepts known roles and trades only", () => {
    expect(roleChangeSchema.safeParse({ role: "technician", trade: "plumbing" }).success).toBe(true);
    expect(roleChangeSchema.safeParse({ role: "student" }).success).toBe(true);
    expect(roleChangeSchema.safeParse({ role: "superuser" }).success).toBe(false);
    expect(roleChangeSchema.safeParse({ role: "technician", trade: "roofing" }).success).toBe(false);
  });

  it("empty bodies drop unknown fields", () => {
    const result = emptySchema.safeParse({ status: "closed" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toEqual({});
  });
});

describe("fieldErrors helpers", () => {
  it("returns messages keyed by field, and firstError picks the first", () => {
    const errors = errorsOf(rejectSchema.safeParse({ reason: "" }));
    expect(errors).toEqual({ reason: ["Enter a reason for rejecting this report."] });
    expect(firstError(errors, "reason")).toBe("Enter a reason for rejecting this report.");
    expect(firstError(errors, "missing")).toBeUndefined();
    expect(firstError(undefined, "reason")).toBeUndefined();
  });
});

describe("document IDs from URLs and request bodies", () => {
  it("accepts Firestore auto IDs, Auth UIDs and slug IDs", () => {
    for (const id of ["pDpCfjP7BeXNy9QbAtoM", "DHIty6A17GAY8BGi39hDrS97rpcS", "volta-hall", "hall_3", "Hall 3"]) {
      expect(isDocId(id)).toBe(true);
    }
    expect(isDocId("a".repeat(DOC_ID_MAX))).toBe(true);
  });

  it("refuses anything that could name a different document", () => {
    for (const id of ["", "U/", "/U", "a/b", ".", "..", "__name__", "__x__", "a\nb", "a".repeat(DOC_ID_MAX + 1)]) {
      expect(isDocId(id)).toBe(false);
    }
    expect(isDocId(undefined)).toBe(false);
    expect(isDocId(42)).toBe(false);
  });

  it("is applied to buildingId and technicianId", () => {
    const report = errorsOf(reportCreateSchema.safeParse({ ...validReport, buildingId: "a/b" }));
    expect(report.buildingId?.[0]).toBe("Choose a building.");
    const assign = errorsOf(assignSchema.safeParse({ technicianId: "T/", priority: "high" }));
    expect(assign.technicianId?.[0]).toBe("Choose a technician.");
    // Surrounding spaces are trimmed before the check.
    expect(assignSchema.parse({ technicianId: " t1 ", priority: "high" }).technicianId).toBe("t1");
  });
});
