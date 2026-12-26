import { describe, expect, it } from "vitest";
import type { ReportDoc, TimestampLike } from "@/lib/types";
import {
  NO_FILTERS,
  buildingOptions,
  compareNewestFirst,
  filterReports,
  filtersToQuery,
  hasFilters,
  matchesFilters,
  parseFilters,
  type ReportFilters,
} from "./reportFilters";

function at(ms: number): TimestampLike {
  return { toDate: () => new Date(ms), toMillis: () => ms };
}

type Row = Pick<ReportDoc, "status" | "category" | "buildingId" | "buildingName" | "priority" | "createdAt"> & {
  id: string;
};

function row(id: string, overrides: Partial<Row> = {}): Row {
  return {
    id,
    status: "submitted",
    category: "electrical",
    buildingId: "b1",
    buildingName: "Hall One",
    priority: null,
    createdAt: at(1000),
    ...overrides,
  };
}

describe("parseFilters and filtersToQuery", () => {
  it("reads valid values from the query", () => {
    const filters = parseFilters(
      new URLSearchParams("status=assigned&category=plumbing&building=b2&priority=none"),
    );
    expect(filters).toEqual({ status: "assigned", category: "plumbing", buildingId: "b2", priority: "none" });
  });

  it("ignores unknown and empty values", () => {
    const filters = parseFilters(new URLSearchParams("status=done&category=gas&building=%20&priority=urgent"));
    expect(filters).toEqual(NO_FILTERS);
  });

  it("round-trips through the query string", () => {
    const filters: ReportFilters = { status: "in_progress", category: null, buildingId: "b 1", priority: "high" };
    const query = filtersToQuery(filters);
    expect(query).toBe("status=in_progress&building=b+1&priority=high");
    expect(parseFilters(new URLSearchParams(query))).toEqual(filters);
  });

  it("gives an empty query when nothing is set", () => {
    expect(filtersToQuery(NO_FILTERS)).toBe("");
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(hasFilters({ ...NO_FILTERS, priority: "none" })).toBe(true);
  });
});

describe("matchesFilters", () => {
  it("matches everything with no filters", () => {
    expect(matchesFilters(row("a"), NO_FILTERS)).toBe(true);
  });

  it("checks status, category and building", () => {
    const report = row("a", { status: "assigned", category: "plumbing", buildingId: "b2" });
    expect(matchesFilters(report, { ...NO_FILTERS, status: "assigned" })).toBe(true);
    expect(matchesFilters(report, { ...NO_FILTERS, status: "submitted" })).toBe(false);
    expect(matchesFilters(report, { ...NO_FILTERS, category: "plumbing", buildingId: "b2" })).toBe(true);
    expect(matchesFilters(report, { ...NO_FILTERS, category: "carpentry" })).toBe(false);
    expect(matchesFilters(report, { ...NO_FILTERS, buildingId: "b1" })).toBe(false);
  });

  it('treats "none" as reports without a priority', () => {
    expect(matchesFilters(row("a", { priority: null }), { ...NO_FILTERS, priority: "none" })).toBe(true);
    expect(matchesFilters(row("a", { priority: "low" }), { ...NO_FILTERS, priority: "none" })).toBe(false);
    expect(matchesFilters(row("a", { priority: "high" }), { ...NO_FILTERS, priority: "high" })).toBe(true);
    expect(matchesFilters(row("a", { priority: null }), { ...NO_FILTERS, priority: "high" })).toBe(false);
  });
});

describe("filterReports", () => {
  it("returns matches newest first without changing the input", () => {
    const reports = [
      row("old", { createdAt: at(1000) }),
      row("new", { createdAt: at(3000) }),
      row("closed", { createdAt: at(2000), status: "closed" }),
      row("mid", { createdAt: at(2000) }),
    ];
    const result = filterReports(reports, { ...NO_FILTERS, status: "submitted" });
    expect(result.map((r) => r.id)).toEqual(["new", "mid", "old"]);
    expect(reports.map((r) => r.id)).toEqual(["old", "new", "closed", "mid"]);
  });

  it("puts reports with a pending timestamp first", () => {
    const sorted = [row("a", { createdAt: at(5000) }), row("pending", { createdAt: null })].sort(compareNewestFirst);
    expect(sorted.map((r) => r.id)).toEqual(["pending", "a"]);
  });
});

describe("buildingOptions", () => {
  it("lists each building once, sorted by name, using the first name seen", () => {
    const options = buildingOptions([
      row("1", { buildingId: "b2", buildingName: "science block" }),
      row("2", { buildingId: "b1", buildingName: "Hall One" }),
      row("3", { buildingId: "b2", buildingName: "Old Science Block" }),
      row("4", { buildingId: "b3", buildingName: "" }),
    ]);
    expect(options).toEqual([
      { id: "b3", name: "b3" },
      { id: "b1", name: "Hall One" },
      { id: "b2", name: "science block" },
    ]);
  });

  it("is empty when there are no reports", () => {
    expect(buildingOptions([])).toEqual([]);
  });
});
