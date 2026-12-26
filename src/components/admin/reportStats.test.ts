import { describe, expect, it } from "vitest";
import type { ReportDoc, TimestampLike } from "@/lib/types";
import {
  averageResolveTime,
  averageResolveTimeByCategory,
  countByCategory,
  countByStatus,
  reportTotals,
  shareOf,
} from "./reportStats";

const HOUR = 3_600_000;

function at(ms: number): TimestampLike {
  return { toDate: () => new Date(ms), toMillis: () => ms };
}

type Row = Pick<ReportDoc, "status" | "category" | "createdAt" | "resolvedAt">;

function row(overrides: Partial<Row> = {}): Row {
  return { status: "submitted", category: "electrical", createdAt: at(0), resolvedAt: null, ...overrides };
}

describe("countByStatus", () => {
  it("counts every status, including those with no reports", () => {
    const counts = countByStatus([row(), row(), row({ status: "closed" }), row({ status: "in_progress" })]);
    expect(counts).toEqual({
      submitted: 2,
      assigned: 0,
      in_progress: 1,
      resolved: 0,
      closed: 1,
      reopened: 0,
      rejected: 0,
    });
  });
});

describe("countByCategory", () => {
  it("counts every category, including those with no reports", () => {
    const counts = countByCategory([row(), row({ category: "plumbing" }), row({ category: "plumbing" })]);
    expect(counts).toEqual({ electrical: 1, plumbing: 2, carpentry: 0, other: 0 });
  });
});

describe("reportTotals", () => {
  it("counts open and resolved-or-closed reports", () => {
    const totals = reportTotals([
      row({ status: "submitted" }),
      row({ status: "assigned" }),
      row({ status: "resolved" }),
      row({ status: "closed" }),
      row({ status: "rejected" }),
      row({ status: "reopened" }),
    ]);
    // Open = not closed or rejected (so a resolved report is still open).
    expect(totals).toEqual({ all: 6, open: 4, resolvedOrClosed: 2 });
  });

  it("is all zero with no reports", () => {
    expect(reportTotals([])).toEqual({ all: 0, open: 0, resolvedOrClosed: 0 });
  });
});

describe("averageResolveTime", () => {
  it("averages only reports with a resolvedAt", () => {
    const result = averageResolveTime([
      row({ createdAt: at(0), resolvedAt: at(2 * HOUR) }),
      row({ createdAt: at(HOUR), resolvedAt: at(5 * HOUR) }),
      row({ createdAt: at(0), resolvedAt: null }),
    ]);
    expect(result).toEqual({ averageHours: 3, count: 2 });
  });

  it("skips reports with a missing or out-of-order timestamp", () => {
    const result = averageResolveTime([
      row({ createdAt: null, resolvedAt: at(HOUR) }),
      row({ createdAt: at(5 * HOUR), resolvedAt: at(HOUR) }),
    ]);
    expect(result).toEqual({ averageHours: null, count: 0 });
  });

  it("is null with no reports", () => {
    expect(averageResolveTime([])).toEqual({ averageHours: null, count: 0 });
  });
});

describe("averageResolveTimeByCategory", () => {
  it("gives an average for each category", () => {
    const result = averageResolveTimeByCategory([
      row({ category: "plumbing", resolvedAt: at(4 * HOUR) }),
      row({ category: "plumbing", resolvedAt: at(8 * HOUR) }),
      row({ category: "electrical", resolvedAt: at(HOUR) }),
    ]);
    expect(result).toEqual({
      electrical: { averageHours: 1, count: 1 },
      plumbing: { averageHours: 6, count: 2 },
      carpentry: { averageHours: null, count: 0 },
      other: { averageHours: null, count: 0 },
    });
  });
});

describe("shareOf", () => {
  it("returns a percentage between 0 and 100", () => {
    expect(shareOf(1, 4)).toBe(25);
    expect(shareOf(4, 4)).toBe(100);
    expect(shareOf(0, 4)).toBe(0);
  });

  it("returns 0 when the total is 0", () => {
    expect(shareOf(0, 0)).toBe(0);
  });
});
